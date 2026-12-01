// Library panel: tab wheel, MA sources, browsing, history.
import { P, svg, clamp, esc } from '../core/maestro-core.js?v=1.5.3';
import { SEARCH_P, CLOSE_P, PLUS_P, CHECK_P, QUEUE_SVG, FOLDER_P, BACK_P, PLAY_TYPES, PROV, TABS } from './const.js?v=1.5.3-80ed437e';

export class LibraryMixin {
  // the library lives in the overlay panel, or right in the card ("library_inline", badge popup)
  _libPanel() { return (this._config.library_inline && this.shadowRoot.getElementById('libInline')) || this._els.panel; }
  _libOpen() { return (!!this._config.library_inline && !!this.shadowRoot.getElementById('libInline')) || this._panel === 'src'; }
  _closeLib() { if (!this._config.library_inline) this._togglePanel('src'); }

  _renderSources() {
    const t = this._t;
    const tabs = this._tabList();
    if (!tabs.includes(this._tab)) this._tab = tabs[0];
    // left column: the queue button facing the search field, the tab wheel below it
    // with the queue shown under the library ("queue_inline") the library needs no queue button
    const qBtn = this._config.show_queue !== false && !this._config.queue_inline
      ? `<button class="qopen" id="qOpen" title="${esc(t.queue)}">${this._icon('queue', QUEUE_SVG)}<span class="qname">${esc(t.queue)}</span><span class="qcount" id="qCount">${this._queueLen || ''}</span></button>` : '';
    this._libPanel().innerHTML = `
      <div class="lcol">${qBtn}
        <div class="wheel" id="wheel"><div class="wpad"></div>${tabs.map((ty) => `<button class="wtab" data-tab="${esc(ty)}">${esc(this._tabLabel(ty))}</button>`).join('')}<div class="wpad"></div></div>
      </div>
      <div class="vline"></div>
      <div class="libcol">
        <div class="lhead">
          <label class="lsearch">${svg(SEARCH_P)}<input id="libSearch" type="search" placeholder="${esc(t.search)}" autocomplete="off" spellcheck="false"><button class="lclear" id="libClear" title="${esc(t.clear)}" hidden>${svg(CLOSE_P)}</button></label>
          <div class="crumb" id="libCrumb" hidden><span class="crumb-name"></span><button class="btn xs crumb-back" title="${esc(t.back)}">${svg(BACK_P)}</button></div>
        </div>
        <div class="tiles" id="libList"></div>
        ${qBtn ? '<div class="qlist" id="qList" hidden></div>' : ''}
        <div class="sfilt" id="libFilt" hidden></div>
        <div class="sres" id="libRes" hidden></div>
      </div>`;
    if (!this._config.library_inline) this._bindClose();
    this._bindSearch();
    const wheel = this.shadowRoot.getElementById('wheel');
    const items = [...wheel.querySelectorAll('.wtab')];
    const paint = () => {
      const half = Math.max(1, wheel.clientHeight / 2);
      let best = null, bd = Infinity;
      for (const el of items) {
        const off = el.offsetTop + el.offsetHeight / 2 - wheel.scrollTop - wheel.clientHeight / 2;
        // distance relative to half the wheel height: 0 = centre, 1 = edge
        const n = clamp(off / half, -1, 1);
        const an = Math.abs(n);
        el.style.transform = `rotateX(${-n * 55}deg) scale(${1 - an * 0.18})`;
        el.style.opacity = String(clamp(1 - an * 0.8, 0.15, 1));
        if (Math.abs(off) < bd) { bd = Math.abs(off); best = el; }
      }
      items.forEach((el) => el.classList.toggle('on', el === best));
      return best;
    };
    const center = (el, smooth) => wheel.scrollTo({ top: el.offsetTop - wheel.clientHeight / 2 + el.offsetHeight / 2, behavior: smooth ? 'smooth' : 'auto' });
    wheel.addEventListener('scroll', () => {
      paint();
      clearTimeout(this._wheelT);
      this._wheelT = setTimeout(() => {
        const b = paint();
        // the user turning the wheel (not the wheel re-centring itself) leaves the queue
        const leaveQueue = this._libQueue && this._wheelTouched;
        this._wheelTouched = false;
        if (leaveQueue) this._setLibQueue(false);
        if (b && b.dataset.tab !== this._tab) { this._tab = b.dataset.tab; this._loadLib(this._tab); }
      }, 180);
    }, { passive: true });
    for (const ev of ['wheel', 'touchstart', 'pointerdown']) wheel.addEventListener(ev, () => { this._wheelTouched = true; }, { passive: true });
    items.forEach((el) => {
      el.onclick = () => {
        // a tap on the tab already in the centre does not scroll: leave the queue right away
        if (this._libQueue && el.dataset.tab === this._tab) { this._setLibQueue(false); return; }
        this._wheelTouched = true;
        center(el, true);
      };
    });
    const qOpen = this.shadowRoot.getElementById('qOpen');
    if (qOpen) qOpen.onclick = (e) => { e.stopPropagation(); this._setLibQueue(!this._libQueue); };
    const list = this.shadowRoot.getElementById('libList');
    list.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { list.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    // pads let the first and last tab reach the centre. They can only be measured while the wheel
    // is visible, so it is laid out again whenever its size changes: hidden during a search
    // (zero height) and shown again, panel rendered before the card was on screen, card resized
    this._layoutWheel = () => {
      if (!wheel.isConnected || !wheel.clientHeight) return;
      const pad = Math.max(0, wheel.clientHeight / 2 - 17);
      wheel.querySelectorAll('.wpad').forEach((x) => { x.style.height = `${pad}px`; });
      const cur = items.find((x) => x.dataset.tab === this._tab);
      if (cur) center(cur, false);
      paint();
    };
    this._wheelRO?.disconnect();
    this._wheelRO = new ResizeObserver(() => this._layoutWheel());
    this._wheelRO.observe(wheel);
    this._loadLib(this._tab);
    if (this._libQueue && qOpen) this._setLibQueue(true);
    else this._libQueue = false;
    const wantsSources = this._config.provider_tabs !== false || (this._config.source_tabs || []).some((x) => x.startsWith(PROV));
    if (wantsSources && this._providers === undefined) {
      this._providers = null;
      this._fetchProviders().then((list) => {
        // empty (MA still starting, error): ask again the next time the library opens
        this._providers = list.length ? list : undefined;
        if (list.length && this._libOpen()) this._renderSources();
      });
    }
  }

  // Wheel tabs in the order of the "Tabs" list. Music Assistant sources (prov:<instance>)
  // sit where the user put them; while the list names none, all sources are added at the end.
  _tabList() {
    const listed = this._config.source_tabs || [];
    const have = new Set((this._providers || []).map((p) => PROV + p.instance_id));
    const tabs = listed.filter((x) => TABS[x] || have.has(x));
    if (!listed.some((x) => x.startsWith(PROV)) && this._config.provider_tabs !== false) {
      for (const id of have) if (!tabs.includes(id)) tabs.push(id);
    }
    return tabs;
  }

  _tabLabel(ty) {
    if (ty.startsWith(PROV)) return (this._providers || []).find((p) => PROV + p.instance_id === ty)?.name || ty.slice(PROV.length);
    return this._t[ty] || ty;
  }

  async _fetchProviders() {
    try {
      if (this._companion()) return await this._hass.callWS({ type: 'maestro_cards/player/providers', entity_id: this._config.entity });
      const all = await this._maClient().cmd('providers', {});
      return (all || [])
        .filter((p) => p.type === 'music' && p.domain !== 'builtin' && p.available !== false && (p.supported_features || []).includes('browse'))
        .map((p) => ({ instance_id: p.instance_id, domain: p.domain, name: p.name || p.domain }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (_) {
      return [];
    }
  }

  // image URL of a raw Music Assistant item (direct MA connection only)
  _maImage(o) {
    const base = (this._config.ma_url || '').replace(/\/+$/, '');
    const im = (o.metadata?.images || []).find((x) => ['thumb', 'front'].includes(x.type)) || o.image;
    if (!im?.path) return null;
    if (im.path.startsWith('http')) return im.path;
    return base ? `${base}/imageproxy?path=${encodeURIComponent(im.path)}&provider=${encodeURIComponent(im.provider || '')}` : null;
  }

  async _browse(path) {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/browse', entity_id: this._config.entity, path });
    const items = await this._maClient().cmd('music/browse', { path });
    return (items || []).map((o) => ({ ...o, image: this._maImage(o) }));
  }

  // Recent = MA's "Recently played"; Most played = library tracks played at least once
  async _historyGet(kind) {
    const limit = Number(this._config.library_limit) || 50;
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/history', entity_id: this._config.entity, kind, limit });
    const ma = this._maClient();
    let items;
    if (kind === 'frequent') items = await ma.cmd('music/tracks/library_items', { order_by: 'play_count_desc', played_only: true, limit });
    else {
      const refs = (await ma.cmd('music/recently_played_items', { limit, media_types: ['track'] })) || [];
      items = await Promise.all(refs.map((r) => ma.cmd('music/item_by_uri', { uri: r.uri }).catch(() => r)));
    }
    return (items || []).map((o) => ({ ...o, image: this._maImage(o) }));
  }

  // one tab per Music Assistant source: browse its folders, with our own back stack
  async _loadBrowse(tab) {
    const list = this.shadowRoot.getElementById('libList');
    const t = this._t;
    const stack = ((this._browseStack ||= {})[tab] ||= [`${tab.slice(PROV.length)}://`]);
    const names = ((this._browseNames ||= {})[tab] ||= ['']);
    const path = stack[stack.length - 1];
    const nav = {
      open: (it) => { stack.push(it.path); names.push(it.name || ''); this._loadBrowse(tab); },
      back: () => { if (stack.length > 1) { stack.pop(); names.pop(); } this._loadBrowse(tab); },
    };
    this._crumb(stack.length > 1 ? names.slice(1).join(' / ') : null, nav.back);
    const show = (items) => {
      if (this._tab !== tab || !this._libOpen()) return;
      const shown = items.filter((x) => !(x.media_type === 'folder' && (x.name === '..' || !x.path)));
      // folders first, then the rest in Music Assistant's order
      shown.sort((a, b) => (b.media_type === 'folder') - (a.media_type === 'folder'));
      this._renderLib(list, shown, nav);
    };
    const key = `${tab}|${path}`;
    const cached = this._libCache[key];
    if (cached && Date.now() - cached.ts < 5 * 60 * 1000) return show(cached.items);
    if (!cached) list.innerHTML = `<div class="msg">${t.loading}</div>`;
    try {
      const prefix = `${tab.slice(PROV.length)}://`;
      const items = (await this._browse(path)).map((x) => (String(x.uri || '').startsWith(prefix) && x.media_type === 'track'
        ? { ...x, name: String(x.name || '').replace(/\.(mp3|flac|m4a|mp4|aac|ogg|oga|opus|wav|wma|aiff?|alac|ape|dsf)$/i, '') } : x));
      // files MA has not imported yet: no artwork until the background sync (started by the
      // backend) finishes, so look again a few times while this folder stays open
      const pending = items.some((x) => String(x.uri || '').startsWith(prefix) && ['track', 'album', 'artist', 'playlist'].includes(x.media_type));
      const tries = (this._syncTries ||= {});
      tries[key] = pending ? (tries[key] || 0) + 1 : 0;
      this._libCache[key] = { ts: pending ? 0 : Date.now(), items };
      show(items);
      if (pending && tries[key] <= 6) {
        setTimeout(() => {
          if (this._tab === tab && this._libOpen() && stack[stack.length - 1] === path) this._loadBrowse(tab);
        }, 10000);
      }
    } catch (err) {
      if (this._tab === tab) list.innerHTML = `<div class="msg">${t.error}<br><small>${esc(err?.message || err)}</small></div>`;
    }
  }

  async _entryId() {
    if (this._config.config_entry_id) return this._config.config_entry_id;
    if (this._entry) return this._entry;

    const dev = this._hass.devices?.[this._hass.entities?.[this._config.entity]?.device_id];
    const fromDev = dev?.primary_config_entry || dev?.config_entries?.[0];
    if (fromDev) return (this._entry = fromDev);
    try {
      const entries = await this._hass.callWS({ type: 'config_entries/get', domain: 'music_assistant' });
      const e = entries.find((x) => x.state === 'loaded') || entries[0];
      if (e) return (this._entry = e.entry_id);
    } catch (_) {}
    try {
      const reg = await this._hass.callWS({ type: 'config/entity_registry/get', entity_id: this._config.entity });
      if (reg?.config_entry_id) return (this._entry = reg.config_entry_id);
    } catch (_) {}
    throw new Error('Set "config_entry_id" in the card config');
  }

  async _getLibrary(config_entry_id, media_type, opts) {
    const service_data = { config_entry_id, media_type, limit: opts.each || Number(this._config.library_limit) || 50 };
    if (opts.favorite) service_data.favorite = true;
    if (opts.order_by) service_data.order_by = opts.order_by;
    const res = await this._hass.callWS({
      type: 'call_service', domain: 'music_assistant', service: 'get_library', service_data, return_response: true,
    });
    return res?.response?.items || [];
  }

  // folder path + back button in the panel corner (null hides it)
  _crumb(label, back) {
    const el = this.shadowRoot.getElementById('libCrumb');
    if (!el) return;
    el.hidden = label == null;
    this._libPanel().classList.toggle('nested', label != null);
    if (label == null) return;
    const name = el.querySelector('.crumb-name');
    name.textContent = label;
    name.title = label;
    el.querySelector('.crumb-back').onclick = (e) => { e.stopPropagation(); back(); };
  }

  async _loadLib(tab) {
    if (tab.startsWith(PROV)) return this._loadBrowse(tab);
    this._crumb(null);
    const list = this.shadowRoot.getElementById('libList');
    const t = this._t;
    const cached = this._libCache[tab];
    if (cached && Date.now() - cached.ts < 5 * 60 * 1000) return this._renderLib(list, cached.items);
    list.innerHTML = `<div class="msg">${t.loading}</div>`;
    try {
      const def = TABS[tab];
      let items;
      if (def.history) items = await this._historyGet(def.history);
      else {
        const entry = await this._entryId();
        const parts = await Promise.all(def.types.map((ty) => this._getLibrary(entry, ty, def).catch((e) => (def.types.length > 1 ? [] : Promise.reject(e)))));
        items = parts.flat();
      }
      this._libCache[tab] = { ts: Date.now(), items };
      if (this._tab === tab && this._libOpen()) this._renderLib(list, items);
    } catch (err) {
      if (this._tab === tab) list.innerHTML = `<div class="msg">${t.error}<br><small>${esc(err?.message || err)}</small></div>`;
    }
  }

  _renderLib(list, items, nav) {
    if (!items.length) { list.innerHTML = `<div class="msg">${this._t.empty}</div>`; return; }
    list.scrollLeft = 0;
    list.innerHTML = items.map((it, i) => {
      const img = typeof it.image === 'string' ? it.image : it.image?.path;
      const sub = (it.artists || []).map((x) => x.name).filter(Boolean).join(', ') || it.owner || it.album?.name || (this._t[it.media_type] || '');
      const folder = it.media_type === 'folder';
      const icon = folder ? FOLDER_P : P.note;
      // anything Music Assistant can play gets "+" (end of the queue) and play; folders are played
      // as a whole (Music Assistant queues every track inside, sub-folders too)
      const playable = it.uri && it.is_playable !== false && (folder || PLAY_TYPES.includes(it.media_type));
      const fplay = playable ? `<div class="tacts">
          <button class="tadd" title="${esc(this._t.addQueue)}">${svg(PLUS_P)}</button>
          <button class="fplay" title="${esc(folder ? this._t.playFolder : this._t.playNow)}">${svg(P.play)}</button>
        </div>` : '';
      return `<div class="tile ${esc(it.media_type)}" data-i="${i}" title="${esc(it.name)}">
        <div class="cover" ${img ? `style="background-image:url('${esc(this._url(img))}')"` : ''}>${img ? '' : svg(icon)}${fplay}</div>
        <div class="t-name">${esc(it.name)}</div><div class="t-sub">${esc(sub)}</div>
      </div>`;
    }).join('');
    const tracks = items.filter((x) => x.media_type === 'track' && x.uri);
    const play = (data) => {
      const call = (d) => this._hass.callService('music_assistant', 'play_media', { entity_id: this._config.entity, enqueue: 'replace', ...d });
      // older Home Assistant versions do not know start_item: retry without it
      call(data).catch((e) => {
        if (!data.start_item) { this._notify(String(e?.message || e)); return; }
        const { start_item, ...rest } = data;
        call(rest).catch((e2) => this._notify(String(e2?.message || e2)));
      });
      this._closeLib();
    };
    list.querySelectorAll('.tile').forEach((el) => {
      const it = items[+el.dataset.i];
      const fp = el.querySelector('.fplay');
      if (fp) fp.onclick = (e) => { e.stopPropagation(); if (it.media_type === 'folder') play({ media_id: it.uri }); else el.onclick(); };
      const add = el.querySelector('.tadd');
      if (add) add.onclick = (e) => {
        e.stopPropagation();
        if (add.classList.contains('added')) return;
        const data = { entity_id: this._config.entity, media_id: it.uri, enqueue: 'add' };
        if (PLAY_TYPES.includes(it.media_type)) data.media_type = it.media_type;
        this._hass.callService('music_assistant', 'play_media', data).then(() => {
          add.classList.add('added');
          add.title = this._t.added;
          add.innerHTML = svg(CHECK_P);
        }).catch((err) => this._notify(String(err?.message || err)));
      };
      el.onclick = () => {
        if (it.media_type === 'folder' && nav) { nav.open(it); return; }
        const at = tracks.indexOf(it);
        if (at >= 0 && tracks.length > 1) {
          // queue every track of this list, starting from the clicked one; the rest follow
          // (wrapping around), and start_item keeps the clicked track first even with shuffle on
          const uris = tracks.map((x) => x.uri);
          play({ media_id: [...uris.slice(at), ...uris.slice(0, at)], start_item: it.uri });
          return;
        }
        const data = { media_id: it.uri };
        if (PLAY_TYPES.includes(it.media_type)) data.media_type = it.media_type;
        play(data);
      };
    });
  }
}
