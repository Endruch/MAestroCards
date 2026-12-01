// Queue window of the library panel (its button faces the search field): Music Assistant's queue as it is. Played items above (dimmed), the current one
// highlighted (a radio station shows the song it plays now), upcoming items below.
// Tap a row to play it; upcoming items can be dragged and removed; tracks can be favorited.
import { P, svg, esc } from '../core/maestro-core.js?v=1.6.0';
import { CLOSE_P, GRIP_P, HEART_P, HEART_OUT_P, fmt } from './const.js?v=1.6.0-682ead9b';

const QUEUE_POLL = 10000; // ms, while the panel is open
const QUEUE_BEFORE = 50; // played items shown above the current one (direct connection)
const QUEUE_LIMIT = 300;
const PLAYED_KEEP = 300;

export class QueueMixin {
  // show / hide the queue in place of the library tiles
  _setLibQueue(on) {
    const list = this.shadowRoot.getElementById('qList');
    this._libQueue = !!on && !!list;
    this._libPanel().classList.toggle('queueing', this._libQueue);
    this.shadowRoot.getElementById('qOpen')?.classList.toggle('on', this._libQueue);
    clearInterval(this._qPoll);
    if (!list) return;
    list.hidden = !this._libQueue;
    if (!this._libQueue) return;
    this._qScrolled = false;
    if (!list.children.length) list.innerHTML = `<div class="msg">${this._t.loading}</div>`;
    this._loadQueue();
    this._startQueuePoll();
  }

  _startQueuePoll() {
    clearInterval(this._qPoll);
    this._qPoll = setInterval(() => {
      if (!this._queueShown() || !this.isConnected) { clearInterval(this._qPoll); return; }
      if (!this._qDrag) this._loadQueue();
    }, QUEUE_POLL);
  }

  // the queue always shown under the library ("queue_inline", badge popup)
  _initQueueInline() {
    const host = this.shadowRoot.getElementById('queueInline');
    if (!host) return;
    host.innerHTML = `<div class="qlist" id="qList"><div class="msg">${this._t.loading}</div></div>`;
    this._qScrolled = false;
    this._loadQueue();
    this._startQueuePoll();
  }

  _queueShown() {
    if (!this.shadowRoot.getElementById('qList')) return false;
    if (this._config.queue_inline) return !!this.shadowRoot.getElementById('queueInline') && !this._secCollapsed?.queue;
    return this._libOpen() && this._libQueue;
  }

  // something changed on the player (track, state): refresh an open list
  _queueChanged() {
    if (!this._queueShown() || this._qDrag) return;
    clearTimeout(this._qChangeT);
    this._qChangeT = setTimeout(() => this._loadQueue(), 400);
  }

  _queueBurst() {
    (this._qBurstT || []).forEach(clearTimeout);
    this._qBurstT = [500, 2000, 4000, 8000, 15000].map((ms) => setTimeout(() => { if (this._queueShown() && !this._qDrag) this._loadQueue(); }, ms));
  }

  async _loadQueue() {
    const token = (this._qTok = (this._qTok || 0) + 1);
    try {
      const q = await this._queueGet();
      if (token !== this._qTok || !this._queueShown() || this._qDrag) return;
      this._queue = q;
      this._queueLen = q.total;
      const count = this.shadowRoot.getElementById('qCount');
      if (count) count.textContent = q.total || '';
      this._paintQueue();
    } catch (err) {
      const list = this.shadowRoot.getElementById('qList');
      if (list && token === this._qTok) list.innerHTML = `<div class="msg">${this._t.error}<br><small>${esc(err?.message || err)}</small></div>`;
    }
  }

  async _queueGet() {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/queue/items', entity_id: this._config.entity });
    const ma = this._maClient();
    const queueId = this._shown()?.attributes.active_queue || await this._maPlayerId(ma);
    const [queue, provs] = await Promise.all([ma.cmd('player_queues/get', { queue_id: queueId }), this._allProviders(ma)]);
    const current = queue?.current_index;
    const known = [current, queue?.index_in_buffer].filter((i) => Number.isInteger(i));
    // Music Assistant's rule: only while something is buffered are items up to it locked
    const boundary = queue?.index_in_buffer != null && known.length ? Math.max(...known) : null;
    const offset = Math.max(0, (current || 0) - QUEUE_BEFORE);
    const raw = (await ma.cmd('player_queues/items', { queue_id: queueId, limit: QUEUE_LIMIT, offset })) || [];
    const favs = await this._favoriteUris(ma, new Set(raw.map((qi) => qi.media_item?.media_type).filter(Boolean)));
    const dynamic = !!queue?.is_dynamic;
    const seen = ((this._qSeen ||= {})[queueId] ||= {});
    const nowS = Date.now() / 1000;
    const expires = (m) => /^pandora(--|$)/.test(String(m.provider || '')) || String(m.uri || '').startsWith('pandora://');
    const details = queue?.current_item?.streamdetails || {};
    const meta = details.stream_metadata || {};
    return {
      queue_id: queueId,
      total: +queue?.items || 0,
      offset,
      current_index: current,
      boundary,
      lowest: boundary != null ? boundary + 1 : current || 0,
      stream: meta.title || details.stream_title ? { title: meta.title || details.stream_title, artist: meta.artist, image: meta.image_url } : null,
      dynamic,
      now: nowS,
      items: raw.map((qi, pos) => {
        const m = qi.media_item || {};
        const from = dynamic && expires(m) && m.uri ? (seen[m.uri] ||= nowS) : null;
        return {
          ...(from ? { expires_at: from + 2700 } : {}),
          ...m,
          name: m.name || qi.name,
          image: this._maImage(m) || this._maImage(qi),
          queue_item_id: qi.queue_item_id,
          index: offset + pos,
          duration: qi.duration || m.duration,
          // the queue keeps a copy of the item: its "favorite" flag goes stale, the library knows
          favorite: favs.loaded.has(m.media_type) ? favs.has(m.uri) : !!m.favorite,
          available: qi.available !== false,
          source: m.uri ? this._sourceOf(m, provs) : null,
        };
      }),
    };
  }

  // URIs of favorite library items of these types, plus the source URIs they map to
  async _favoriteUris(ma, types) {
    const lists = { track: 'tracks', radio: 'radios', album: 'albums', artist: 'artists', playlist: 'playlists', podcast: 'podcasts', audiobook: 'audiobooks' };
    const uris = new Set();
    uris.loaded = new Set();
    await Promise.all([...types].filter((ty) => lists[ty]).map(async (ty) => {
      const found = await ma.cmd(`music/${lists[ty]}/library_items`, { favorite: true, limit: 1000 }).catch(() => null);
      if (!found) return;
      uris.loaded.add(ty);
      for (const it of found) {
        if (it.uri) uris.add(it.uri);
        for (const m of it.provider_mappings || []) if (m.provider_instance && m.item_id != null) uris.add(`${m.provider_instance}://${ty}/${m.item_id}`);
      }
    }));
    return uris;
  }

  _queueAction(action, item, posShift = 0) {
    if (this._companion()) {
      return this._hass.callWS({
        type: 'maestro_cards/player/queue/action', entity_id: this._config.entity,
        action, queue_item_id: item.queue_item_id, pos_shift: posShift,
      });
    }
    const ma = this._maClient();
    const queue_id = this._queue.queue_id;
    if (action === 'play') return ma.cmd('player_queues/play_index', { queue_id, index: item.queue_item_id });
    if (action === 'move' && !posShift) return null;
    return this._queueEditDirect(ma, queue_id, action, item.queue_item_id, posShift);
  }

  // Music Assistant refuses to move or remove what the player already holds (playing, buffered,
  // played): for those the queue is rebuilt (same as the backend does for the companion)
  async _queueEditDirect(ma, queue_id, action, id, shift) {
    const queue = await ma.cmd('player_queues/get', { queue_id });
    const items = (await ma.cmd('player_queues/items', { queue_id, limit: (+queue?.items || 0) + 10, offset: 0 })) || [];
    const at = items.findIndex((qi) => qi.queue_item_id === id);
    if (at < 0) throw new Error('Item is no longer in the queue');
    const cur = queue.current_index, buf = queue.index_in_buffer;
    const known = [cur, buf].filter((i) => Number.isInteger(i));
    const boundary = buf != null && known.length ? Math.max(...known) : null;
    const lowest = boundary != null ? boundary + 1 : cur || 0;
    const free = boundary == null || at > boundary;
    const next = items.filter((_, i) => i !== at);
    if (action === 'delete') {
      if (free) return ma.cmd('player_queues/delete_item', { queue_id, item_id_or_index: id });
    } else {
      const target = Math.max(0, Math.min(items.length - 1, at + shift));
      if (free && target >= lowest) return ma.cmd('player_queues/move_item', { queue_id, queue_item_id: id, pos_shift: shift });
      next.splice(target, 0, items[at]);
    }
    const uriOf = (qi) => qi.media_item?.uri || qi.uri;
    const list = next.filter(uriOf);
    const uris = list.map(uriOf);
    if (!uris.length) return ma.cmd('player_queues/clear', { queue_id });
    if (!['playing', 'paused'].includes(queue.state)) {
      await ma.cmd('player_queues/clear', { queue_id });
      return ma.cmd('player_queues/play_media', { queue_id, media: uris, option: 'add' });
    }
    const curId = items[cur]?.queue_item_id;
    const keep = list.findIndex((qi) => qi.queue_item_id === curId);
    const start = keep >= 0 ? keep : Math.min(cur || 0, uris.length - 1);
    await ma.cmd('player_queues/play_media', { queue_id, media: uris, option: 'replace', shuffle: false });
    await ma.cmd('player_queues/play_index', { queue_id, index: start, seek_position: keep >= 0 ? Math.round(queue.elapsed_time || 0) : 0 });
    if (queue.state === 'paused') await ma.cmd('player_queues/pause', { queue_id });
    return null;
  }

  // played: before the current one
  _qState(it) {
    const cur = this._queue.current_index;
    return { past: cur != null && it.index < cur, current: it.index === cur };
  }

  _paintQueue() {
    const list = this.shadowRoot.getElementById('qList');
    const q = this._queue;
    if (!list || !q) return;
    const t = this._t;
    if (!q.items.length) { list.innerHTML = `<div class="msg">${t.queueEmpty}</div>`; return; }
    const keep = list.scrollTop;
    const skew = Date.now() / 1000 - (q.now || Date.now() / 1000);
    const serverNow = Date.now() / 1000 - skew;
    const cur = q.current_index;
    const endedAgo = (it) => {
      if (it.ended_at) return serverNow - it.ended_at;
      let s = 0;
      for (const x of q.items) if (x.index > it.index && x.index < cur) s += +x.duration || 0;
      const pos = this._qPos;
      if (pos) s += pos.elapsed + (this._state()?.state === 'playing' ? (Date.now() - pos.at) / 1000 : 0);
      return s;
    };
    list.innerHTML = q.items.map((it, i) => {
      const st = this._qState(it);
      if (st.past && endedAgo(it) > PLAYED_KEEP) return '';
      if (q.dynamic && !st.current && (!it.available || (it.expires_at && serverNow > it.expires_at))) return '';
      const img = typeof it.image === 'string' ? it.image : it.image?.path;
      const who = (it.artists || []).map((x) => x.name).filter(Boolean).join(', ') || it.owner || it.album?.name || '';
      const kind = it.media_type && it.media_type !== 'track' ? (t.one[it.media_type] || '') : '';
      // the current radio station: what it plays right now, as MA reports it
      const now = st.current && it.media_type === 'radio' && q.stream
        ? [q.stream.artist, q.stream.title].filter(Boolean).join(' — ') : '';
      const sub = now ? `♪ ${now}` : [kind, who, it.source?.name].filter(Boolean).join(' · ');
      const art = (st.current && it.media_type === 'radio' && q.stream?.image) || img;
      const canFav = !q.dynamic && !!it.uri && it.uri.includes('://');
      return `<div class="srow qrow${st.past ? ' past' : ''}${st.current ? ' cur' : ''}${it.available ? '' : ' na'}" data-i="${i}">
        <span class="q-grip" title="${esc(t.drag)}">${svg(GRIP_P)}</span>
        <div class="s-art" ${art ? `style="background-image:url('${esc(this._url(art))}')"` : ''}>${art ? '' : svg(P.note)}</div>
        <div class="s-text"><div class="s-name" title="${esc(it.name)}">${esc(it.name)}</div><div class="s-artist">${esc(sub)}</div></div>
        <span class="s-time">${it.duration ? fmt(it.duration) : ''}</span>
        ${canFav ? `<button class="q-btn q-fav${it.favorite ? ' on' : ''}" title="${esc(t.favorite)}">${svg(it.favorite ? HEART_P : HEART_OUT_P)}</button>` : q.dynamic ? '' : '<span class="q-btn off"></span>'}
        <button class="q-btn q-del" title="${esc(t.remove)}">${svg(CLOSE_P)}</button>
      </div>`;
    }).join('');
    if (!this._qScrolled) {
      // open on the current item, one played row above it in sight
      const cur = list.querySelector('.qrow.cur');
      list.scrollTop = cur ? Math.max(0, cur.offsetTop - list.offsetTop - cur.offsetHeight) : 0;
      this._qScrolled = true;
    } else list.scrollTop = keep;
    list.querySelectorAll('.qrow').forEach((row) => this._bindQueueRow(row, q.items[+row.dataset.i]));
  }

  _bindQueueRow(row, it) {
    row.onclick = (e) => {
      if (e.target.closest('.q-btn, .q-grip') || this._qState(it).current) return;
      this._queueAction('play', it).catch((err) => this._notify(String(err?.message || err)));
      this._queueChanged();
    };
    const fav = row.querySelector('.q-fav');
    if (fav) fav.onclick = async (e) => {
      e.stopPropagation();
      const want = !it.favorite;
      it.favorite = want;
      fav.classList.toggle('on', want);
      fav.innerHTML = svg(want ? HEART_P : HEART_OUT_P);
      try {
        await this._favorite(want, it.uri);
        // the heart of the player follows when this row is what plays
        if (it.uri === this._shown()?.attributes.media_content_id) { this._fav = want; this._paintFavorite(); }
      } catch (err) {
        it.favorite = !want;
        fav.classList.toggle('on', !want);
        fav.innerHTML = svg(!want ? HEART_P : HEART_OUT_P);
        this._notify(String(err?.message || err));
      }
    };
    // any row can be removed and dragged: what Music Assistant refuses directly (playing,
    // buffered, played) is done by rebuilding the queue (see the backend / _queueEditDirect)
    const del = row.querySelector('.q-del');
    if (del) del.onclick = (e) => {
      e.stopPropagation();
      row.classList.add('gone');
      this._queue.items = this._queue.items.filter((x) => x !== it);
      this._queueAction('delete', it)
        .catch((err) => this._notify(String(err?.message || err)))
        .finally(() => this._loadQueue());
      setTimeout(() => this._paintQueue(), 180);
    };
    const grip = row.querySelector('.q-grip');
    if (grip) grip.onpointerdown = (e) => this._dragQueueRow(e, row, it);
  }

  // drag a row by its grip: it follows the pointer, the others make room; on release the item
  // moves by the number of rows it passed (only among items Music Assistant lets move)
  _dragQueueRow(e, row, it) {
    e.preventDefault();
    e.stopPropagation();
    const list = this.shadowRoot.getElementById('qList');
    const rows = [...list.querySelectorAll('.qrow')];
    const from = rows.indexOf(row);
    const first = 0;
    const h = row.offsetHeight;
    const y0 = e.clientY;
    const top0 = list.scrollTop;
    let to = from;
    this._qDrag = true;
    row.classList.add('drag');
    row.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dy = ev.clientY - y0 + (list.scrollTop - top0);
      to = Math.max(first, Math.min(rows.length - 1, from + Math.round(dy / h)));
      row.style.transform = `translateY(${dy}px)`;
      rows.forEach((r, i) => {
        if (r === row) return;
        let shift = 0;
        if (to > from && i > from && i <= to) shift = -h;
        if (to < from && i < from && i >= to) shift = h;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
      // near the edges the list scrolls on its own
      const r = list.getBoundingClientRect();
      if (ev.clientY < r.top + 24) list.scrollTop -= 8;
      else if (ev.clientY > r.bottom - 24) list.scrollTop += 8;
    };
    const up = () => {
      row.removeEventListener('pointermove', move);
      row.removeEventListener('pointerup', up);
      row.removeEventListener('pointercancel', up);
      const target = to !== from ? this._queue.items[+rows[to].dataset.i] : null;
      const shift = target ? target.index - it.index : 0;
      if (shift) {
        const items = this._queue.items;
        items.splice(items.indexOf(it), 1);
        const t = items.indexOf(target);
        items.splice(shift > 0 ? t + 1 : t, 0, it);
        items.forEach((x, i) => { x.index = this._queue.offset + i; });
      }
      this._qDrag = false;
      this._paintQueue();
      if (shift) {
        this._queueAction('move', it, shift)
          .catch((err) => this._notify(String(err?.message || err)))
          .finally(() => this._loadQueue());
      }
    };
    row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', up);
    row.addEventListener('pointercancel', up);
  }
}
