// Power: amplifier/speaker power entities tied to players, power button.

export const POWER_MAPS = {};

// Stop what a player plays without breaking music in other rooms (used when its power goes off):
// alone -> pause; synced into another group -> leave it; group leader -> hand the music to the others.
export async function silencePlayer(hass, id) {
  const call = (svc, data, eid) => hass.callService('media_player', svc, { entity_id: eid, ...data });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const st = hass.states[id];
  const g = st?.attributes.group_members || [];
  if (g.length > 1 && g[0] !== id) { await call('unjoin', {}, id); return; }
  if (g.length > 1) {
    const others = g.filter((x) => x !== id);
    for (const o of others) await call('unjoin', {}, o);
    await wait(600);
    await hass.callService('music_assistant', 'transfer_queue', { entity_id: others[0], source_player: id, auto_play: true });
    if (others.length > 1) { await wait(1200); await call('join', { group_members: others.slice(1) }, others[0]); }
    return;
  }
  if (st && ['playing', 'buffering'].includes(st.state)) await call('media_pause', {}, id);
}

export function collectPower(node, map) {
  if (Array.isArray(node)) { node.forEach((n) => collectPower(n, map)); return; }
  if (!node || typeof node !== 'object') return;
  if (['custom:maestro-player-card', 'custom:maestro-player-badge', 'custom:ma-mini-player-card', 'custom:ma-mini-player-badge'].includes(node.type) && node.entity && node.power_entity && node.show_power !== false) {
    map[node.entity] = node.power_entity;
  }
  if (node.power_entities && typeof node.power_entities === 'object') Object.assign(map, node.power_entities);
  Object.values(node).forEach((v) => { if (v && typeof v === 'object') collectPower(v, map); });
}

// Power button entity of every player, collected from the player cards / badges on all
// dashboards (a room's card may live on another dashboard than the multiroom card).
export function loadPowerMap(hass) {
  if (!POWER_MAPS.all) {
    const seg = location.pathname.split('/')[1] || 'lovelace';
    const read = (path) => hass.callWS({ type: 'lovelace/config', url_path: path }).catch(() => null);
    POWER_MAPS.all = (async () => {
      const paths = new Set([seg === 'lovelace' ? null : seg, null]);
      try {
        for (const d of await hass.callWS({ type: 'lovelace/dashboards/list' })) if (d.mode !== 'yaml' || d.url_path) paths.add(d.url_path);
      } catch (_) { /* not allowed for this user: current and default dashboard only */ }
      const m = {};
      for (const cfg of await Promise.all([...paths].map(read))) if (cfg) collectPower(cfg, m);
      return m;
    })();
  }
  return POWER_MAPS.all;
}

export class PowerMixin {
  // copy the position of the regular multiroom button and of the divider before the power
  // button onto their unblurred stand-ins (layout is the same, only the content is blurred)
  _placeRoomsOff() {
    const e = this._els;
    if (!e.roomsOff || !e.rooms) return;
    const base = e.card.getBoundingClientRect();
    const put = (src, dst) => {
      const r = src.getBoundingClientRect();
      if (!r.width) return;
      // absolute positions start inside the card border
      Object.assign(dst.style, {
        left: `${r.left - base.left - e.card.clientLeft}px`, top: `${r.top - base.top - e.card.clientTop}px`,
        width: `${r.width}px`, height: `${r.height}px`,
      });
    };
    put(e.rooms, e.roomsOff);
    if (e.pwDiv) put(e.pwDiv, e.roomsOffDiv);
  }

  _powerOn() {
    const id = this._config.power_entity;
    if (!this._hasPower()) return true;
    const ps = this._state(id);
    return !!ps && !['off', 'standby', 'unavailable', 'unknown'].includes(ps.state);
  }

  _updatePower() {
    const btn = this._els.power;
    if (!btn) return;
    const on = this._powerOn();
    if (this._pwPending != null && on === this._pwPending) { this._pwPending = null; clearTimeout(this._pwT); }
    btn.classList.toggle('on', on);
    btn.classList.toggle('pending', this._pwPending != null);
    btn.title = this._name(this._config.power_entity);
    this._els.card.classList.toggle('off', !on);
    if (!on) requestAnimationFrame(() => this._placeRoomsOff());
    if (!on && this._panel && this._panel !== 'rooms') this._togglePanel(this._panel);
  }

  _togglePower() {
    const id = this._config.power_entity;
    const turnOn = !this._powerOn();
    // switching the amplifier off also stops this player's music (other rooms keep theirs)
    if (!turnOn) silencePlayer(this._hass, this._config.entity).catch((e) => this._notify(String(e?.message || e)));
    const domain = id.split('.')[0];
    const svc = turnOn ? 'turn_on' : 'turn_off';
    if (['media_player', 'switch', 'light', 'input_boolean', 'fan'].includes(domain)) this._hass.callService(domain, svc, { entity_id: id });
    else this._hass.callService('homeassistant', svc, { entity_id: id });
    this._pwPending = turnOn;
    clearTimeout(this._pwT);
    this._pwT = setTimeout(() => { this._pwPending = null; this._updatePower(); }, 20000);
    this._updatePower();
  }

  // switch a power entity on and wait (max 15 s) until Home Assistant reports it on
  async _powerOnAndWait(pe) {
    const dom = pe.split('.')[0];
    this._hass.callService(['media_player', 'switch', 'light', 'input_boolean', 'fan'].includes(dom) ? dom : 'homeassistant', 'turn_on', { entity_id: pe });
    for (let i = 0; i < 60; i++) {
      if (this._entityOn(pe)) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return this._entityOn(pe);
  }

  _powerFor(id) {
    if (id === this._config.entity && this._hasPower()) return this._config.power_entity;
    return this._config.power_entities?.[id] || this._settings?.power?.[id] || this._powerMap?.[id] || null;
  }

  _entityOn(id) {
    const ps = this._state(id);
    return !!ps && !['off', 'standby', 'unavailable', 'unknown'].includes(ps.state);
  }
}
