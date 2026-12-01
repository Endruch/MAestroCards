// Waveform under the seek bar.

export class WaveMixin {
  // --- waveform (RMS energy from Music Assistant's audio analysis, like the MA player) ---
  _watchWave(st) {
    const a = st?.attributes || {};
    const key = st && !this._isStream(a) ? `${a.media_content_id}|${a.media_title}|${a.media_duration}` : null;
    if (key === this._waveKey) return;
    this._waveKey = key;
    this._setWave(null);
    clearTimeout(this._waveT);
    if (key && this._maAvailable()) this._loadWave(key, 0);
  }

  async _loadWave(key, tries) {
    const gen = this._gen;
    let bins = null;
    try { bins = (await this._waveGet())?.bins; } catch (_) { bins = null; }
    if (!this._isCurrent(gen) || key !== this._waveKey) return;
    if (bins?.length) { this._setWave(bins); return; }
    // MA analyses a track while it plays: ask again a few times
    if (tries < 8) this._waveT = setTimeout(() => this._loadWave(key, tries + 1), 15000);
  }

  async _waveGet() {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/waveform', entity_id: this._config.entity });
    const ma = this._maClient();
    const queueId = this._shown()?.attributes.active_queue || await this._maPlayerId(ma);
    const q = await ma.cmd('player_queues/get', { queue_id: queueId });
    const sd = q?.current_item?.streamdetails;
    if (q?.current_item?.media_item?.media_type !== 'track' || !sd?.item_id) return null;
    return { bins: await ma.cmd('audio_analysis/wave_form', { item_id: sd.item_id, provider_instance_id_or_domain: sd.provider }) };
  }

  _setWave(bins) {
    this._wave = bins;
    this._waveSig = null;
    this._els.seek.classList.toggle('wave', !!bins);
  }

  _drawWave(frac) {
    const bins = this._wave;
    if (!bins) return;
    const cv = this._els.canvas;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    const shown = this._waveHover != null && this._seekFrac == null ? this._waveHover : frac;
    const sig = `${w}x${h}x${dpr}|${Math.round(shown * w)}|${this._theme.fg}`;
    if (sig === this._waveSig) return;
    this._waveSig = sig;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // same geometry as the MA player: a 2px rounded bar every 3px, the loudest bin per bar
    const STEP = 3, BAR = 2, MIN = 2;
    const n = Math.ceil(w / STEP);
    const cut = shown * w;
    ctx.lineWidth = BAR;
    ctx.lineCap = 'round';
    for (const played of [false, true]) {
      ctx.strokeStyle = `rgba(${this._theme.fg},${played ? 1 : 0.3})`;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = i * STEP + BAR / 2;
        if ((x <= cut) !== played) continue;
        const a = Math.floor((i * bins.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * bins.length) / n));
        let v = 0;
        for (let j = a; j < b; j++) if (bins[j] > v) v = bins[j];
        const bh = Math.max(MIN, v * h);
        const y0 = (h - bh) / 2 + BAR / 2, y1 = (h - bh) / 2 + Math.max(BAR / 2, bh - BAR / 2);
        ctx.moveTo(x, y0); ctx.lineTo(x, y1);
      }
      ctx.stroke();
    }
  }
}
