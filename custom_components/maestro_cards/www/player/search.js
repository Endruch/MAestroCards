// Library search: everything from the chosen Music Assistant sources (tracks first, then artists,
// albums…), shown in place of the tiles, with a row of source filters on top.
import { P, svg, esc } from '../core/maestro-core.js?v=1.6.2';
import { CLOSE_P, PLUS_P, CHECK_P, fmt } from './const.js?v=1.6.2-682ead9b';

const SEARCH_DELAY = 350; // ms after the last key press
const SEARCH_LIMIT = 25; // tracks
const SEARCH_OTHERS = 8; // per group besides tracks
// result groups in list order: Music Assistant response key -> media type
const GROUPS = { tracks: 'track', artists: 'artist', albums: 'album', playlists: 'playlist', radio: 'radio', podcasts: 'podcast', audiobooks: 'audiobook' };
const LIBRARY = 'library'; // Music Assistant's own library, a source of its own in the filter

const words = (s) => String(s || '').toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];

const searchFields = (o) => ({
  name: String(o.name || '').toLowerCase(),
  artists: (o.artists || []).map((a) => String(a?.name || '').toLowerCase()),
  other: [String(o.album?.name || '').toLowerCase(), String(o.owner || '').toLowerCase()],
});

export function searchRank(o, query) {
  const q = String(query || '').trim().toLowerCase();
  const qw = words(q);
  const { name, artists, other } = searchFields(o);
  const main = [name, ...artists];
  if (main.includes(q)) return 0;
  if (main.some((f) => f.startsWith(q))) return 1;
  const fields = [...main, ...other];
  const have = fields.flatMap(words);
  if (qw.length && qw.every((w) => have.some((h) => h.startsWith(w)))) return 2;
  const joined = fields.join(' ');
  if (qw.length && qw.every((w) => joined.includes(w))) return 3;
  return null;
}

const twinKey = (o, type) => {
  const { name, artists } = searchFields(o);
  return artists[0] ? `${o.media_type || type}|${name}|${artists[0]}` : null;
};

export class SearchMixin {
  // wire the search field of a freshly rendered library panel; a query typed before the
  // panel re-rendered (sources arriving, panel reopened) is restored with its results
  _bindSearch() {
    const root = this.shadowRoot;
    const input = root.getElementById('libSearch');
    const clear = root.getElementById('libClear');
    if (!input) return;
    input.value = this._q || '';
    clear.hidden = !input.value;
    input.oninput = () => this._onSearchInput(input.value);
    input.onkeydown = (e) => {
      // Escape empties the field first; only an empty field lets it close the panel
      if (e.key === 'Escape' && input.value) { e.stopPropagation(); this._clearSearch(); }
    };
    clear.onclick = (e) => { e.preventDefault(); e.stopPropagation(); this._clearSearch(); };
    const filt = root.getElementById('libFilt');
    filt.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { filt.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    // chosen sources come first when the panel opens (so they are in sight); taps do not reorder
    this._chipFirst = new Set(this._filterSel() || []);
    this._renderFilters();
    if (this._q) this._showSearch(this._q);
  }

  _onSearchInput(value) {
    this._q = value;
    this.shadowRoot.getElementById('libClear').hidden = !value;
    clearTimeout(this._searchT);
    const q = value.trim();
    if (!q) { this._setSearching(false); return; }
    this._setSearching(true);
    const cached = this._searchCache?.[this._searchKey(q)];
    if (cached) { this._renderResults(cached); return; }
    this._searchMsg(this._t.searching);
    this._searchT = setTimeout(() => this._showSearch(q), SEARCH_DELAY);
  }

  _clearSearch() {
    clearTimeout(this._searchT);
    this._q = '';
    const input = this.shadowRoot.getElementById('libSearch');
    if (input) { input.value = ''; input.focus(); }
    const clear = this.shadowRoot.getElementById('libClear');
    if (clear) clear.hidden = true;
    this._setSearching(false);
  }

  _setSearching(on) {
    this._libPanel().classList.toggle('searching', on);
    for (const id of ['libRes', 'libFilt']) {
      const el = this.shadowRoot.getElementById(id);
      if (el) el.hidden = !on;
    }
  }

  _searchMsg(text) {
    const res = this.shadowRoot.getElementById('libRes');
    if (res) res.innerHTML = `<div class="msg">${text}</div>`;
  }

  // ---- source filter: "All" or any set of sources, remembered per player in this browser ----

  get _filterStoreKey() { return `maestro-player:search-sources:${this._config.entity}`; }

  // null = all sources
  _filterSel() {
    if (this._srcSel === undefined) {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(this._filterStoreKey) || 'null'); } catch (_) {}
      this._srcSel = Array.isArray(saved) && saved.length ? new Set(saved) : null;
    }
    return this._srcSel;
  }

  _setFilterSel(sel) {
    this._srcSel = sel && sel.size ? sel : null;
    try {
      if (this._srcSel) localStorage.setItem(this._filterStoreKey, JSON.stringify([...this._srcSel]));
      else localStorage.removeItem(this._filterStoreKey);
    } catch (_) {}
  }

  // sources the search can be limited to (library first), fetched once
  _searchSources() {
    if (!this._srcList) {
      this._srcList = this._fetchSearchSources()
        .then((list) => [{ instance_id: LIBRARY, name: this._t.library }, ...list])
        .catch(() => { this._srcList = null; return []; });
    }
    return this._srcList;
  }

  async _fetchSearchSources() {
    if (this._companion()) {
      return this._hass.callWS({ type: 'maestro_cards/player/providers', entity_id: this._config.entity, feature: 'search' });
    }
    const all = await this._allProviders(this._maClient());
    return all
      .filter((p) => p.type === 'music' && p.domain !== 'builtin' && p.available !== false && (p.supported_features || []).includes('search'))
      .map((p) => ({ instance_id: p.instance_id, domain: p.domain, name: p.name || p.domain }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async _renderFilters() {
    const list = await this._searchSources();
    const filt = this.shadowRoot.getElementById('libFilt');
    if (!filt || !list.length) return;
    let sel = this._filterSel();
    if (sel) {
      // a remembered source that is gone (removed in Music Assistant) no longer counts
      const known = new Set(list.map((s) => s.instance_id));
      const kept = new Set([...sel].filter((id) => known.has(id)));
      if (kept.size !== sel.size) { this._setFilterSel(kept); sel = this._filterSel(); }
    }
    const chip = (id, name, on) => `<button class="schip${on ? ' on' : ''}" data-id="${esc(id)}" title="${esc(name)}">${esc(name)}</button>`;
    const first = this._chipFirst || new Set();
    const ordered = [...list.filter((s) => first.has(s.instance_id)), ...list.filter((s) => !first.has(s.instance_id))];
    filt.innerHTML = chip('', this._t.all, !sel) + ordered.map((s) => chip(s.instance_id, s.name, !!sel?.has(s.instance_id))).join('');
    filt.querySelectorAll('.schip').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const id = el.dataset.id;
        let next = null;
        if (id) {
          // from "All", a source tap picks just that source; afterwards taps add or remove sources
          next = new Set(this._filterSel() || []);
          if (next.has(id)) next.delete(id); else next.add(id);
        }
        const left = filt.scrollLeft;
        this._setFilterSel(next);
        this._renderFilters().then(() => { filt.scrollLeft = left; });
        if ((this._q || '').trim()) this._showSearch(this._q);
      };
    });
  }

  _searchKey(q) {
    const sel = this._filterSel();
    return `${q.trim().toLowerCase()}|${sel ? [...sel].sort().join(',') : '*'}`;
  }

  // ---- search ----

  async _showSearch(q) {
    q = q.trim();
    if (!q) return;
    this._setSearching(true);
    const key = this._searchKey(q);
    const cache = (this._searchCache ||= {});
    if (cache[key]) { this._renderResults(cache[key]); return; }
    const token = (this._searchTok = (this._searchTok || 0) + 1);
    this._searchMsg(this._t.searching);
    const sel = this._filterSel();
    try {
      const items = await this._search(q, sel ? [...sel] : null);
      cache[key] = items;
      if (token === this._searchTok && this._searchKey(this._q || '') === key) this._renderResults(items);
    } catch (err) {
      if (token === this._searchTok) this._searchMsg(`${this._t.error}<br><small>${esc(err?.message || err)}</small>`);
    }
  }

  async _search(query, providers) {
    if (this._companion()) {
      const msg = { type: 'maestro_cards/player/search', entity_id: this._config.entity, query, limit: SEARCH_LIMIT };
      if (providers) msg.providers = providers;
      return this._hass.callWS(msg);
    }
    const ma = this._maClient();
    const args = { search_query: query, media_types: Object.values(GROUPS), limit: SEARCH_LIMIT };
    if (providers) args.providers = providers;
    const [res, provs] = await Promise.all([ma.cmd('music/search', args), this._allProviders(ma)]);
    // "Muse" should find Muse's songs: tracks of the best matching artists follow the title hits
    // (with a source filter: only tracks from the chosen sources)
    const q = query.trim().toLowerCase();
    const artists = (res?.artists || [])
      .filter((a) => String(a.name || '').toLowerCase().includes(q))
      .sort((a, b) => (String(a.name).toLowerCase() !== q) - (String(b.name).toLowerCase() !== q))
      .slice(0, 2);
    const inSources = (o) => !providers || providers.includes(o.provider) || providers.includes(String(o.provider || '').split('--')[0]);
    const more = (await Promise.all(artists.map((a) => this._artistTracks(ma, a)))).flat().filter(inSources);
    const lists = { ...res, tracks: [...(res?.tracks || []), ...more] };
    return Object.entries(GROUPS).flatMap(([key, type]) => {
      const seen = new Set();
      return (lists[key] || [])
        .map((o, pos) => ({ o, pos, rank: o?.uri ? searchRank(o, query) : null }))
        .filter(({ o, rank }) => {
          if (rank == null || seen.has(o.uri)) return false;
          const twin = twinKey(o, type);
          if (twin && seen.has(twin)) return false;
          seen.add(o.uri);
          if (twin) seen.add(twin);
          return true;
        })
        .sort((a, b) => a.rank - b.rank || a.pos - b.pos)
        .map(({ o }) => o)
        .slice(0, type === 'track' ? SEARCH_LIMIT : SEARCH_OTHERS)
        .map((o) => ({ ...o, media_type: o.media_type || type, image: this._maImage(o), source: this._sourceOf(o, provs) }));
    });
  }

  // tracks of an artist: from the library, else from the first source it is mapped to that has any
  async _artistTracks(ma, a) {
    const refs = [[a.item_id, a.provider], ...(a.provider_mappings || [])
      .filter((m) => m.available !== false).map((m) => [m.item_id, m.provider_instance])];
    for (const [item_id, prov] of refs) {
      if (item_id == null || !prov) continue;
      const found = await ma.cmd('music/artists/artist_tracks', { item_id, provider_instance_id_or_domain: prov }).catch(() => null);
      if (found?.length) return found;
    }
    return [];
  }

  // every provider instance (search may hit ones without "browse"), for source names
  async _allProviders(ma) {
    if (!this._provAll) this._provAll = ma.cmd('providers', {}).catch(() => { this._provAll = null; return []; });
    return (await this._provAll) || [];
  }

  _sourceOf(o, provs) {
    let id = o.provider;
    if (!id || id === 'library') {
      id = (o.provider_mappings || []).find((m) => m.available !== false && m.provider_instance)?.provider_instance;
    }
    if (!id || id === 'library') return null;
    const p = provs.find((x) => x.instance_id === id || x.domain === id);
    return { instance_id: id, domain: p?.domain || id.split('--')[0], name: p?.name || p?.domain || id.split('--')[0] };
  }

  _renderResults(items) {
    const res = this.shadowRoot.getElementById('libRes');
    if (!res) return;
    const t = this._t;
    if (!items.length) { res.innerHTML = `<div class="msg">${t.noResults}</div>`; return; }
    this._added ||= new Set();
    res.scrollTop = 0;
    res.innerHTML = items.map((it, i) => {
      const img = typeof it.image === 'string' ? it.image : it.image?.path;
      const who = (it.artists || []).map((x) => x.name).filter(Boolean).join(', ') || it.owner || it.album?.name || '';
      // anything but a track says what it is: "Album · Pink Floyd", "Radio"
      const kind = it.media_type !== 'track' ? (t.one[it.media_type] || '') : '';
      const sub = [kind, who].filter(Boolean).join(' · ');
      const added = this._added.has(it.uri);
      return `<div class="srow ${esc(it.media_type)}" data-i="${i}">
        <div class="s-art" ${img ? `style="background-image:url('${esc(this._url(img))}')"` : ''}>${img ? '' : svg(P.note)}</div>
        <div class="s-text"><div class="s-name" title="${esc(it.name)}">${esc(it.name)}</div><div class="s-artist">${esc(sub)}</div></div>
        ${it.source ? `<span class="s-src" title="${esc(it.source.name)}">${esc(it.source.name)}</span>` : '<span class="s-src none"></span>'}
        <span class="s-time">${it.duration ? fmt(it.duration) : ''}</span>
        <button class="s-btn s-add${added ? ' added' : ''}" title="${esc(added ? t.added : t.addQueue)}">${svg(added ? CHECK_P : PLUS_P)}</button>
        <button class="s-btn s-play" title="${esc(t.playNow)}">${svg(P.play)}</button>
      </div>`;
    }).join('');
    res.querySelectorAll('.srow').forEach((row) => {
      const it = items[+row.dataset.i];
      const add = row.querySelector('.s-add');
      add.onclick = (e) => {
        e.stopPropagation();
        if (!it.uri || add.classList.contains('added')) return;
        this._playMedia(it.uri, 'add').then(() => {
          this._added.add(it.uri);
          add.classList.add('added');
          add.title = t.added;
          add.innerHTML = svg(CHECK_P);
          this._queueBurst();
        }).catch((err) => this._notify(String(err?.message || err)));
      };
      row.querySelector('.s-play').onclick = (e) => {
        e.stopPropagation();
        if (!it.uri) return;
        this._playMedia(it.uri).catch((err) => this._notify(String(err?.message || err)));
        this._closeLib();
      };
    });
  }
}
