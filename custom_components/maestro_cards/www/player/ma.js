// Connection to Music Assistant: direct WebSocket client and the companion/ingress helpers.

export class MAClient {

  constructor(wsUrl, token) {
    this.wsUrl = wsUrl;
    this.token = token;
    this.id = 0;
    this.pending = new Map();
  }
  connect() {
    if (this._p) return this._p;
    this._p = new Promise(async (resolve, reject) => {
      let ws, wsUrl;
      try {
        wsUrl = typeof this.wsUrl === 'function' ? await this.wsUrl() : this.wsUrl;
        ws = new WebSocket(wsUrl);
      } catch (e) { this._p = null; reject(e); return; }
      this.ws = ws;
      let ready = false;
      ws.onmessage = async (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
        if (!ready && m.server_id) {
          ready = true;
          if (this.token) {
            try { await this.send('auth', { token: this.token }); } catch (e) { this._p = null; reject(e); try { ws.close(); } catch (_) {} return; }
          }
          resolve(this);
          return;
        }
        const p = m.message_id != null && this.pending.get(String(m.message_id));
        if (!p) return;
        if (m.error_code || m.error) { this.pending.delete(String(m.message_id)); p.reject(new Error(m.details || m.error || 'Music Assistant error')); return; }
        if (m.partial) { p.acc = (p.acc || []).concat(m.result || []); return; }
        this.pending.delete(String(m.message_id));
        p.resolve(p.acc ? p.acc.concat(m.result || []) : m.result);
      };
      ws.onerror = () => { if (!ready) { this._p = null; reject(new Error(`Cannot connect to ${wsUrl}`)); } };
      ws.onclose = () => {
        if (!ready) reject(new Error(`Cannot connect to ${wsUrl}`));
        if (this.ws !== ws) return;
        this._p = null;
        for (const p of this.pending.values()) p.reject(new Error('Connection closed'));
        this.pending.clear();
      };
    });
    return this._p;
  }
  send(command, args = {}) {
    const id = String(++this.id);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ message_id: id, command, args }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('Timeout')); } }, 10000);
    });
  }
  async cmd(command, args) { await this.connect(); return this.send(command, args); }
}

export async function resumeOrRestart(hass, entity) {
  const was = hass.states[entity]?.state;
  try {
    await hass.callWS({ type: 'call_service', domain: 'media_player', service: 'media_play_pause', service_data: { entity_id: entity } });
  } catch (err) {
    if (was === 'playing' || !hass.config?.components?.includes('maestro_cards')) throw err;
    const q = await hass.callWS({ type: 'maestro_cards/player/queue/get', entity_id: entity }).catch(() => null);
    if (!q?.station) throw err;
    await hass.callWS({ type: 'maestro_cards/player/play', entity_id: entity, media: q.station });
  }
}

export class MaMixin {
  _maAvailable() {
    return this._companion() || !!this._config.ma_url || this._hass?.user?.is_admin !== false;
  }

  _companion() {
    return !this._config.ma_url && !!this._hass?.config?.components?.includes('maestro_cards');
  }

  async _queueIsDynamic(queueId) {
    const gen = this._gen;
    const q = this._companion()
      ? await this._hass.callWS({ type: 'maestro_cards/player/queue/get', entity_id: this._config.entity })
      : await this._maClient().cmd('player_queues/get', { queue_id: queueId });
    const source = this._companion() ? q?.source : await this._sourceNameDirect(q);
    if (!this._isCurrent(gen)) return this._dynamic;
    this._queueLen = +q?.items || 0;
    this._setSourceName(source);
    const upd = +q?.elapsed_time_last_updated || 0;
    this._qPos = q?.elapsed_time == null ? null : {
      uri: this._state()?.attributes.media_content_id,
      elapsed: +q.elapsed_time,
      at: upd ? upd * 1000 : Date.now(),
    };
    const station = this._companion() ? q?.station || null
      : (q?.is_dynamic && (q.sources || []).find((x) => x?.uri && ['radio', 'playlist'].includes(x.media_type))?.uri) || null;
    this._setStation(station);
    return !!q?.is_dynamic;
  }

  async _playMedia(media, option) {
    if (this._companion()) {
      return this._hass.callWS({ type: 'maestro_cards/player/play', entity_id: this._config.entity, media, ...(option ? { option } : {}) });
    }
    const ma = this._maClient();
    return ma.cmd('player_queues/play_media', { queue_id: await this._maPlayerId(ma), media, ...(option ? { option } : {}) });
  }

  _maClient() {
    if (this._ma) return this._ma;
    const url = this._config.ma_url;
    if (url === 'mock' && window.MMP_MA_MOCK) return (this._ma = window.MMP_MA_MOCK);
    if (url) return (this._ma = new MAClient(`${url.replace(/\/+$/, '').replace(/^http/, 'ws')}/ws`, this._config.ma_token));

    return (this._ma = new MAClient(() => this._ingressWsUrl()));
  }

  async _ingressWsUrl() {
    const sup = (endpoint, method = 'get') => this._hass.callWS({ type: 'supervisor/api', endpoint, method });
    if (!this._ingressPath) {
      let slug = this._config.ma_addon;
      if (!slug) {
        const { addons } = await sup('/addons');
        const ma = addons.filter((a) => /music.?assistant/i.test(`${a.slug} ${a.name}`));
        slug = (ma.find((a) => a.state === 'started') || ma[0])?.slug;
        if (!slug) throw new Error('Music Assistant add-on not found (set "ma_url")');
      }
      const info = await sup(`/addons/${slug}/info`);
      if (!info.ingress_url) throw new Error('Music Assistant add-on has no ingress (set "ma_url")');
      this._ingressPath = info.ingress_url;
    }
    const { session } = await sup('/ingress/session', 'post');
    const secure = location.protocol === 'https:';
    document.cookie = `ingress_session=${session};path=/api/hassio_ingress/;SameSite=Strict${secure ? ';Secure' : ''}`;
    clearInterval(this._ingressKeep);
    this._ingressKeep = setInterval(() => {
      this._hass?.callWS({ type: 'supervisor/api', endpoint: '/ingress/validate_session', method: 'post', data: { session } }).catch(() => {});
    }, 60000);
    return `${secure ? 'wss' : 'ws'}://${location.host}${this._ingressPath.replace(/\/?$/, '/')}ws`;
  }

  async _maPlayerId(ma) {
    if (this._config.ma_player_id) return this._config.ma_player_id;
    if (this._maPid) return this._maPid;
    try {
      const reg = await this._hass.callWS({ type: 'config/entity_registry/get', entity_id: this._config.entity });
      if (reg?.platform === 'music_assistant' && reg.unique_id) return (this._maPid = reg.unique_id);
    } catch (_) {}
    const name = this._name(this._config.entity);
    const players = (await ma.cmd('players/all')) || [];
    const p = players.find((x) => x.display_name === name || x.name === name);
    if (!p) throw new Error('Set "ma_player_id" in the card config');
    return (this._maPid = p.player_id);
  }
}
