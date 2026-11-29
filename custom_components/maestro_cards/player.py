from __future__ import annotations

import asyncio
import random
import time
from typing import Any

import voluptuous as vol

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, Unauthorized
from homeassistant.helpers import config_validation as cv, entity_registry as er

from .const import DOMAIN


@callback
def async_register_player(hass: HomeAssistant) -> None:
    if hass.data.get(f"{DOMAIN}_player"):
        return
    hass.data[f"{DOMAIN}_player"] = True
    websocket_api.async_register_command(hass, ws_dsp_get)
    websocket_api.async_register_command(hass, ws_dsp_save)
    websocket_api.async_register_command(hass, ws_queue_get)
    websocket_api.async_register_command(hass, ws_queue_next)
    websocket_api.async_register_command(hass, ws_media_info)
    websocket_api.async_register_command(hass, ws_providers)
    websocket_api.async_register_command(hass, ws_browse)
    websocket_api.async_register_command(hass, ws_favorite)
    websocket_api.async_register_command(hass, ws_waveform)
    websocket_api.async_register_command(hass, ws_history)


def _check(connection: websocket_api.ActiveConnection, entity_id: str, policy: str) -> None:
    if not connection.user.permissions.check_entity(entity_id, policy):
        raise Unauthorized(entity_id=entity_id)


def _resolve(hass: HomeAssistant, entity_id: str) -> tuple[Any, str]:
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != "music_assistant" or not ent.config_entry_id:
        raise HomeAssistantError(f"{entity_id} is not a Music Assistant player")
    entry = hass.config_entries.async_get_entry(ent.config_entry_id)
    mass = getattr(getattr(entry, "runtime_data", None), "mass", None)
    if mass is None:
        raise HomeAssistantError("Music Assistant is not loaded")
    return mass, ent.unique_id


def _queue_id(hass: HomeAssistant, entity_id: str, player_id: str) -> str:
    state = hass.states.get(entity_id)
    return (state.attributes.get("active_queue") if state else None) or player_id


def _source_name(mass: Any, item: Any) -> str | None:
    """Name of the music source (MA provider) the queue item plays from, e.g. "Pandora"."""
    item = _plain(item) or {}
    details = item.get("streamdetails") or {}
    media = item.get("media_item") or {}
    instance = details.get("provider")
    if not instance:
        # stream not started yet: the item's own provider, or its first real provider mapping
        instance = media.get("provider")
        if instance in (None, "library"):
            maps = media.get("provider_mappings") or []
            instance = next((m.get("provider_instance") for m in maps if isinstance(m, dict) and m.get("provider_instance")), None)
    if not instance or instance == "library":
        return None
    for prov in getattr(mass, "providers", None) or []:
        if instance in (prov.instance_id, prov.domain):
            return prov.name or prov.domain
    return instance.split("--")[0].replace("_", " ").title()


def _plain(value: Any) -> Any:
    if hasattr(value, "to_dict"):
        return value.to_dict()
    return value


async def _run(connection, msg, coro) -> None:
    try:
        result = await coro
    except Unauthorized:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Not allowed for this player")
        return
    except Exception as err:
        connection.send_error(msg["id"], "music_assistant_error", str(err))
        return
    connection.send_result(msg["id"], _plain(result))


@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/dsp/get", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_dsp_get(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, player_id = _resolve(hass, msg["entity_id"])
        return await mass.send_command("config/players/dsp/get", player_id=player_id)

    await _run(connection, msg, _do())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maestro_cards/player/dsp/save",
        vol.Required("entity_id"): cv.entity_id,
        vol.Required("config"): dict,
    }
)
@websocket_api.async_response
async def ws_dsp_save(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_CONTROL)
        mass, player_id = _resolve(hass, msg["entity_id"])
        return await mass.send_command("config/players/dsp/save", player_id=player_id, config=msg["config"])

    await _run(connection, msg, _do())


@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/queue/get", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_queue_get(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, player_id = _resolve(hass, msg["entity_id"])
        # a synced group member plays from its leader's queue
        queue_id = _queue_id(hass, _playing_entity(hass, msg["entity_id"]), player_id)
        queue = await mass.send_command("player_queues/get", queue_id=queue_id)
        queue = _plain(queue) or {}
        return {
            "source": _source_name(mass, queue.get("current_item")),
            "queue_id": queue.get("queue_id", queue_id),
            "is_dynamic": bool(queue.get("is_dynamic")),
            "items": int(queue.get("items") or 0),
            # MA's own playback position of the queue item (for streams HA has no position)
            "elapsed_time": queue.get("elapsed_time"),
            "elapsed_time_last_updated": queue.get("elapsed_time_last_updated"),
            "state": _val(queue.get("state")),
        }

    await _run(connection, msg, _do())



@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/queue/next", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_queue_next(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """With shuffle on at the last queue item, jump to a random other item.

    Returns {"random": False} when nothing was done, so the caller uses the normal "next".

    Music Assistant only shuffles the items after the current one, so on the last item
    shuffle has nothing left to pick from and "next" would just stop.
    """

    async def _do():
        _check(connection, msg["entity_id"], POLICY_CONTROL)
        mass, player_id = _resolve(hass, msg["entity_id"])
        queue_id = _queue_id(hass, msg["entity_id"], player_id)
        queue = _plain(await mass.send_command("player_queues/get", queue_id=queue_id)) or {}
        count = int(queue.get("items") or 0)
        idx = queue.get("current_index")
        at_end = idx is not None and count > 1 and idx >= count - 1
        if (
            queue.get("shuffle_enabled")
            and not queue.get("is_dynamic")
            and _val(queue.get("repeat_mode")) != "one"
            and at_end
        ):
            target = random.choice([i for i in range(count) if i != idx])
            await mass.send_command("player_queues/play_index", queue_id=queue_id, index=target)
            return {"index": target, "random": True}
        # anything else (incl. radio/streaming stations that skip inside the provider):
        # the card falls back to the regular media_next_track service
        return {"random": False}

    await _run(connection, msg, _do())

def _image(item: dict | None) -> str | None:
    for img in ((item or {}).get("metadata") or {}).get("images") or []:
        if img.get("type") in ("thumb", "front", None) and img.get("path", "").startswith("http"):
            return img["path"]
    return None


async def _try(coro):
    try:
        return _plain(await coro)
    except Exception:
        return None


@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/media/info", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_media_info(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, _player_id = _resolve(hass, msg["entity_id"])
        # a synced group member plays its leader's track
        uri = _playing_uri(hass, msg["entity_id"])
        if not uri or "://" not in uri:
            return {"uri": uri}
        track = await _try(mass.send_command("music/item_by_uri", uri=uri)) or {}
        meta = track.get("metadata") or {}
        info: dict[str, Any] = {
            "uri": uri,
            "media_type": track.get("media_type"),
            "title": track.get("name"),
            "image": _image(track),
            "track_description": meta.get("description"),
            "genres": list(meta.get("genres") or []),
            "links": [l for l in (meta.get("links") or []) if isinstance(l, dict) and l.get("url")],
        }
        artists = track.get("artists") or []
        album_ref = track.get("album")
        artist_uri = artists[0].get("uri") if artists and isinstance(artists[0], dict) else None
        album_uri = album_ref.get("uri") if isinstance(album_ref, dict) else None

        async def _none():
            return None

        # lyrics, artist and album are independent lookups: fetch them together
        lyrics, artist, album = await asyncio.gather(
            _try(mass.send_command("metadata/get_track_lyrics", track=track)) if track.get("media_type") == "track" else _none(),
            _try(mass.send_command("music/item_by_uri", uri=artist_uri)) if artist_uri else _none(),
            _try(mass.send_command("music/item_by_uri", uri=album_uri)) if album_uri else _none(),
        )
        if track.get("media_type") == "track":
            if isinstance(lyrics, (list, tuple)):
                info["lyrics"], info["lrc_lyrics"] = (list(lyrics) + [None, None])[:2]
            elif isinstance(lyrics, str):
                info["lyrics"] = lyrics
            info["lyrics"] = info.get("lyrics") or meta.get("lyrics")
            info["lrc_lyrics"] = info.get("lrc_lyrics") or meta.get("lrc_lyrics")
        if artist_uri:
            artist = artist or {}
            am = artist.get("metadata") or {}
            info["artist"] = artist.get("name") or artists[0].get("name")
            info["artist_description"] = am.get("description")
            info["artist_image"] = _image(artist)
            if not info["genres"]:
                info["genres"] = list(am.get("genres") or [])
            info["links"] = info["links"] or [l for l in (am.get("links") or []) if isinstance(l, dict) and l.get("url")]
        if album_uri:
            album = album or {}
            alm = album.get("metadata") or {}
            info["album"] = album.get("name") or album_ref.get("name")
            info["year"] = album.get("year")
            info["album_description"] = alm.get("description")
            info["album_review"] = alm.get("review")
            info["label"] = alm.get("label")
            info["image"] = info["image"] or _image(album)
        info["genres"] = info["genres"][:8]
        info["links"] = info["links"][:6]
        return info

    await _run(connection, msg, _do())


# generic/internal providers that are not a "source" the user installed
_HIDDEN_PROVIDERS = {"builtin"}
_BROWSE_LIMIT = 500
# media types that show up un-imported (no art/tags) until the provider is synced
_SYNC_TYPES = {"track", "album", "artist", "playlist"}
_SYNC_COOLDOWN = 120  # seconds between background syncs of the same provider
_last_sync: dict[str, float] = {}


def _val(value: Any) -> Any:
    return getattr(value, "value", value)


@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/providers", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_providers(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, _player_id = _resolve(hass, msg["entity_id"])
        out = []
        for prov in mass.providers:
            features = {str(_val(f)) for f in (getattr(prov, "supported_features", None) or [])}
            if (
                _val(getattr(prov, "type", None)) != "music"
                or prov.domain in _HIDDEN_PROVIDERS
                or not getattr(prov, "available", True)
                or "browse" not in features
            ):
                continue
            out.append({"instance_id": prov.instance_id, "domain": prov.domain, "name": prov.name or prov.domain})
        return sorted(out, key=lambda p: p["name"].lower())

    await _run(connection, msg, _do())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maestro_cards/player/browse",
        vol.Required("entity_id"): cv.entity_id,
        vol.Required("path"): str,
    }
)
@websocket_api.async_response
async def ws_browse(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, _player_id = _resolve(hass, msg["entity_id"])
        # lazy import: the package exists only when Music Assistant is installed
        from music_assistant_models.media_items import media_from_dict

        # raw dicts keep the folder "path" (lost when parsed into ItemMapping)
        raw = await mass.send_command("music/browse", path=msg["path"])
        out = [_item_out(mass, obj, media_from_dict) for obj in list(raw or [])[:_BROWSE_LIMIT]]
        _sync_if_unimported(hass, mass, msg["path"], out)
        return out

    await _run(connection, msg, _do())


def _item_out(mass: Any, obj: Any, media_from_dict: Any) -> dict[str, Any]:
    """A Music Assistant item as the card's library tile needs it (image as a URL)."""
    obj = _plain(obj)
    try:
        image = mass.get_media_item_image_url(media_from_dict(obj))
    except Exception:
        image = None
    album = obj.get("album")
    return {
        "name": obj.get("name"),
        "uri": obj.get("uri"),
        "media_type": _val(obj.get("media_type")),
        "path": obj.get("path"),
        "is_playable": obj.get("is_playable", True),
        "image": image,
        "artists": [{"name": a["name"]} for a in (obj.get("artists") or []) if isinstance(a, dict) and a.get("name")],
        "album": {"name": album["name"]} if isinstance(album, dict) and album.get("name") else None,
        "owner": obj.get("owner"),
    }


def _sync_if_unimported(hass: HomeAssistant, mass: Any, path: str, items: list[dict]) -> None:
    """Kick off a background library sync when a folder holds files MA has not imported yet.

    Fresh files come back as bare provider items (file name, no artwork) and are probed on
    demand when played; after a sync they get tags, artwork and start instantly.
    """
    instance = path.split("://", 1)[0]
    if not instance or not any(
        it.get("media_type") in _SYNC_TYPES and str(it.get("uri") or "").startswith(f"{instance}://") for it in items
    ):
        return
    now = time.monotonic()
    if now - _last_sync.get(instance, 0) < _SYNC_COOLDOWN:
        return
    _last_sync[instance] = now

    async def _sync() -> None:
        try:
            await mass.send_command("music/sync", providers=[instance])
        except Exception:
            _last_sync.pop(instance, None)

    hass.async_create_background_task(_sync(), f"maestro_cards_sync_{instance}")



def _playing_uri(hass: HomeAssistant, entity_id: str) -> str | None:
    """URI of what the player actually plays (a synced group member plays its leader's track)."""
    state = hass.states.get(entity_id)
    if state is None:
        return None
    group = state.attributes.get("group_members") or []
    if len(group) > 1 and group[0] != entity_id and (lead := hass.states.get(group[0])):
        state = lead
    return state.attributes.get("media_content_id")


@websocket_api.websocket_command(
    {
        vol.Required("type"): "maestro_cards/player/favorite",
        vol.Required("entity_id"): cv.entity_id,
        vol.Optional("favorite"): bool,
    }
)
@websocket_api.async_response
async def ws_favorite(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Read (no "favorite") or set the favorite state of the item that is playing."""

    async def _do():
        want = msg.get("favorite")
        _check(connection, msg["entity_id"], POLICY_READ if want is None else POLICY_CONTROL)
        mass, _player_id = _resolve(hass, msg["entity_id"])
        uri = _playing_uri(hass, msg["entity_id"])
        if not uri or "://" not in uri:
            return {"uri": uri, "favorite": None}
        item = _plain(await mass.send_command("music/item_by_uri", uri=uri)) or {}
        if want is None:
            return {"uri": uri, "favorite": bool(item.get("favorite"))}
        media_type = _val(item.get("media_type"))
        if want:
            await mass.send_command("music/favorites/add_item", item=uri)
        else:
            lib = item if item.get("provider") == "library" else _plain(await mass.send_command(
                "music/get_library_item", media_type=media_type,
                item_id=item.get("item_id"), provider_instance_id_or_domain=item.get("provider"),
            )) or {}
            if lib.get("item_id") is not None:
                await mass.send_command("music/favorites/remove_item", media_type=media_type, library_item_id=lib["item_id"])
        return {"uri": uri, "favorite": want}

    await _run(connection, msg, _do())



def _playing_entity(hass: HomeAssistant, entity_id: str) -> str:
    """The player whose queue is heard: a synced group member plays its leader's queue."""
    state = hass.states.get(entity_id)
    group = (state.attributes.get("group_members") if state else None) or []
    return group[0] if len(group) > 1 and group[0] != entity_id and hass.states.get(group[0]) else entity_id


@websocket_api.websocket_command(
    {vol.Required("type"): "maestro_cards/player/waveform", vol.Required("entity_id"): cv.entity_id}
)
@websocket_api.async_response
async def ws_waveform(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Waveform (RMS energy, 0..1) of the playing track from Music Assistant's audio analysis.

    Same data the Music Assistant player draws; None until MA has analysed the track.
    """

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, player_id = _resolve(hass, msg["entity_id"])
        source = _playing_entity(hass, msg["entity_id"])
        queue_id = _queue_id(hass, source, player_id)
        queue = _plain(await mass.send_command("player_queues/get", queue_id=queue_id)) or {}
        item = queue.get("current_item") or {}
        details = item.get("streamdetails") or {}
        media = item.get("media_item") or {}
        result = {"queue_item_id": item.get("queue_item_id"), "uri": media.get("uri"), "duration": item.get("duration"), "bins": None}
        if _val(media.get("media_type")) != "track" or not details.get("item_id"):
            return result
        bins = await _try(mass.send_command(
            "audio_analysis/wave_form",
            item_id=details["item_id"], provider_instance_id_or_domain=details.get("provider"),
        ))
        if bins:
            result["bins"] = [round(float(v), 3) for v in bins]
        return result

    await _run(connection, msg, _do())



@websocket_api.websocket_command(
    {
        vol.Required("type"): "maestro_cards/player/history",
        vol.Required("entity_id"): cv.entity_id,
        vol.Required("kind"): vol.In(["recent", "frequent"]),
        vol.Optional("limit", default=50): vol.All(int, vol.Range(min=1, max=500)),
    }
)
@websocket_api.async_response
async def ws_history(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Listening history straight from Music Assistant.

    recent: MA's own "Recently played" (music/recently_played_items).
    frequent: library tracks played at least once, most played first.
    """

    async def _do():
        _check(connection, msg["entity_id"], POLICY_READ)
        mass, _player_id = _resolve(hass, msg["entity_id"])
        from music_assistant_models.media_items import media_from_dict

        limit = msg["limit"]
        if msg["kind"] == "frequent":
            items = await mass.send_command(
                "music/tracks/library_items", order_by="play_count_desc", played_only=True, limit=limit
            )
            return [_item_out(mass, it, media_from_dict) for it in items or []]
        recent = await mass.send_command("music/recently_played_items", limit=limit, media_types=["track"])
        # recently played comes as short mappings: load the full tracks (artists, album) together
        refs = [_plain(r) for r in recent or []]
        full = await asyncio.gather(*(_try(mass.send_command("music/item_by_uri", uri=r.get("uri"))) for r in refs))
        return [_item_out(mass, f or r, media_from_dict) for r, f in zip(refs, full)]

    await _run(connection, msg, _do())
