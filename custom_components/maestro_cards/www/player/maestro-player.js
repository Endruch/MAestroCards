import { P, svg, clamp, esc, STYLE_BASE, STYLE_MQ, THEME_NAMES, THEME_LABELS, resolveTheme, openPopup, loadSettings, withSettings } from '../core/maestro-core.js?v=1.5.3';

const PLAYER_STYLE = `
.meta{margin-top:10px;min-width:0;position:relative;z-index:1}
.top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:34px}
.source{position:relative;display:grid;place-items:center;width:34px;height:34px;padding:0;flex:none;
  border:0;border-radius:50%;background:none;color:inherit;cursor:pointer;transition:background .15s,transform .1s}
.source:hover{background:rgba(var(--mmp-fg-rgb),.12)}
.source:active{transform:scale(.92)}
.src-icon{width:20px;height:20px;display:grid;place-items:center}
.src-icon svg,.src-icon img{width:20px;height:20px;fill:currentColor;object-fit:contain;display:block}
.top-right{display:flex;align-items:center;justify-content:flex-end;gap:2px;flex:1;min-width:0}
.slider{position:relative;height:22px;cursor:pointer;touch-action:none}
.slider:hover .knob,.slider.drag .knob{transform:scale(1.3)}
#vol{flex:0 1 110px;min-width:36px}
.title{font-size:22px;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.45),0 0 14px rgba(0,0,0,.35)}
.artist,.times{text-shadow:0 1px 3px rgba(0,0,0,.45)}
.theme-light .artist,.theme-light .times{text-shadow:0 1px 2px rgba(255,255,255,.6)}
/* fixed line box: a track without an artist must not make the card shorter */
.artist{font-size:15px;line-height:20px;min-height:20px;opacity:.75;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* waveform and plain progress line share one row of fixed height: the card never changes
   size when a track has (or loses) a waveform */
.seek{margin:0 -8px;display:grid;grid-template-columns:100%}
.seek>.viz,.seek>#progress{grid-area:1/1;align-self:center}
/* waveform from Music Assistant's audio analysis, drawn like the MA player; it is also the seek bar */
.viz{position:relative;height:40px;margin:2px 0 4px;cursor:pointer;touch-action:none}
.viz canvas{position:absolute;inset:0;width:100%;height:100%}
.seek:not(.wave) .viz{visibility:hidden;pointer-events:none}
.seek.wave #progress{visibility:hidden;pointer-events:none}
#progress{height:18px}
#progress .knob{width:15px;height:15px;margin:-7.5px 0 0 -7.5px}
#progress.live{pointer-events:none}
#progress.live .knob{display:none}
.times{display:flex;justify-content:space-between;font-size:13px;opacity:.9;font-variant-numeric:tabular-nums;padding:0 1px;line-height:16px}
/* playback row, styled after the Music Assistant player (icons: Lucide ISC, Tabler MIT) */
/* play stays in the exact centre; the other buttons line up on each side of it */
.controls{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;margin-top:2px}
.cside{display:flex;align-items:center;gap:clamp(0px,1.4cqi,12px);min-width:0}
.cside.l{justify-content:flex-end}
.cside.r{justify-content:flex-start}
.mc{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:4px;background:none;cursor:pointer;
  color:rgba(var(--mmp-fg-rgb),.62);transition:color .2s,opacity .2s;-webkit-tap-highlight-color:transparent}
.mc:hover,.mc:focus-visible{color:var(--mmp-fg);outline:none}
.mc svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mc img{width:20px;height:20px;object-fit:contain}
.mc.on,.mc.on:hover{color:#03a9f4}
.mc.fav.on{color:rgba(var(--mmp-fg-rgb),.62)}
.mc.fav.on:hover{color:var(--mmp-fg)}
.mc.fav.on svg{fill:currentColor}
.mplay{display:grid;place-items:center;flex:none;width:48px;height:48px;margin:0 clamp(4px,1.4cqi,12px);padding:0;border:0;border-radius:50%;cursor:pointer;
  background:var(--mmp-fg);color:#212121;transition:opacity .2s,transform .1s;-webkit-tap-highlight-color:transparent}
.theme-light .mplay{color:#fff}
.mplay:hover{opacity:.9}
.mplay:active{transform:scale(.94)}
.mplay svg{width:24px;height:24px;fill:currentColor;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mplay img{width:24px;height:24px;object-fit:contain}
.pw-space{width:34px;height:34px;flex:none}
.dsp-inline{position:relative;display:flex;height:196px;border-top:1px solid rgba(var(--mmp-fg-rgb),.1);transition:filter .4s,opacity .4s}
.dsp-inline .eq{padding-bottom:10px}
.off .dsp-inline{filter:blur(7px) saturate(.6);opacity:.5;pointer-events:none}
/* powered off: the multiroom button (and its divider) stay usable, drawn exactly over the
   regular ones (positions copied from them), so nothing moves when the power toggles */
.roomsoff,.roomsoff-div{position:absolute;z-index:6;display:none;margin:0}
.roomsoff{color:rgba(var(--mmp-fg-rgb),.9)}
.off .roomsoff.show,.off .roomsoff-div.show{display:grid}
.panel.open~.roomsoff,.panel.open~.roomsoff-div{opacity:0;pointer-events:none}
.roomsoff.playing{color:#3ddc84;filter:drop-shadow(0 0 5px rgba(61,220,132,.7))}
.theme-light .roomsoff.playing{color:#12884a;filter:none}
.roomsoff.playing::after{content:'';position:absolute;top:3px;right:3px;width:7px;height:7px;border-radius:50%;background:currentColor;animation:ro-pulse 1.6s ease-in-out infinite}
@keyframes ro-pulse{50%{transform:scale(.55);opacity:.45}}
.theme-light .title{text-shadow:0 1px 2px rgba(255,255,255,.6)}
.theme-light .btn.muted{color:#d92d2f}
.top-left{display:flex;align-items:center;gap:4px;min-width:0}
/* name of the music source the track plays from (Pandora, local files…) */
.srcname{flex:0 1 auto;min-width:0;margin-left:4px;padding:2px 9px;border-radius:999px;font-size:12px;line-height:16px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.75;border:1px solid rgba(var(--mmp-fg-rgb),.25)}
.srcname[hidden]{display:none}
.infobtn{opacity:.85}
.info-wrap{flex:1;display:flex;gap:14px;padding:10px 12px 10px 10px;min-width:0}
.info-art{flex:none;height:100%;aspect-ratio:1;border-radius:14px;background:rgba(var(--mmp-fg-rgb),.1) center/cover no-repeat;box-shadow:0 8px 24px rgba(0,0,0,.35)}
.info-col{flex:1;min-width:0;display:flex;flex-direction:column;position:relative;overflow-y:auto;padding-right:6px;
  scrollbar-width:thin;scrollbar-color:rgba(var(--mmp-fg-rgb),.3) transparent;
  -webkit-mask-image:linear-gradient(#000,#000 calc(100% - 14px),transparent);mask-image:linear-gradient(#000,#000 calc(100% - 14px),transparent)}
.info-head .i-title{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.info-head .i-meta{font-size:12px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.info-head{flex:none}
.info-tabs{display:flex;gap:6px;margin:6px 0;overflow-x:auto;scrollbar-width:none;flex:none}
.info-tabs::-webkit-scrollbar{display:none}
/* title and tabs scroll away with the text, so the text gets the whole panel height */
.info-body{flex:none;font-size:13px;line-height:1.5;padding-bottom:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.info-none{opacity:.6;font-size:12.5px;padding-top:4px}
.ly{opacity:.42;padding:1px 0;cursor:pointer;transition:opacity .25s}
.ly.cur{opacity:1;font-weight:600}
.ly:hover{opacity:.8}
.chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px;white-space:normal}
.chip{font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(var(--mmp-fg-rgb),.12)}
.links{margin-top:8px;font-size:12px;white-space:normal}
.links a{color:inherit;opacity:.75;margin-right:10px}
.radio #shuffleBtn,.radio #repeatBtn,.radio #prevBtn,.noskip #nextBtn{opacity:.5;pointer-events:none;cursor:not-allowed}
.toggle{opacity:.5}
.toggle.on{opacity:1}
.toggle.on::after{content:'';position:absolute;bottom:3px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:currentColor}
.tabs{flex:none;display:flex;align-items:center;gap:6px;padding:10px 4px 8px 14px;overflow-x:auto;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.room-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wheel{position:relative;flex:none;width:132px;overflow-y:auto;scrollbar-width:none;scroll-snap-type:y mandatory;
  display:flex;flex-direction:column;align-items:center;perspective:260px;padding:0 8px 0 10px;
  -webkit-mask-image:linear-gradient(transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(transparent,#000 8%,#000 92%,transparent)}
.wheel::-webkit-scrollbar{display:none}
.wpad{flex:none}
.wtab{flex:none;align-self:stretch;height:30px;margin:2px 0;padding:0 8px;overflow:hidden;text-overflow:ellipsis;border-radius:999px;border:1px solid rgba(var(--mmp-fg-rgb),.22);
  background:rgba(var(--mmp-fg-rgb),.06);color:inherit;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap;
  scroll-snap-align:center;transition:background .2s,color .2s,border-color .2s;will-change:transform}
.wtab.on{background:var(--mmp-accent);color:var(--mmp-on-accent);border-color:var(--mmp-fg);font-weight:600}
.vline{flex:none;width:1px;margin:22px 0;background:linear-gradient(transparent,rgba(var(--mmp-fg-rgb),.5),transparent)}
.tiles{flex:1;min-width:0;display:flex;align-items:center;gap:12px;overflow-x:auto;overflow-y:hidden;padding:10px 16px 10px 14px;
  scroll-snap-type:x proximity;scrollbar-width:none;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 28px),transparent)}
.tiles::-webkit-scrollbar{display:none}
.crumb{position:absolute;top:8px;right:12px;z-index:2;display:flex;align-items:center;gap:6px;max-width:55%;font-size:12px}
.crumb[hidden]{display:none}
.crumb-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.8}
.crumb .btn{flex:none;border:1px solid rgba(var(--mmp-fg-rgb),.22);background:rgba(var(--mmp-fg-rgb),.08);border-radius:50%}
.panel.nested .tiles{padding-top:40px}
.tile.folder .cover{position:relative;background:rgba(var(--mmp-fg-rgb),.08);border:1px solid rgba(var(--mmp-fg-rgb),.16)}
.fplay{position:absolute;right:6px;bottom:6px;width:30px;height:30px;padding:0;border:0;border-radius:50%;cursor:pointer;
  display:grid;place-items:center;background:var(--mmp-accent);color:var(--mmp-on-accent);box-shadow:0 3px 10px rgba(0,0,0,.35);
  transition:transform .15s}
.fplay:hover{transform:scale(1.1)}
.cover .fplay svg{width:16px;height:16px;opacity:1;fill:currentColor;margin-left:2px}
.tiles .msg{flex:1}
.tile{flex:none;width:96px;cursor:pointer;scroll-snap-align:start}
.cover{width:96px;height:96px;border-radius:12px;background:rgba(var(--mmp-fg-rgb),.12) center/cover no-repeat;display:grid;place-items:center;
  box-shadow:0 6px 16px rgba(0,0,0,.3);transition:transform .15s}
.cover svg{width:30px;height:30px;opacity:.5;fill:var(--mmp-fg)}
.tile:hover .cover{transform:translateY(-2px) scale(1.03)}
.tile.artist .cover{border-radius:50%}
.t-name,.t-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t-name{font-size:12.5px;font-weight:600;margin-top:6px}
.t-sub{font-size:11px;opacity:.6}
.room{padding:0 12px 0 4px;border-radius:10px}
.rline{display:flex;align-items:center;gap:4px;min-height:36px}
.room+.room{border-top:1px solid rgba(var(--mmp-fg-rgb),.07)}
.rnow{display:flex;align-items:center;gap:2px;margin:-4px 0 4px 32px;padding:2px 8px 4px 2px;border-radius:12px;background:rgba(var(--mmp-fg-rgb),.07)}
.rnow .btn{width:26px;height:26px}
.rnow .btn svg{width:16px;height:16px}
.rtrack{flex:1;min-width:0;padding-left:4px}
.rt{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85;line-height:15px}
.rseek{position:relative;height:9px;cursor:pointer;touch-action:none}
.rseek .rail{height:2.5px;margin-top:-1.25px}
.rseek .knob{width:8px;height:8px;margin:-4px 0 0 -4px}
.rseek.live{pointer-events:none}
.rseek.live .knob{display:none}
.rpower{opacity:.8}
.rpower.on{color:#3ddc84;opacity:1;filter:drop-shadow(0 0 4px rgba(61,220,132,.7))}
.room.poweroff .rline>*:not(.rpower):not(.room-name):not(.link),.room.poweroff .rnow{opacity:.3;pointer-events:none}
.room.poweroff .room-name{opacity:.45}
.room.waking .link{animation:pw-pulse 1s ease-in-out infinite}
.room-name{flex:0 0 30%;font-size:14px;font-weight:500;opacity:.75}
.room.active .room-name{opacity:1}
.room .slider{flex:1;margin:0 4px}
.pct{width:34px;text-align:right;font-size:12px;opacity:.75;font-variant-numeric:tabular-nums}
.btn.muted{color:#ff4d4f;opacity:1}
.link{opacity:.4}
.link.on{opacity:1;background:rgba(var(--mmp-fg-rgb),.2)}
.mainmark{opacity:.8;cursor:default}
.mainmark:hover{background:none}
.eq{flex:1;display:flex;flex-direction:column;padding:8px 12px 10px 12px;min-width:0;gap:4px}
.eq-bar{display:flex;align-items:center;gap:6px;min-width:0}
.pill{flex:none;height:28px;padding:0 12px;border-radius:999px;border:1px solid rgba(var(--mmp-fg-rgb),.25);background:none;color:inherit;font:inherit;font-size:12px;font-weight:600;cursor:pointer;letter-spacing:.04em}
.pill.on{background:var(--mmp-accent);color:var(--mmp-on-accent);border-color:var(--mmp-fg)}
.preset{flex:none;display:flex;align-items:center;gap:2px;background:rgba(var(--mmp-fg-rgb),.1);border-radius:999px;padding:0 2px}
.pname{text-align:center;font-size:13px;font-weight:600;white-space:nowrap}
/* all possible labels share one grid cell; only the current one is visible, so the control is
   always as wide as its longest label and never jumps */
.stack{display:inline-grid;justify-items:center}
.stack>span{grid-area:1/1;visibility:hidden;white-space:nowrap}
.stack>span.on{visibility:visible}
.eq-status{font-size:12px;opacity:.65;margin-left:auto;padding-right:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.eq-bands{position:relative;display:flex;justify-content:space-between;gap:2px;flex:1;min-height:0;border-radius:12px;background:rgba(0,0,0,.18);padding:2px 4px}
.eq-bands canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.band{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;align-items:center;min-width:0}
.band.pre{margin-right:8px;padding-right:8px;border-right:1px solid rgba(var(--mmp-fg-rgb),.12)}
.bv,.bf{font-size:11px;opacity:.8;font-variant-numeric:tabular-nums;line-height:16px}
.bf{opacity:.6}
.vs{position:relative;flex:1;width:28px;cursor:pointer;touch-action:none}
.vrail{position:absolute;top:0;bottom:0;left:50%;width:4px;margin-left:-2px;border-radius:2px;background:rgba(var(--mmp-fg-rgb),.14)}
.vzero{position:absolute;left:50%;width:12px;margin-left:-6px;top:50%;height:1px;background:rgba(var(--mmp-fg-rgb),.35)}
.vfill{position:absolute;left:50%;width:4px;margin-left:-2px;border-radius:2px;background:var(--mmp-accent)}
.vknob{position:absolute;left:50%;width:22px;height:10px;margin:-5px 0 0 -11px;border-radius:4px;background:var(--mmp-accent);box-shadow:0 1px 4px rgba(0,0,0,.4)}
.eq.disabled .eq-bands{opacity:.4}
@container (max-width:300px){
  .top .btn.sm,.pw-space{width:30px;height:30px}
  .source{width:30px;height:30px}
}
@container (max-width:340px){
  .mc{width:38px;height:38px}
  .mplay{width:44px;height:44px;margin:0 4px}
}
@container (max-width:420px){
  .title{font-size:18px}
  .artist{font-size:13px;line-height:18px;min-height:18px}
  .room-name{flex-basis:28%;font-size:13px}
  .info-art{display:none}
  .wheel{width:112px}
  .tile,.cover{width:84px}
  .cover{height:84px}
  .vs{width:22px}
  .bv,.bf{font-size:10px}
  .band.pre{margin-right:4px;padding-right:4px}
}
`;

const TAG = 'maestro-player-card';

const SPEAKERS_SVG = '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M11 2h9a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4.5 3.4a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4Zm0 6a3.9 3.9 0 1 0 0 7.8a3.9 3.9 0 1 0 0-7.8Z"/><circle cx="15.5" cy="15.3" r="1.5"/><path d="M7.5 5H4.5A1.5 1.5 0 0 0 3 6.5v11A1.5 1.5 0 0 0 4.5 19h3v-2H5V7h2.5Z"/></svg>';

const LIBRARY_SVG = '<svg viewBox="0 0 24 24"><path d="M4.1 4h2v16h-2zM8.1 4h2v16h-2zM12.4 4.6l1.9-.6 5.5 15.4-1.9.6z"/></svg>';

const EQ_SVG = '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 3v18M12 3v18M19 3v18"/></g><rect x="2" y="13" width="6" height="3.4" rx="1.2"/><rect x="9" y="6" width="6" height="3.4" rx="1.2"/><rect x="16" y="15" width="6" height="3.4" rx="1.2"/></svg>';

const TEXT = {
  nothing: 'Nothing playing', sources: 'Sources',
  favorites: 'Favorites', recent: 'Recent', frequent: 'Most played',
  playlist: 'Playlists', album: 'Albums', track: 'Tracks', artist: 'Artists', radio: 'Radio', podcast: 'Podcasts', audiobook: 'Audiobooks',
  loading: 'Loading…', empty: 'Nothing here yet', error: 'Could not load', back: 'Back', folder: 'Folder', playFolder: 'Play folder',
  noPlayers: 'No Music Assistant players found', notFound: 'Entity not found',
  noMa: 'Music Assistant is not installed', noMaHint: 'This card needs the Music Assistant integration',
  reset: 'Reset', custom: 'Custom', on: 'ON', off: 'OFF',
  connecting: 'Connecting to Music Assistant…',
  applying: 'Applying…',
  dynamic: 'Shuffle and repeat are not available in radio mode',
  othersPlaying: 'Music is playing in other rooms',
  unlink: 'Grouped with other players. Tap to leave the group',
  favorite: 'Mark/unmark as a favorite',
  noPower: 'did not switch on',
  info: 'Track info', noInfo: 'No lyrics or descriptions for this track', lyrics: 'Lyrics', aboutArtist: 'Artist', aboutAlbum: 'Album', aboutTrack: 'Track',
  cantGroup: '{a} and {b} can\'t be grouped: Music Assistant only syncs players of the same type (e.g. AirPlay with AirPlay).',
};

// playback row icons, same as the Music Assistant player (Lucide: ISC license, Tabler: MIT license)
const MA_ICON = {
  heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
  shuffleOff: '<path d="M21 17l-18 0"/><path d="M18 4l3 3l-3 3"/><path d="M18 20l3 -3l-3 -3"/><path d="M21 7l-18 0"/>',
  shuffleOn: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
  prev: '<path d="M17.971 4.285A2 2 0 0 1 21 6v12a2 2 0 0 1-3.029 1.715l-9.997-5.998a2 2 0 0 1-.003-3.432z"/><path d="M3 20V4"/>',
  next: '<path d="M21 4v16"/><path d="M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"/>',
  play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
  repeatOff: '<path d="M4 12v-3c0 -1.336 .873 -2.468 2.08 -2.856m3.92 -.144h10m-3 -3l3 3l-3 3"/><path d="M20 12v3a3 3 0 0 1 -.133 .886m-1.99 1.984a3 3 0 0 1 -.877 .13h-13m3 3l-3 -3l3 -3"/><path d="M3 3l18 18"/>',
  repeat: '<path d="M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3"/><path d="M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3"/>',
  repeatOne: '<path d="M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3"/><path d="M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3"/><path d="M11 11l1 -1v4"/>',
};
const maSvg = (k) => `<svg viewBox="0 0 24 24">${MA_ICON[k]}</svg>`;

// extra icons for provider browsing
const FOLDER_P = 'M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z';
const BACK_P = 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z';
// media types that music_assistant.play_media accepts explicitly; others are played by uri only
const PLAY_TYPES = ['track', 'album', 'artist', 'playlist', 'radio', 'podcast', 'audiobook'];
const PROV = 'prov:';

const TABS = {
  favorites: { types: ['playlist', 'album', 'track', 'artist', 'radio'], favorite: true, each: 25 },
  // listening history comes straight from Music Assistant (only tracks that were played)
  recent: { history: 'recent' },
  frequent: { history: 'frequent' },
  playlist: { types: ['playlist'] },
  artist: { types: ['artist'] },
  album: { types: ['album'] },
  track: { types: ['track'] },
  radio: { types: ['radio'] },
  podcast: { types: ['podcast'] },
  audiobook: { types: ['audiobook'] },
};

// a track is loaded: playing, paused, or idle-with-media (MA web player reports idle on pause)
const hasMedia = (st) => !!(st && ['playing', 'paused', 'buffering', 'idle', 'on'].includes(st.state)
  && (st.attributes.media_title || st.attributes.media_content_id));

const EQ_FREQS = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];

const EQ_MAX = 12;

const EQ_Q = EQ_FREQS.map((f, i) => {
  const lo = EQ_FREQS[i - 1] || f / 2, hi = EQ_FREQS[i + 1] || Math.min(f * 2, 20000);
  const n = Math.max(0.25, Math.log2(hi / lo) / 2);
  return Math.sqrt(2 ** n) / (2 ** n - 1);
});

const EQ_PRESETS = [
  ['Flat', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Classical', [0, 0, 0, 0, 0, 0, -7.2, -7.2, -7.2, -9.6]],
  ['Club', [0, 0, 8, 5.6, 5.6, 5.6, 3.2, 0, 0, 0]],
  ['Dance', [9.6, 7.2, 2.4, 0, 0, -5.6, -7.2, -7.2, 0, 0]],
  ['Full Bass', [9.6, 9.6, 9.6, 5.6, 1.6, -4, -8, -10.4, -11.2, -11.2]],
  ['Full Bass & Treble', [7.2, 5.6, 0, -7.2, -4.8, 1.6, 8, 11.2, 12, 12]],
  ['Full Treble', [-9.6, -9.6, -9.6, -4, 2.4, 11.2, 12, 12, 12, 12]],
  ['Laptop / Headphones', [4.8, 11.2, 5.6, -3.2, -2.4, 1.6, 4.8, 9.6, 12, 12]],
  ['Large Hall', [10.4, 10.4, 5.6, 5.6, 0, -4.8, -4.8, -4.8, 0, 0]],
  ['Live', [-4.8, 0, 4, 5.6, 5.6, 5.6, 4, 2.4, 2.4, 2.4]],
  ['Party', [7.2, 7.2, 0, 0, 0, 0, 0, 0, 7.2, 7.2]],
  ['Pop', [-1.6, 4.8, 7.2, 8, 5.6, 0, -2.4, -2.4, -1.6, -1.6]],
  ['Reggae', [0, 0, 0, -5.6, 0, 6.4, 6.4, 0, 0, 0]],
  ['Rock', [8, 4.8, -5.6, -8, -3.2, 4, 8.8, 11.2, 11.2, 11.2]],
  ['Ska', [-2.4, -4.8, -4, 0, 4, 5.6, 8.8, 9.6, 11.2, 9.6]],
  ['Soft', [4.8, 1.6, 0, -2.4, 0, 4, 8, 9.6, 11.2, 12]],
  ['Soft Rock', [4, 4, 2.4, 0, -4, -5.6, -3.2, 0, 2.4, 8.8]],
  ['Techno', [8, 5.6, 0, -5.6, -4.8, 0, 8, 9.6, 9.6, 8.8]],
];

const fLabel = (f) => (f >= 1000 ? `${f / 1000}K` : String(f));

class MAClient {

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
            try { await this.send('auth', { token: this.token }); } catch (e) { reject(e); return; }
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

const fmt = (s) => {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};

const sign = (g) => (g > 0 ? `+${g}` : String(g));

const ALL_TABS = ['favorites', 'recent', 'frequent', 'playlist', 'artist', 'album', 'track', 'radio', 'podcast', 'audiobook'];

const DEFAULTS = {
  show_previous: true,
  show_eq: true,
  show_source: true,
  show_multiroom: true,
  show_spectrum: true,
  show_info: true,
  sync_group_volume: true,
  blur: 2,
  library_limit: 50,
  source_tabs: ['favorites', 'recent', 'frequent', 'playlist', 'artist', 'album', 'track', 'radio'],
  provider_tabs: true,
  show_source_name: true,
};

const ICON_KEYS = ['info', 'play', 'pause', 'next', 'previous', 'shuffle', 'repeat', 'repeat_one', 'volume', 'mute', 'multiroom', 'source', 'dsp', 'power'];

const POWER_MAPS = {};

// Stop what a player plays without breaking music in other rooms (used when its power goes off):
// alone -> pause; synced into another group -> leave it; group leader -> hand the music to the others.
async function silencePlayer(hass, id) {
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

function collectPower(node, map) {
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
function loadPowerMap(hass) {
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

class MaMiniPlayerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._libCache = {};
    this._panel = null;
    this._seekFrac = null;
    this._volFrac = null;
    this._roomDrag = {};
    this._eq = { enabled: true, preamp: 0, gains: EQ_FREQS.map(() => 0) };
    this._loop = (t) => { this._raf = requestAnimationFrame(this._loop); try { this._tick(t); } catch (e) {} };
  }

  static getConfigElement() { return document.createElement(`${TAG}-editor`); }

  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter((id) => id.startsWith('media_player.'));
    const isMa = (id) => hass.entities?.[id]?.platform === 'music_assistant';
    const ok = (id) => !['unavailable', 'unknown'].includes(hass.states[id].state);
    const ma = ids.find((id) => isMa(id) && ok(id)) || ids.find(isMa);
    return { entity: ma || ids[0] || 'media_player.music_assistant' };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error('Please define "entity" (a Music Assistant media_player)');
    this._raw = config;
    // first build waits for the shared MAestro settings (theme, power button…), so the card
    // does not render once and then rebuild with a different size
    if (this._settingsDone) this._configure();
  }

  _configure() {
    const config = withSettings(this._raw, this._settings, 'player');
    this._config = { ...DEFAULTS, icons: {}, ...config };
    if (Array.isArray(config.shade)) {
      if (config.shade_top === undefined) this._config.shade_top = config.shade[0];
      if (config.shade_bottom === undefined) this._config.shade_bottom = config.shade[1];
    }
    this._ma = null;
    this._dspLoaded = false;
    this._build();
    if (this._hass) { this._update(); this._initInlineDsp(); }
  }

  // DSP shown under the player (badge popup): draw it as soon as the card is built
  _initInlineDsp() {
    const di = this.shadowRoot.getElementById('dspInline');
    if (!di || !this._hass) return;
    di.hidden = !this._maAvailable();
    if (this._config.dsp_inline && !this._inlineDone && this._maAvailable()) {
      this._inlineDone = true;
      this._dspLoaded = false;
      this._renderEq(di, true);
    }
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._settingsReq) {
      const done = (st) => {
        if (this._settingsDone) {
          // settings came after the fallback: rebuild only if they change anything
          if (st && JSON.stringify(withSettings(this._raw, st, 'player')) !== JSON.stringify(withSettings(this._raw, this._settings, 'player'))) {
            this._settings = st; this._configure();
          }
          return;
        }
        this._settingsDone = true;
        if (st) this._settings = st;
        if (this._raw) this._configure();
      };
      this._settingsReq = loadSettings(hass, this).then(done);
      setTimeout(() => done(null), 1500);
    }
    if (!this._els) return;
    // HA calls this on every state change anywhere; only react to the entities we show
    if (!prev || this._panel === 'rooms' || this._changed(prev, hass)) this._update();
    this._initInlineDsp();
    if (this._panel === 'rooms') this._updateRooms();
  }

  // shared settings changed in the integration options: rebuild only if it matters here
  _settingsChanged(st) {
    if (!this._settingsDone || !this._raw) { this._settings = st; return; }
    const same = JSON.stringify(withSettings(this._raw, st, 'player')) === JSON.stringify(withSettings(this._raw, this._settings, 'player'));
    this._settings = st;
    if (!same) { this._candMemo = null; this._configure(); }
  }

  // true when an entity this card shows (player, power, other MA players) changed
  _changed(prev, hass) {
    if (prev.entities !== hass.entities || prev.config !== hass.config) return true;
    const ids = [this._config.entity, this._config.power_entity, ...(hass.states[this._config.entity]?.attributes.group_members || []), ...this._maCandidates(hass)];
    return ids.some((id) => id && prev.states[id] !== hass.states[id]);
  }

  getCardSize() { return 4; }

  getGridOptions() { return { columns: 'full', rows: 'auto', min_columns: 12, min_rows: 4 }; }

  connectedCallback() {
    // animate only while the card is on screen
    if (!this._io && 'IntersectionObserver' in window) {
      this._io = new IntersectionObserver(([en]) => {
        this._visible = en.isIntersecting;
        if (this._visible && !this._raf) { this._lastT = 0; this._raf = requestAnimationFrame(this._loop); }
        else if (!this._visible && this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
      });
    }
    this._io?.observe(this);
    // keep the powered-off multiroom button on top of the real one when the card resizes
    if (!this._rs && 'ResizeObserver' in window) {
      this._rs = new ResizeObserver(() => { if (this._els?.card.classList.contains('off')) this._placeRoomsOff(); });
    }
    this._rs?.observe(this);
    if (!this._raf && this._visible !== false) this._raf = requestAnimationFrame(this._loop);
  }

  disconnectedCallback() {
    cancelAnimationFrame(this._raf); this._raf = null;
    for (const k of ['_waveT', '_infoT', '_dynT', '_dyn2T', '_qtT', '_wheelT', '_seekT', '_volT', '_pwT']) clearTimeout(this[k]);
    if (this._saveT) { clearTimeout(this._saveT); this._saveT = null; this._saveDsp(); }
    // fetched again when the card comes back (track may have changed meanwhile)
    this._waveKey = undefined; this._favUri = undefined; this._infoUri = undefined; this._dynKey = null;
    this._io?.disconnect();
    this._rs?.disconnect();
    clearInterval(this._ingressKeep); this._watchOutside(false);
  }

  get _t() { return TEXT; }
  _state(id = this._config.entity) { return this._hass?.states?.[id]; }

  // A player synced into someone else's group plays what the group leader plays, and MA
  // updates the member's own track info later than its grouping: show the leader's track.
  _shown(st = this._state()) {
    const g = st?.attributes.group_members || [];
    const lead = g.length > 1 && g[0] !== st.entity_id ? this._state(g[0]) : null;
    return lead || st;
  }
  _call(service, data = {}, entity = this._config.entity) {
    return this._hass.callService('media_player', service, { entity_id: entity, ...data });
  }

  _icon(name, fallback) {
    const src = this._config.icons?.[name];
    return src ? `<img src="${esc(src)}" alt="" draggable="false">` : fallback;
  }
  _url(u) {
    if (!u) return null;
    return u.startsWith('/') && this._hass?.hassUrl ? this._hass.hassUrl(u) : u;
  }

  _build() {
    const c = this._config;
    const th = resolveTheme(c);
    this._theme = th;
    const cls = [th.glass ? 'glass' : '', `theme-${th.name}`].join(' ');
    this.shadowRoot.innerHTML = `
      <style>${STYLE_BASE}${PLAYER_STYLE}${STYLE_MQ}</style>
      <ha-card id="card" class="${cls}" style="--mmp-blur:${Number(c.blur) || 0}px;${th.vars}">
        <div class="bg" id="bg"></div><div class="shade"></div>
        <div class="content">
          <div class="top">
            <div class="top-left">
              <button class="source" id="sourceBtn" title="${esc(TEXT.sources)}" ${c.show_source ? '' : 'hidden'}><span class="src-icon">${this._icon('source', LIBRARY_SVG)}</span></button>
              ${c.show_eq && !c.dsp_inline ? `<button class="btn sm toggle" id="eqBtn">${this._icon('dsp', EQ_SVG)}</button>` : ''}
              ${c.show_info ? `<button class="btn sm infobtn" id="infoBtn" hidden>${this._icon('info', svg(P.info))}</button>` : ''}
              ${c.show_source_name !== false ? '<span class="srcname" id="srcName" hidden></span>' : ''}
            </div>
            <div class="top-right">
              <button class="btn sm" id="muteBtn"></button>
              <div class="slider" id="vol"><div class="rail"><div class="fill"></div></div><div class="knob"></div></div>
              <span class="divider" id="roomsDiv" ${c.show_multiroom ? '' : 'hidden'}></span>
              <button class="btn sm" id="roomsBtn" ${c.show_multiroom ? '' : 'hidden'}>${this._icon('multiroom', SPEAKERS_SVG)}</button>
              ${this._hasPower() ? '<span class="divider" id="pwDiv"></span><span class="pw-space"></span>' : ''}
            </div>
          </div>
          <div class="meta"><div class="title" id="title"></div><div class="artist" id="artist"></div></div>
          <div class="seek" id="seek">
            <div class="viz" id="wave"><canvas id="viz"></canvas></div>
            <div class="slider" id="progress"><div class="rail"><div class="fill"></div></div><div class="knob"></div></div>
            <div class="times"><span id="pos">0:00</span><span id="dur">0:00</span></div>
          </div>
          <div class="controls">
            <div class="cside l">
              <button class="mc fav" id="favBtn" title="${esc(TEXT.favorite)}" hidden>${maSvg('heart')}</button>
              <button class="mc" id="shuffleBtn"></button>
              ${c.show_previous ? `<button class="mc" id="prevBtn">${this._icon('previous', maSvg('prev'))}</button>` : ''}
            </div>
            <button class="mplay" id="playBtn"></button>
            <div class="cside r">
              <button class="mc" id="nextBtn">${this._icon('next', maSvg('next'))}</button>
              <button class="mc" id="repeatBtn"></button>
            </div>
          </div>
        </div>
        ${c.dsp_inline ? '<div class="dsp-inline" id="dspInline"></div>' : ''}
        <div class="panel" id="panel"></div>
        ${this._hasPower() ? `<button class="btn sm power" id="powerBtn">${this._icon('power', svg(P.power))}</button>` : ''}
        ${this._hasPower() && c.show_multiroom ? `<button class="btn sm roomsoff" id="roomsOff">${this._icon('multiroom', SPEAKERS_SVG)}</button><span class="divider roomsoff-div" id="roomsOffDiv"></span>` : ''}
      </ha-card>`;
    const $ = (id) => this.shadowRoot.getElementById(id);
    this._els = {
      card: $('card'), bg: $('bg'), title: $('title'), artist: $('artist'),
      vol: $('vol'), muteBtn: $('muteBtn'), progress: $('progress'), canvas: $('viz'), wave: $('wave'), seek: $('seek'), pos: $('pos'), dur: $('dur'),
      info: $('infoBtn'), rooms: $('roomsBtn'), roomsDiv: $('roomsDiv'), fav: $('favBtn'), roomsOff: $('roomsOff'), roomsOffDiv: $('roomsOffDiv'), pwDiv: $('pwDiv'), srcName: $('srcName'),
      shuffle: $('shuffleBtn'), play: $('playBtn'), repeat: $('repeatBtn'), eqBtn: $('eqBtn'), panel: $('panel'), power: $('powerBtn'),
    };
    this._cache = {};
    this._pic = undefined;
    this._panel = null;
    this._inlineDone = false;

    if (this._els.power) this._els.power.onclick = () => this._togglePower();
    $('sourceBtn').onclick = () => this._togglePanel('src');
    if (this._els.info) this._els.info.onclick = () => this._togglePanel('info');
    $('roomsBtn').onclick = () => (this._unlinkMode ? this._unlink() : this._togglePanel('rooms'));
    if (this._els.roomsOff) this._els.roomsOff.onclick = () => this._togglePanel('rooms');
    if (this._els.eqBtn) this._els.eqBtn.onclick = () => this._togglePanel('eq');
    this._els.muteBtn.onclick = () => this._muteAll();
    this._els.shuffle.onclick = () => this._queueToggle('shuffle', () => ({ shuffle: !this._state()?.attributes.shuffle }));
    this._els.repeat.onclick = () => this._queueToggle('repeat', () => {
      const order = ['off', 'all', 'one'];
      const cur = this._state()?.attributes.repeat || 'off';
      return { repeat: order[(order.indexOf(cur) + 1) % 3] };
    });
    this._els.play.onclick = () => this._call('media_play_pause');
    this._els.fav.onclick = () => this._toggleFavorite();
    $('nextBtn').onclick = () => this._next();
    if ($('prevBtn')) $('prevBtn').onclick = () => this._call('media_previous_track');

    const seekEnd = (f) => {
      const dur = this._duration(this._shown()?.attributes || {});
      if (dur) this._call('media_seek', { seek_position: Math.round(f * dur) });
      clearTimeout(this._seekT);
      this._seekT = setTimeout(() => { this._seekFrac = null; }, 1500);
    };
    this._drag(this._els.progress, (f) => { this._seekFrac = f; }, seekEnd);
    this._drag(this._els.wave, (f) => { this._seekFrac = f; }, seekEnd);
    this._els.wave.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const r = this._els.wave.getBoundingClientRect();
      this._waveHover = r.width ? clamp((ev.clientX - r.left) / r.width) : null;
    });
    this._els.wave.addEventListener('pointerleave', () => { this._waveHover = null; });

    let last = 0;
    this._drag(this._els.vol, (f) => {
      this._volFrac = f; this._setSlider(this._els.vol, f);
      const now = Date.now(); if (now - last > 250) { last = now; this._setMasterVolume(f); }
    }, (f) => {
      this._setMasterVolume(f);
      clearTimeout(this._volT);
      this._volT = setTimeout(() => { this._volFrac = null; }, 1500);
    });
  }

  _drag(el, onMove, onEnd, axis = 'x') {
    const frac = (e) => {
      const r = el.getBoundingClientRect();
      return axis === 'x' ? clamp((e.clientX - r.left) / r.width) : clamp(1 - (e.clientY - r.top) / r.height);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('drag');
      onMove(frac(e));
      const move = (ev) => onMove(frac(ev));
      const up = (ev) => {
        el.classList.remove('drag');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        onEnd(frac(ev));
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }

  _setSlider(el, f) {
    el.querySelector('.fill').style.width = `${f * 100}%`;
    el.querySelector('.knob').style.left = `${f * 100}%`;
  }

  _html(key, el, html) { if (this._cache[key] !== html) { this._cache[key] = html; el.innerHTML = html; } }
  _text(el, v) { if (el.textContent !== v) el.textContent = v; }

  _update() {
    const st = this._state();
    const t = this._t;
    const e = this._els;
    this._updatePower();
    const noMa = this._hass?.config?.components && !this._hass.config.components.includes('music_assistant');
    if (!st || noMa) {
      e.title.textContent = noMa ? t.noMa : `${t.notFound}: ${this._config.entity}`;
      e.artist.textContent = noMa ? t.noMaHint : '';
      return;
    }
    const src = this._shown(st);
    const a = src.attributes;
    const own = st.attributes;
    const active = hasMedia(src);
    this._active = active;
    this._text(e.title, active ? (a.media_title || '') : t.nothing);
    this._text(e.artist, active ? (a.media_artist || a.media_album_name || '') : (own.friendly_name || ''));
    this._watchWave(active && this._config.show_spectrum !== false ? src : null);

    const playing = src.state === 'playing';
    this._html('play', e.play, playing ? this._icon('pause', maSvg('pause')) : this._icon('play', maSvg('play')));
    e.shuffle.classList.toggle('on', !!a.shuffle);
    this._html('shuffle', e.shuffle, this._icon('shuffle', maSvg(a.shuffle ? 'shuffleOn' : 'shuffleOff')));
    const rep = a.repeat || 'off';
    e.repeat.classList.toggle('on', rep !== 'off');
    this._html('repeat', e.repeat, rep === 'one' ? this._icon('repeat_one', maSvg('repeatOne'))
      : this._icon('repeat', maSvg(rep === 'all' ? 'repeat' : 'repeatOff')));
    this._watchFavorite(active ? a.media_content_id : null);
    this._html('mute', e.muteBtn, own.is_volume_muted ? this._icon('mute', svg(P.mute)) : this._icon('volume', svg(P.volume)));
    e.muteBtn.classList.toggle('muted', !!own.is_volume_muted);
    if (this._volFrac == null) this._setSlider(e.vol, clamp(+own.volume_level || 0));
    if (e.rooms) {
      // multiroom makes sense only with a second player to group with
      const players = this._maPlayers();
      const multi = !!this._config.show_multiroom && players.length > 1;
      // multiroom off but still grouped (e.g. from before): offer a one-tap "leave the group"
      this._unlinkMode = !multi && this._group(this._config.entity).length > 0;
      e.rooms.hidden = !multi && !this._unlinkMode;
      e.roomsDiv.hidden = e.rooms.hidden;
      if (!multi && this._panel === 'rooms') this._togglePanel('rooms');
      this._html('rooms', e.rooms, this._unlinkMode ? svg(P.link) : this._icon('multiroom', SPEAKERS_SVG));
      e.rooms.classList.toggle('link', this._unlinkMode);
      e.rooms.classList.toggle('on', this._unlinkMode);
      const others = !this._unlinkMode && this._othersPlaying(players);
      e.rooms.classList.toggle('playing', others);
      e.rooms.title = this._unlinkMode ? t.unlink : others ? t.othersPlaying : '';
      if (e.roomsOff) {
        const appears = multi && !e.roomsOff.classList.contains('show');
        e.roomsOff.classList.toggle('show', multi);
        e.roomsOffDiv.classList.toggle('show', multi);
        // layout is read only when the button appears (power-off and resizes place it too)
        if (appears && e.card.classList.contains('off')) this._placeRoomsOff();
        e.roomsOff.classList.toggle('playing', others);
        e.roomsOff.title = others ? t.othersPlaying : '';
      }
    }
    if (e.eqBtn) e.eqBtn.hidden = !this._maAvailable();
    if (e.eqBtn) e.eqBtn.classList.toggle('on', this._panel === 'eq' || (this._dspLoaded && this._eq.enabled && this._eq.gains.some((g) => g)));

    const dur = this._duration(a);
    this._text(e.dur, active ? (dur ? fmt(dur) : 'LIVE') : '0:00');
    e.progress.classList.toggle('live', !active || !dur);
    this._live = active && !dur;
    this._applyRadio();

    clearTimeout(this._dynT);
    this._dynT = setTimeout(() => this._checkDynamic(false), 400);
    this._scheduleInfo(active ? a.media_content_id : null);

    const pic = active && this._theme?.art ? (a.entity_picture_local || a.entity_picture) : null;
    if (pic !== this._pic) {
      this._pic = pic;
      const url = this._url(pic);
      e.bg.style.backgroundImage = url ? `url("${url.replace(/"/g, '%22')}")` : '';
    }
  }

  // radio / stream station: Music Assistant treats it as live (no song length to seek in)
  _isStream(a) { return /:\/\/radio\//.test(a.media_content_id || ''); }

  // media duration as Music Assistant presents it (none for live streams)
  _duration(a) { return this._isStream(a) ? 0 : +a.media_duration || 0; }

  _position(st) {
    const a = st.attributes;
    // HA has no position for streams: use Music Assistant's own queue position
    const q = this._qPos;
    if (a.media_position == null && a.media_position_updated_at == null && q && q.uri === a.media_content_id) {
      let p = +q.elapsed || 0;
      if (st.state === 'playing' && q.at) p += Math.max(0, Date.now() - q.at) / 1000;
      return p;
    }
    let p = +a.media_position || 0;
    if (st.state === 'playing' && a.media_position_updated_at) {
      p += (Date.now() - new Date(a.media_position_updated_at).getTime()) / 1000;
    }
    const d = +a.media_duration || 0;
    return d ? Math.min(p, d) : p;
  }

  _tick(time) {
    if (!this._config || !this._els) return;
    const st = this._shown();
    if (!st) return;
    const active = this._active;
    const dur = active ? this._duration(st.attributes) : 0;
    const pos = active ? this._position(st) : 0;
    const frac = this._seekFrac != null ? this._seekFrac : dur ? clamp(pos / dur) : 0;
    const step = Math.round(frac * 1000);
    if (step !== this._lastFrac && !this._wave) { this._lastFrac = step; this._setSlider(this._els.progress, frac); }
    else if (this._wave) this._lastFrac = null;
    const txt = fmt(this._seekFrac != null ? this._seekFrac * dur : pos);
    if (txt !== this._lastPos) { this._lastPos = txt; this._els.pos.textContent = txt; }
    this._drawWave(frac);
    if (this._panel === 'eq' || this._config.dsp_inline) this._drawEqGraph();
    if (this._panel === 'info' && this._lrc && this._infoTab === 'lyrics') this._syncLyrics(st);
    if (this._panel === 'rooms' && time - (this._roomsT || 0) > 500) { this._roomsT = time; this._roomsProgress(); }
  }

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
    let bins = null;
    try { bins = (await this._waveGet())?.bins; } catch (_) { bins = null; }
    if (key !== this._waveKey) return;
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

  _hasPower() { return !!this._config.power_entity && this._config.show_power !== false; }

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

  // favorite state of the playing item, read from Music Assistant on every track change
  _watchFavorite(uri) {
    const btn = this._els.fav;
    if (!btn) return;
    if (uri !== this._favUri) {
      this._favUri = uri;
      this._fav = null;
      if (uri && uri.includes('://') && this._maAvailable()) {
        this._favorite().then((r) => { if (this._favUri === uri) { this._fav = !!r?.favorite; this._paintFavorite(); } }).catch(() => {});
      }
    }
    this._paintFavorite();
  }

  _paintFavorite() {
    const btn = this._els.fav;
    btn.hidden = this._fav == null;
    btn.classList.toggle('on', !!this._fav);
  }

  async _toggleFavorite() {
    if (this._fav == null) return;
    const want = !this._fav;
    this._fav = want; this._paintFavorite();
    try {
      await this._favorite(want);
    } catch (e) {
      this._fav = !want; this._paintFavorite();
      this._notify(String(e?.message || e));
    }
  }

  // read (want undefined) or set the favorite state of what is playing
  async _favorite(want) {
    if (this._companion()) {
      const msg = { type: 'maestro_cards/player/favorite', entity_id: this._config.entity };
      if (want !== undefined) msg.favorite = want;
      return this._hass.callWS(msg);
    }
    const ma = this._maClient();
    const uri = this._shown()?.attributes.media_content_id;
    const item = await ma.cmd('music/item_by_uri', { uri });
    if (want === undefined) return { favorite: !!item?.favorite };
    if (want) await ma.cmd('music/favorites/add_item', { item: uri });
    else {
      const lib = item?.provider === 'library' ? item
        : await ma.cmd('music/get_library_item', { media_type: item.media_type, item_id: item.item_id, provider_instance_id_or_domain: item.provider });
      if (lib?.item_id != null) await ma.cmd('music/favorites/remove_item', { media_type: item.media_type, library_item_id: lib.item_id });
    }
    return { favorite: want };
  }

  // The info button is there whenever something plays: the panel always shows the artwork and
  // title; lyrics / descriptions are added when (and if) Music Assistant has them.
  _scheduleInfo(uri) {
    if (!this._config.show_info || !this._els.info) return;
    this._els.info.hidden = !uri;
    if (uri === this._infoUri) return;
    this._infoUri = uri;
    this._info = null;
    this._lrc = null;
    this._infoLoading = !!uri && this._maAvailable();
    clearTimeout(this._infoT);
    if (this._panel === 'info') { if (uri) this._renderInfo(); else this._togglePanel('info'); }
    if (this._infoLoading) this._infoT = setTimeout(() => this._loadInfo(uri), 900);
  }

  async _loadInfo(uri) {
    let info = null;
    try { info = await this._infoGet(); } catch (_) { info = null; }
    if (uri !== this._infoUri) return;
    this._info = info || {};
    this._infoLoading = false;
    if (this._panel === 'info') this._renderInfo();
  }

  async _infoGet() {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/media/info', entity_id: this._config.entity });

    const ma = this._maClient();
    const uri = this._shown()?.attributes.media_content_id;
    const get = (u) => ma.cmd('music/item_by_uri', { uri: u }).catch(() => null);
    const img = (it) => (it?.metadata?.images || []).find((x) => String(x.path || '').startsWith('http'))?.path || null;
    const track = (await get(uri)) || {};
    const m = track.metadata || {};
    const info = { uri, title: track.name, image: img(track), track_description: m.description, genres: m.genres || [], links: m.links || [] };
    if (track.media_type === 'track') {
      const ly = await ma.cmd('metadata/get_track_lyrics', { track }).catch(() => null);
      if (Array.isArray(ly)) [info.lyrics, info.lrc_lyrics] = ly; else if (typeof ly === 'string') info.lyrics = ly;
    }
    const ar = track.artists?.[0]?.uri ? await get(track.artists[0].uri) : null;
    if (ar) { info.artist = ar.name; info.artist_description = ar.metadata?.description; if (!info.genres.length) info.genres = ar.metadata?.genres || []; if (!info.links.length) info.links = ar.metadata?.links || []; }
    const al = track.album?.uri ? await get(track.album.uri) : null;
    if (al) { info.album = al.name; info.year = al.year; info.album_description = al.metadata?.description; info.album_review = al.metadata?.review; info.image = info.image || img(al); }
    return info;
  }

  _renderInfo() {
    const t = this._t, i = this._info || {};
    const a = this._shown()?.attributes || {};
    const pic = this._url(a.entity_picture_local || a.entity_picture) || i.image;
    const tabs = [];
    if (i.lrc_lyrics || i.lyrics) tabs.push(['lyrics', t.lyrics]);
    if (i.artist_description) tabs.push(['artist', t.aboutArtist]);
    if (i.album_description || i.album_review) tabs.push(['album', t.aboutAlbum]);
    if (i.track_description) tabs.push(['track', t.aboutTrack]);
    if (!tabs.some(([k]) => k === this._infoTab)) this._infoTab = tabs[0]?.[0];
    const meta = [i.artist || a.media_artist, i.album || a.media_album_name, i.year].filter(Boolean).join(' · ');
    this._els.panel.innerHTML = `
      <div class="info-wrap">
        <div class="info-art" ${pic ? `style="background-image:url('${esc(pic)}')"` : ''}></div>
        <div class="info-col">
          <div class="info-head"><div class="i-title">${esc(i.title || a.media_title || '')}</div><div class="i-meta">${esc(meta)}</div></div>
          <div class="info-tabs">${tabs.length > 1 ? tabs.map(([k, l]) => `<button class="tab ${k === this._infoTab ? 'on' : ''}" data-itab="${k}">${esc(l)}</button>`).join('') : ''}</div>
          <div class="info-body" id="infoBody"></div>
        </div>
      </div>`;
    this._bindClose();
    this._els.panel.querySelectorAll('[data-itab]').forEach((b) => {
      b.onclick = () => {
        this._infoTab = b.dataset.itab;
        this._els.panel.querySelectorAll('[data-itab]').forEach((x) => x.classList.toggle('on', x === b));
        this._fillInfoBody();
      };
    });
    this._fillInfoBody();
  }

  _fillInfoBody() {
    const body = this.shadowRoot.getElementById('infoBody');
    if (!body) return;
    const i = this._info || {};
    this._lrc = null;
    this._lyIdx = -1;
    const chips = (i.genres || []).length ? `<div class="chips">${i.genres.slice(0, 8).map((g) => `<span class="chip">${esc(g)}</span>`).join('')}</div>` : '';
    const links = (i.links || []).length ? `<div class="links">${i.links.slice(0, 6).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.type || 'link')}</a>`).join('')}</div>` : '';
    const scroller = body.parentElement;
    scroller.scrollTop = 0;
    if (!this._infoTab) {
      body.innerHTML = `<div class="info-none">${this._infoLoading ? this._t.loading : this._t.noInfo}</div>`;
      return;
    }
    if (this._infoTab === 'lyrics') {
      const lrc = parseLrc(i.lrc_lyrics);
      if (lrc.length) {
        this._lrc = lrc;
        body.innerHTML = lrc.map((l, n) => `<div class="ly" data-n="${n}">${esc(l.text) || '&nbsp;'}</div>`).join('');
        body.querySelectorAll('.ly').forEach((el) => {
          el.onclick = () => this._call('media_seek', { seek_position: Math.max(0, Math.round(lrc[+el.dataset.n].t)) });
        });
        const pause = () => { this._lyHold = Date.now() + 4000; };
        scroller.onwheel = pause;
        scroller.ontouchstart = pause;
      } else body.textContent = i.lyrics || '';
    } else if (this._infoTab === 'artist') body.innerHTML = `${esc(i.artist_description)}${chips}${links}`;
    else if (this._infoTab === 'album') body.innerHTML = `${esc([i.album_description, i.album_review].filter(Boolean).join('\n\n'))}${i.label ? `<div class="chips"><span class="chip">${esc(i.label)}</span></div>` : ''}`;
    else body.innerHTML = `${esc(i.track_description)}${chips}`;
  }

  _syncLyrics(st) {
    const pos = this._position(st) + 0.3;
    let idx = -1;
    for (let n = 0; n < this._lrc.length && this._lrc[n].t <= pos; n++) idx = n;
    if (idx === this._lyIdx) return;
    this._lyIdx = idx;
    const body = this.shadowRoot.getElementById('infoBody');
    if (!body) return;
    body.querySelectorAll('.ly.cur').forEach((x) => x.classList.remove('cur'));
    const el = body.querySelector(`.ly[data-n="${idx}"]`);
    if (!el) return;
    el.classList.add('cur');
    const scroller = body.parentElement;
    if (Date.now() > (this._lyHold || 0)) scroller.scrollTo({ top: el.offsetTop - scroller.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' });
  }

  _notify(message) {
    this.dispatchEvent(new CustomEvent('hass-notification', { detail: { message }, bubbles: true, composed: true }));
  }

  // next track; with shuffle on at the last queue item MA has nothing left to shuffle,
  // so jump to a random other item instead of stopping
  async _next() {
    try {
      if (this._companion()) {
        const r = await this._hass.callWS({ type: 'maestro_cards/player/queue/next', entity_id: this._config.entity });
        if (r?.random) return;
        this._call('media_next_track');
        return;
      }
      const a = this._state()?.attributes || {};
      if (a.shuffle && a.repeat !== 'one' && this._maAvailable()) {
        const ma = this._maClient();
        const queueId = a.active_queue || await this._maPlayerId(ma);
        const q = await ma.cmd('player_queues/get', { queue_id: queueId });
        const count = +q?.items || 0, idx = q?.current_index;
        if (!q?.is_dynamic && idx != null && count > 1 && idx >= count - 1) {
          let target = Math.floor(Math.random() * (count - 1));
          if (target >= idx) target += 1;
          await ma.cmd('player_queues/play_index', { queue_id: queueId, index: target });
          return;
        }
      }
    } catch (_) { /* fall back to the plain service */ }
    this._call('media_next_track');
  }

  _queueToggle(attr, data) {
    if (this._dynamic) { this._notify(this._t.dynamic); return; }
    const before = this._state()?.attributes[attr];
    this._call(`${attr}_set`, data());

    clearTimeout(this._qtT);
    this._qtT = setTimeout(async () => {
      if (this._state()?.attributes[attr] !== before) return;
      await this._checkDynamic(true);
      if (this._dynamic) this._notify(this._t.dynamic);
    }, 2000);
  }

  async _checkDynamic(force) {
    const st = this._state();
    const q = st?.attributes.active_queue;
    const key = `${q}|${st?.attributes.media_content_id}|${st?.state}|${st?.attributes.media_title}`;
    if (!q || !this._active || !this._maAvailable()) { this._dynKey = null; this._setDynamic(false); this._setSourceName(null); return; }
    if (!force && key === this._dynKey) return;
    if (!force) {

      clearTimeout(this._dyn2T);
      this._dyn2T = setTimeout(() => this._checkDynamic(true), 3000);
    }
    this._dynKey = key;
    try {
      this._setDynamic(await this._queueIsDynamic(q));
    } catch (_) {}
  }

  _setSourceName(name) {
    const el = this._els.srcName;
    if (!el) return;
    const show = !!name && this._active;
    el.hidden = !show;
    if (show) { this._text(el, name); el.title = name; }
  }

  // direct Music Assistant connection: same lookup as the backend's _source_name
  async _sourceNameDirect(q) {
    const item = q?.current_item || {};
    const media = item.media_item || {};
    let id = item.streamdetails?.provider || (media.provider !== 'library' ? media.provider : null)
      || (media.provider_mappings || []).find((m) => m.provider_instance)?.provider_instance;
    if (!id || id === 'library') return null;
    if (this._providers === undefined) this._providers = (await this._fetchProviders()) || [];
    const p = (this._providers || []).find((x) => x.instance_id === id || x.domain === id);
    return p?.name || id.split('--')[0].replace(/_/g, ' ');
  }

  _setDynamic(v) {
    this._dynamic = v;
    this._applyRadio();
  }

  _applyRadio() {
    const radio = !!(this._dynamic || this._live);
    this._els.card.classList.toggle('radio', radio);
    // a single live stream (e.g. a Pandora station) has nothing to skip to
    this._els.card.classList.toggle('noskip', !!this._live && !this._dynamic && this._queueLen === 1);
  }

  _muteAll() {
    const st = this._state();
    if (!st) return;
    const mute = !st.attributes.is_volume_muted;
    const ids = new Set([this._config.entity, ...(st.attributes.group_members || [])]);
    for (const id of this._maPlayers()) if (this._state(id)?.state === 'playing') ids.add(id);
    for (const id of ids) if (this._state(id)) this._call('volume_mute', { is_volume_muted: mute }, id);
  }

  _setMasterVolume(v) {
    const st = this._state();
    if (!st) return;
    v = Math.round(clamp(v) * 100) / 100;
    const cur = +st.attributes.volume_level || 0;
    this._call('volume_set', { volume_level: v });
    if (!this._config.sync_group_volume) return;
    const members = (st.attributes.group_members || []).filter((id) => id !== this._config.entity && this._state(id));
    const d = v - cur;
    for (const id of members) {
      const mv = +this._state(id).attributes.volume_level || cur;
      this._call('volume_set', { volume_level: Math.round(clamp(mv + d) * 100) / 100 }, id);
    }
  }

  _watchOutside(on) {
    if (on && !this._outside) {
      this._outside = (e) => { if (this._panel && !e.composedPath().includes(this)) this._togglePanel(this._panel); };
      this._escKey = (e) => { if (e.key === 'Escape' && this._panel) this._togglePanel(this._panel); };
      document.addEventListener('pointerdown', this._outside, true);
      document.addEventListener('keydown', this._escKey);
    } else if (!on && this._outside) {
      document.removeEventListener('pointerdown', this._outside, true);
      document.removeEventListener('keydown', this._escKey);
      this._outside = null;
    }
  }

  _togglePanel(kind) {
    const p = this._els.panel;
    const close = this._panel === kind;
    this._panel = close ? null : kind;
    this._watchOutside(!!this._panel);
    p.classList.toggle('open', !close);
    if (kind === 'eq' && !close) this._dspLoaded = false;
    if (!close) {
      p.className = `panel open p-${kind}`;
      if (kind === 'src') this._renderSources();
      else if (kind === 'info') this._renderInfo();
      else if (kind === 'rooms') this._renderRooms();
      else this._renderEq();
    }
    if (this._hass) this._update();
  }

  _bindClose() {
    const p = this._els.panel;
    p.onclick = (e) => {
      const el = e.target;
      if (el === p || el.classList.contains('col') || el.classList.contains('list') || el.classList.contains('tiles')) this._togglePanel(this._panel);
    };
  }

  _renderSources() {
    const t = this._t;
    const tabs = this._tabList();
    if (!tabs.includes(this._tab)) this._tab = tabs[0];
    this._els.panel.innerHTML = `
      <div class="wheel" id="wheel"><div class="wpad"></div>${tabs.map((ty) => `<button class="wtab" data-tab="${esc(ty)}">${esc(this._tabLabel(ty))}</button>`).join('')}<div class="wpad"></div></div>
      <div class="vline"></div>
      <div class="tiles" id="libList"></div>
      <div class="crumb" id="libCrumb" hidden><span class="crumb-name"></span><button class="btn xs crumb-back" title="${esc(t.back)}">${svg(BACK_P)}</button></div>`;
    this._bindClose();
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
        if (b && b.dataset.tab !== this._tab) { this._tab = b.dataset.tab; this._loadLib(this._tab); }
      }, 180);
    }, { passive: true });
    items.forEach((el) => { el.onclick = () => center(el, true); });
    const list = this.shadowRoot.getElementById('libList');
    list.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { list.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    requestAnimationFrame(() => {
      const pad = Math.max(0, wheel.clientHeight / 2 - 17);
      wheel.querySelectorAll('.wpad').forEach((x) => { x.style.height = `${pad}px`; });
      const cur = items.find((x) => x.dataset.tab === this._tab);
      if (cur) center(cur, false);
      paint();
    });
    this._loadLib(this._tab);
    const wantsSources = this._config.provider_tabs !== false || (this._config.source_tabs || []).some((x) => x.startsWith(PROV));
    if (wantsSources && this._providers === undefined) {
      this._providers = null;
      this._fetchProviders().then((list) => {
        // empty (MA still starting, error): ask again the next time the library opens
        this._providers = list.length ? list : undefined;
        if (list.length && this._panel === 'src') this._renderSources();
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
      if (this._tab !== tab || this._panel !== 'src') return;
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
          if (this._tab === tab && this._panel === 'src' && stack[stack.length - 1] === path) this._loadBrowse(tab);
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
    this._els.panel.classList.toggle('nested', label != null);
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
      if (this._tab === tab && this._panel === 'src') this._renderLib(list, items);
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
      // folders can be played as a whole (Music Assistant queues every track inside, sub-folders too)
      const fplay = folder && it.uri && it.is_playable !== false ? `<button class="fplay" title="${esc(this._t.playFolder)}">${svg(P.play)}</button>` : '';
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
      this._togglePanel('src');
    };
    list.querySelectorAll('.tile').forEach((el) => {
      const it = items[+el.dataset.i];
      const fp = el.querySelector('.fplay');
      if (fp) fp.onclick = (e) => { e.stopPropagation(); play({ media_id: it.uri }); };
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

  // Music Assistant players (sorted, main first); recomputed only when the entity list changes
  _maCandidates(hass = this._hass) {
    const main = this._config.entity;
    // an explicit list (card or shared settings): the main player always comes first
    if (Array.isArray(this._config.players)) return [main, ...this._config.players.filter((id) => id !== main)];
    const states = hass.states, ents = hass.entities || {};
    const keyN = Object.keys(states).length;
    const m = this._candMemo;
    if (m && m.ents === ents && m.n === keyN && m.main === main) return m.ids;
    const ids = Object.keys(states)
      .filter((id) => id.startsWith('media_player.'))
      .filter((id) => {
        const a = states[id].attributes;
        return id === main || ents[id]?.platform === 'music_assistant' || 'mass_player_type' in a || a.app_id === 'music_assistant';
      })
      .filter((id) => !ents[id]?.hidden)
      .sort((x, y) => (x === main ? -1 : y === main ? 1 : (states[x].attributes.friendly_name || x).localeCompare(states[y].attributes.friendly_name || y)));
    this._candMemo = { ents, n: keyN, main, ids };
    return ids;
  }

  _maPlayers() {
    const main = this._config.entity;
    const ids = this._maCandidates();
    if (Array.isArray(this._config.players)) return ids.filter((id) => this._state(id));
    return ids.filter((id) => this._state(id) && (id === main || !['unavailable', 'unknown'].includes(this._state(id).state)));
  }
  _name(id) { return this._state(id)?.attributes.friendly_name || id; }

  _group(id) {
    const g = this._state(id)?.attributes.group_members || [];
    return g.length > 1 ? g : [];
  }

  _othersPlaying(players = this._maPlayers()) {
    if (!this._hass) return false;
    const main = this._config.entity;
    return players.some((id) => id !== main && this._state(id)?.state === 'playing');
  }

  // leave the group from a single-room card: as leader, release the other players
  // (this player keeps its music); as a member, this player leaves the group
  async _unlink() {
    const main = this._config.entity;
    const g = this._group(main);
    try {
      if (g[0] === main) { for (const id of g.filter((x) => x !== main)) await this._call('unjoin', {}, id); }
      else await this._call('unjoin', {}, main);
    } catch (e) {
      this._notify(String(e?.message || e));
    }
  }

  async _detachMain() {
    if (!this._group(this._config.entity).length) return;
    try { await silencePlayer(this._hass, this._config.entity); } catch (e) { this._notify(String(e?.message || e)); }
  }

  _renderRooms() {
    const t = this._t;
    const ids = this._maPlayers();
    const main = this._config.entity;
    this._els.panel.innerHTML = `
      <div class="col"><div class="list rooms">${ids.length ? ids.map((id) => `
        <div class="room" data-id="${esc(id)}">
          <div class="rline">
            ${id === main ? `<button class="btn xs link main">${svg(P.star)}</button>` : `<button class="btn xs link">${svg(P.link)}</button>`}
            <span class="room-name">${esc(this._name(id))}</span>
            <button class="btn xs mute"></button>
            <div class="slider vol"><div class="rail"><div class="fill"></div></div><div class="knob"></div></div>
            <span class="pct"></span>
            <button class="btn xs rpower" hidden>${svg(P.power)}</button>
          </div>
          ${id === main ? '' : `<div class="rnow" hidden>
            <button class="btn rplay"></button>
            <button class="btn rnext">${svg(P.next)}</button>
            <div class="rtrack"><div class="rt"></div><div class="slider rseek"><div class="rail"><div class="fill"></div></div><div class="knob"></div></div></div>
          </div>`}
        </div>`).join('') : `<div class="msg">${t.noPlayers}</div>`}</div></div>`;
    this._bindClose();
    this._els.panel.querySelectorAll('.room').forEach((row) => {
      const id = row.dataset.id;
      const link = row.querySelector('.link');
      link.onclick = async () => {
        if (id === main) { if (this._group(main).length) this._detachMain(); return; }
        const members = this._state(main)?.attributes.group_members || [];
        if (members.includes(id)) { this._call('unjoin', {}, id); return; }
        // a powered-off room is switched on first, then joined, so it starts playing at once
        const pe = this._powerFor(id);
        if (pe && !this._entityOn(pe)) {
          row.classList.add('waking');
          const ok = await this._powerOnAndWait(pe);
          row.classList.remove('waking');
          if (!ok) { this._notify(`${this._name(pe)}: ${this._t.noPower}`); return; }
        }
        Promise.resolve(this._call('join', { group_members: [id] }, main)).catch(() => {});
        setTimeout(() => {
          if (!(this._state(main)?.attributes.group_members || []).includes(id)) {
            this._notify(this._t.cantGroup.replace('{a}', this._name(main)).replace('{b}', this._name(id)));
          }
        }, 3000);
      };
      row.querySelector('.mute').onclick = () => this._call('volume_mute', { is_volume_muted: !this._state(id)?.attributes.is_volume_muted }, id);
      row.querySelector('.rpower').onclick = () => {
        const pe = this._powerFor(id);
        if (!pe) return;
        const on = this._entityOn(pe), dom = pe.split('.')[0];
        if (on) silencePlayer(this._hass, id).catch((e) => this._notify(String(e?.message || e)));
        this._hass.callService(['media_player', 'switch', 'light', 'input_boolean', 'fan'].includes(dom) ? dom : 'homeassistant', on ? 'turn_off' : 'turn_on', { entity_id: pe });
      };
      const sl = row.querySelector('.slider.vol');
      const pct = row.querySelector('.pct');
      this._drag(sl, (f) => {
        this._roomDrag[id] = true; this._setSlider(sl, f); pct.textContent = `${Math.round(f * 100)}%`;
      }, (f) => {
        this._call('volume_set', { volume_level: Math.round(f * 100) / 100 }, id);
        setTimeout(() => { delete this._roomDrag[id]; }, 1500);
      });
      const now = row.querySelector('.rnow');
      if (now) {
        now.querySelector('.rplay').onclick = () => this._call('media_play_pause', {}, id);
        now.querySelector('.rnext').onclick = () => this._call('media_next_track', {}, id);
        const seek = now.querySelector('.rseek');
        this._drag(seek, (f) => { this._roomSeek = { id, f }; this._setSlider(seek, f); }, (f) => {
          const dur = +this._state(id)?.attributes.media_duration || 0;
          if (dur) this._call('media_seek', { seek_position: Math.round(f * dur) }, id);
          setTimeout(() => { this._roomSeek = null; }, 1500);
        });
      }
    });
    this._updateRooms();
    loadPowerMap(this._hass).then((m) => { this._powerMap = m; this._updateRooms(); });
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

  _updateRooms() {
    const main = this._config.entity;
    const group = this._state()?.attributes.group_members || [];
    const mainGrouped = this._group(main).length > 0;
    this._els.panel.querySelectorAll('.room').forEach((row) => {
      const id = row.dataset.id;
      const st = this._state(id);
      if (!st) return;
      const a = st.attributes;
      row.classList.toggle('active', st.state === 'playing');
      row.title = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state;
      const link = row.querySelector('.link');
      if (id === main) {

        const html = mainGrouped ? svg(P.link) : svg(P.star);
        if (link.dataset.v !== html) { link.dataset.v = html; link.innerHTML = html; }
        link.classList.toggle('on', mainGrouped);
        link.classList.toggle('mainmark', !mainGrouped);
      } else link.classList.toggle('on', group.includes(id));
      const mute = row.querySelector('.mute');
      const html = a.is_volume_muted ? svg(P.mute) : svg(P.volume);
      if (mute.dataset.v !== html) { mute.dataset.v = html; mute.innerHTML = html; }
      mute.classList.toggle('muted', !!a.is_volume_muted);
      const pe = this._powerFor(id);
      const pb = row.querySelector('.rpower');
      pb.hidden = !pe;
      const pOn = pe ? this._entityOn(pe) : true;
      pb.classList.toggle('on', pOn);
      pb.title = pe ? this._name(pe) : '';
      row.classList.toggle('poweroff', !pOn);
      if (!this._roomDrag[id]) {
        const v = clamp(+a.volume_level || 0);
        this._setSlider(row.querySelector('.slider.vol'), v);
        row.querySelector('.pct').textContent = `${Math.round(v * 100)}%`;
      }
      const now = row.querySelector('.rnow');
      if (now) {
        // own controls only when this room plays its own music: not when it is synced in a
        // group (with the main player or as a follower of another room) or plays the same track
        const g = a.group_members || [];
        const ma = this._state()?.attributes || {};
        const synced = group.includes(id) || (g.length > 1 && g[0] !== id);
        const same = !!a.media_content_id && a.media_content_id === ma.media_content_id && a.media_title === ma.media_title;
        const active = hasMedia(st) && !synced && !same;
        now.hidden = !active;
        if (active) {
          const play = st.state === 'playing' ? svg(P.pause) : svg(P.play);
          const pb = now.querySelector('.rplay');
          if (pb.dataset.v !== play) { pb.dataset.v = play; pb.innerHTML = play; }
          now.querySelector('.rt').textContent = [a.media_title, a.media_artist].filter(Boolean).join(' — ');
        }
      }
    });
    this._roomsProgress();
  }

  _roomsProgress() {
    this._els.panel.querySelectorAll('.room .rnow:not([hidden])').forEach((now) => {
      const id = now.parentElement.dataset.id;
      const st = this._state(id);
      if (!st) return;
      const seek = now.querySelector('.rseek');
      const dur = this._duration(st.attributes);
      seek.classList.toggle('live', !dur);
      if (this._roomSeek?.id === id) return;
      this._setSlider(seek, dur ? clamp(this._position(st) / dur) : 1);
    });
  }

  _maAvailable() {
    return this._companion() || !!this._config.ma_url || this._hass?.user?.is_admin !== false;
  }

  _companion() {
    return !this._config.ma_url && !!this._hass?.config?.components?.includes('maestro_cards');
  }

  async _dspGet() {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/dsp/get', entity_id: this._config.entity });
    const ma = this._maClient();
    return ma.cmd('config/players/dsp/get', { player_id: await this._maPlayerId(ma) });
  }

  async _dspSave(config) {
    if (this._companion()) return this._hass.callWS({ type: 'maestro_cards/player/dsp/save', entity_id: this._config.entity, config });
    const ma = this._maClient();
    return ma.cmd('config/players/dsp/save', { player_id: await this._maPlayerId(ma), config });
  }

  async _queueIsDynamic(queueId) {
    const q = this._companion()
      ? await this._hass.callWS({ type: 'maestro_cards/player/queue/get', entity_id: this._config.entity })
      : await this._maClient().cmd('player_queues/get', { queue_id: queueId });
    this._queueLen = +q?.items || 0;
    this._setSourceName(this._companion() ? q?.source : await this._sourceNameDirect(q));
    const upd = +q?.elapsed_time_last_updated || 0;
    this._qPos = q?.elapsed_time == null ? null : {
      uri: this._state()?.attributes.media_content_id,
      elapsed: +q.elapsed_time,
      at: upd ? upd * 1000 : Date.now(),
    };
    return !!q?.is_dynamic;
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

  _presetIndex() {
    return EQ_PRESETS.findIndex(([, g]) => g.every((v, i) => Math.abs(v - this._eq.gains[i]) < 0.05));
  }

  _renderEq(host = this._els.panel, inline = false) {
    const t = this._t;
    const band = (i, label, g) => `
      <div class="band ${i < 0 ? 'pre' : ''}" data-b="${i}">
        <span class="bv">${sign(g)}</span>
        <div class="vs"><div class="vrail"></div><div class="vzero"></div><div class="vfill"></div><div class="vknob"></div></div>
        <span class="bf">${label}</span>
      </div>`;
    host.innerHTML = `
      <div class="eq" id="eq">
        <div class="eq-bar">
          <button class="pill" id="eqPower"><span class="stack"><span data-v="on">EQ ${t.on}</span><span data-v="off">EQ ${t.off}</span></span></button>
          <div class="preset">
            <button class="btn xs" id="prePrev"><svg viewBox="0 0 24 24" style="transform:rotate(90deg)"><path d="${P.chevron}"/></svg></button>
            <span class="pname stack" id="pname">${EQ_PRESETS.map(([n], i) => `<span data-v="${i}">${esc(n)}</span>`).join('')}<span data-v="custom">${esc(t.custom)}</span></span>
            <button class="btn xs" id="preNext"><svg viewBox="0 0 24 24" style="transform:rotate(-90deg)"><path d="${P.chevron}"/></svg></button>
          </div>
          <button class="pill" id="eqReset">${t.reset}</button>
          <span class="eq-status" id="eqStatus"></span>
        </div>
        <div class="eq-bands"><canvas id="eqGraph"></canvas>
          ${band(-1, 'PRE', this._eq.preamp)}
          ${EQ_FREQS.map((f, i) => band(i, fLabel(f), this._eq.gains[i])).join('')}
        </div>
      </div>`;
    if (!inline) this._bindClose();
    const $ = (id) => this.shadowRoot.getElementById(id);
    $('eqPower').onclick = () => { this._eq.enabled = !this._eq.enabled; this._syncEq(); this._queueSave(); };
    $('eqReset').onclick = () => { this._applyPreset(0); };
    const step = (d) => {
      const cur = this._presetIndex();
      const next = cur < 0 ? (d > 0 ? 0 : EQ_PRESETS.length - 1) : (cur + d + EQ_PRESETS.length) % EQ_PRESETS.length;
      this._applyPreset(next);
    };
    $('prePrev').onclick = () => step(-1);
    $('preNext').onclick = () => step(1);
    host.querySelectorAll('.band').forEach((b) => {
      const i = +b.dataset.b;
      const vs = b.querySelector('.vs');
      const setFromFrac = (f) => {
        const g = Math.round((f * 2 - 1) * EQ_MAX * 2) / 2;
        if (i < 0) this._eq.preamp = g; else this._eq.gains[i] = g;
        this._syncEq();
      };
      this._drag(vs, setFromFrac, (f) => { setFromFrac(f); this._queueSave(); }, 'y');
      vs.addEventListener('dblclick', () => { if (i < 0) this._eq.preamp = 0; else this._eq.gains[i] = 0; this._syncEq(); this._queueSave(); });
    });
    this._syncEq();
    this._loadDsp();
  }

  _applyPreset(idx) {
    this._eq.gains = EQ_PRESETS[idx][1].slice();
    this._eq.enabled = true;
    this._syncEq();
    this._queueSave();
  }

  _eqStatus(text) { const el = this.shadowRoot.getElementById('eqStatus'); if (el) el.textContent = text || ''; }

  _syncEq() {
    const root = this.shadowRoot.getElementById('eq');
    if (!root) return;
    const t = this._t;
    root.classList.toggle('disabled', !this._eq.enabled);
    const power = this.shadowRoot.getElementById('eqPower');
    const state = this._eq.enabled ? 'on' : 'off';
    power.querySelectorAll('.stack>span').forEach((x) => x.classList.toggle('on', x.dataset.v === state));
    power.classList.toggle('on', this._eq.enabled);
    const pi = this._presetIndex();
    const pn = this.shadowRoot.getElementById('pname');
    pn.querySelectorAll(':scope>span').forEach((x) => x.classList.toggle('on', x.dataset.v === (pi >= 0 ? String(pi) : 'custom')));
    root.querySelectorAll('.band').forEach((b) => {
      const i = +b.dataset.b;
      const g = i < 0 ? this._eq.preamp : this._eq.gains[i];
      const f = (g / EQ_MAX + 1) / 2;
      b.querySelector('.bv').textContent = sign(g);
      b.querySelector('.vknob').style.top = `${(1 - f) * 100}%`;
      const fill = b.querySelector('.vfill');
      if (g >= 0) { fill.style.top = `${(1 - f) * 100}%`; fill.style.bottom = '50%'; }
      else { fill.style.top = '50%'; fill.style.bottom = `${f * 100}%`; }
    });
    this._graphDirty = true;
  }

  _drawEqGraph() {
    const cv = this.shadowRoot.getElementById('eqGraph');
    if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    const sizeKey = `${w}x${h}x${dpr}`;
    if (!this._graphDirty && this._graphSize === sizeKey) return;
    this._graphDirty = false; this._graphSize = sizeKey;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cr = cv.getBoundingClientRect();
    const tracks = [...this.shadowRoot.querySelectorAll('.band:not(.pre) .vs')];
    if (!tracks.length) return;
    const r0 = tracks[0].getBoundingClientRect();
    const yOf = (db) => r0.top - cr.top + (1 - (db / EQ_MAX + 1) / 2) * r0.height;
    const first = r0.left + r0.width / 2 - cr.left;

    for (const db of [-12, -6, 0, 6, 12]) {
      const y = Math.round(yOf(db)) + 0.5;
      ctx.strokeStyle = db === 0 ? `rgba(${this._theme.fg},.2)` : `rgba(${this._theme.fg},.07)`;
      ctx.beginPath(); ctx.moveTo(first - 14, y); ctx.lineTo(w, y); ctx.stroke();
    }
    const pts = tracks.map((vs, i) => {
      const r = vs.getBoundingClientRect();
      const g = this._eq.enabled ? clamp(this._eq.gains[i] + this._eq.preamp, -EQ_MAX, EQ_MAX) : 0;
      return [r.left + r.width / 2 - cr.left, yOf(g)];
    });
    const stepX = pts.length > 1 ? pts[1][0] - pts[0][0] : 20;
    const all = [[pts[0][0] - stepX * 0.6, pts[0][1]], ...pts, [pts[pts.length - 1][0] + stepX * 0.6, pts[pts.length - 1][1]]];
    const path = () => {
      ctx.moveTo(all[0][0], all[0][1]);
      for (let i = 0; i < all.length - 1; i++) {
        const p0 = all[i - 1] || all[i], p1 = all[i], p2 = all[i + 1], p3 = all[i + 2] || p2;
        ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
    };
    const zero = yOf(0);
    const grad = ctx.createLinearGradient(0, yOf(EQ_MAX), 0, yOf(-EQ_MAX));
    const A = this._theme.accent;
    grad.addColorStop(0, `rgba(${A},.3)`); grad.addColorStop(0.5, `rgba(${A},.05)`); grad.addColorStop(1, `rgba(${A},.3)`);
    ctx.beginPath(); path();
    ctx.lineTo(all[all.length - 1][0], zero); ctx.lineTo(all[0][0], zero); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath(); path();
    ctx.strokeStyle = `rgba(${A},.85)`; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
  }

  async _loadDsp() {
    const t = this._t;
    this._eqStatus(t.connecting);
    try {
      const dsp = await this._dspGet();
      this._dsp = dsp || {};
      const peq = (this._dsp.filters || []).find((f) => f.type === 'parametric_eq');
      const bands = peq?.bands || [];
      this._eq.gains = EQ_FREQS.map((f) => {
        const b = bands.find((x) => Math.abs(x.frequency - f) / f < 0.12);
        return b ? clamp(Math.round(b.gain * 10) / 10, -EQ_MAX, EQ_MAX) : 0;
      });
      this._eq.preamp = clamp(Math.round((peq?.preamp || 0) * 10) / 10, -EQ_MAX, EQ_MAX);
      this._eq.enabled = !!(this._dsp.enabled && (!peq || peq.enabled));
      this._dspLoaded = true;
      // what saving the loaded state would send: going back to it later is not a change
      this._dspSig = JSON.stringify(this._dspConfig());
      this._eqStatus(this._name(this._config.entity));
      this._syncEq();
    } catch (e) {
      this._eqStatus(`${t.error}: ${e?.message || e}`);
    }
  }

  // Music Assistant restarts the stream on every DSP change (the DSP runs in its ffmpeg
  // chain), which is heard as a short gap. Apply a burst of edits (preset clicks, slider
  // drags) once, after the user pauses, and never re-send an unchanged config.
  _queueSave() {
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => { this._saveT = null; this._saveDsp(); }, 2000);
  }

  // full DSP config for Music Assistant: our parametric EQ merged into the player's filters
  _dspConfig() {
    const base = this._dsp || {};
    const filters = base.filters || [];
    const old = filters.find((f) => f.type === 'parametric_eq');
    const peq = {
      ...(old || {}),
      type: 'parametric_eq',
      enabled: this._eq.enabled,
      preamp: this._eq.preamp,
      bands: EQ_FREQS.map((f, i) => ({
        frequency: f, q: Math.round(EQ_Q[i] * 1000) / 1000, gain: this._eq.gains[i], type: 'peak', enabled: true, channel: 'ALL',
      })),
    };
    return {
      output_gain: 0,
      ...base,
      // DSP on while our EQ or any other filter of the player is on
      enabled: this._eq.enabled || filters.some((f) => f !== old && f.enabled),
      filters: old ? filters.map((f) => (f === old ? peq : f)) : [...filters, peq],
    };
  }

  async _saveDsp() {
    const t = this._t;
    if (!this._dspLoaded) return;
    const config = this._dspConfig();
    const sig = JSON.stringify(config);
    if (sig === this._dspSig) return;
    this._eqStatus(t.applying);
    try {
      await this._dspSave(config);
      this._dsp = config;
      this._dspSig = sig;
      this._eqStatus(this._name(this._config.entity));
    } catch (e) {
      this._eqStatus(`${t.error}: ${e?.message || e}`);
    }
  }

}

const BADGE_STYLE = `
:host{--mmp-fg-rgb:255,255,255;--mmp-fg:rgb(var(--mmp-fg-rgb));--mmp-accent-rgb:255,255,255;--mmp-accent:rgb(var(--mmp-accent-rgb));--mmp-on-accent:#111;--mmp-bg:linear-gradient(135deg,#3a4a7a,#1d2340 60%,#4b3a5e);--mmp-card-bg:#1c2233;--mmp-shade-rgb:12,16,32;--mmp-panel:rgba(14,17,30,.72);--mmp-art:1}

:host{display:inline-block;--b-h:36px}
.b{position:relative;display:flex;align-items:center;gap:4px;height:var(--b-h);padding:0 4px 0 3px;box-sizing:border-box;
  border-radius:calc(var(--b-h) / 2);overflow:hidden;isolation:isolate;color:var(--mmp-fg);max-width:320px;
  background:var(--mmp-card-bg);border:1px solid rgba(var(--mmp-fg-rgb),.18);box-shadow:var(--ha-card-box-shadow,none);
  font-family:var(--ha-font-family-body,inherit);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.bg{position:absolute;inset:-6px;z-index:-2;background:var(--mmp-bg) center/cover no-repeat;filter:blur(3px) saturate(1.1)}
.b::before{content:'';position:absolute;inset:0;z-index:-1;background:rgba(var(--mmp-shade-rgb),calc(var(--mmp-shade-top) + .25))}
.art{position:relative;flex:none;width:30px;height:30px;cursor:pointer}
.seek{position:absolute;left:0;right:0;bottom:0;height:3px;pointer-events:none;z-index:2}
.seek .rail{position:absolute;left:0;right:0;bottom:0;height:2.5px;background:rgba(var(--mmp-fg-rgb),.2)}
.seek .fill{position:absolute;left:0;bottom:0;height:2.5px;width:0;background:var(--mmp-accent);transition:width 1s linear}
.seek.drag .fill{transition:none}
.seek.live{pointer-events:none}
.img{position:absolute;inset:1px;border-radius:50%;background:rgba(var(--mmp-fg-rgb),.15) center/cover no-repeat;display:grid;place-items:center}
.img svg{width:13px;height:13px;fill:var(--mmp-fg);opacity:.7}
.playing .img{animation:spin 12s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.txt{min-width:0;max-width:150px;padding:0 4px 0 2px;line-height:1.15;cursor:pointer}
.t,.a{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t{font-size:12px;font-weight:600}
.t,.a{text-shadow:0 1px 3px rgba(0,0,0,.5)}
.a{font-size:10.5px;opacity:.7}
.bb{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;border:0;padding:0;background:none;color:inherit;cursor:pointer;transition:background .15s,transform .1s}
.bb:hover{background:rgba(var(--mmp-fg-rgb),.15)}
.bb:active{transform:scale(.9)}
.bb svg,.bb img{width:18px;height:18px;fill:currentColor;object-fit:contain}
.power.on{color:#3ddc84;filter:drop-shadow(0 0 4px rgba(61,220,132,.7))}
.power.pending{animation:pw 1s ease-in-out infinite}
@keyframes pw{50%{opacity:.35}}
.off .art,.off #play,.off #next,.off .seek{display:none}
.off .txt{opacity:.6;padding-left:8px}
.b.glass{-webkit-backdrop-filter:blur(16px) saturate(1.5);backdrop-filter:blur(16px) saturate(1.5)}
[hidden]{display:none!important}
`;

class MaMiniPlayerBadge extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }); }

  static getStubConfig(hass) { return MaMiniPlayerCard.getStubConfig(hass); }
  static getConfigForm() {
    const L = { entity: 'Music Assistant player', power_entity: 'Receiver power (optional)', show_next: '"Next" button', show_artist: 'Artist line', show_seek: 'Progress line', theme: 'Color scheme', artwork: 'Artwork background', custom_background: 'Custom: background', custom_accent: 'Custom: buttons & bars', custom_text: 'Custom: text' };
    const TL = THEME_LABELS;
    return {
      schema: [
        { name: 'entity', required: true, selector: { entity: { filter: [{ integration: 'music_assistant', domain: 'media_player' }] } } },
        { name: 'power_entity', selector: { entity: { filter: [{ domain: ['media_player', 'switch', 'input_boolean', 'light'] }] } } },
        { type: 'grid', name: 'opts', flatten: true, schema: [
          { name: 'show_next', default: true, selector: { boolean: {} } },
          { name: 'show_artist', default: true, selector: { boolean: {} } },
          { name: 'show_seek', default: true, selector: { boolean: {} } },
          { name: 'artwork', default: true, selector: { boolean: {} } },
        ] },
        { name: 'theme', default: 'blue', selector: { select: { mode: 'dropdown', options: THEME_NAMES.map((v) => ({ value: v, label: TL[v] })) } } },
        { type: 'grid', name: 'custom', flatten: true, schema: [
          { name: 'custom_background', selector: { color_rgb: {} } },
          { name: 'custom_accent', selector: { color_rgb: {} } },
          { name: 'custom_text', selector: { color_rgb: {} } },
        ] },
      ],
      computeLabel: (s) => L[s.name],
    };
  }

  setConfig(config) {
    if (!config?.entity) throw new Error('Please define "entity"');
    this._raw = config;
    if (this._settingsDone) this._configure();
  }

  _configure() {
    this._config = { show_next: true, show_artist: true, show_seek: true, icons: {}, ...withSettings(this._raw, this._settings, 'player') };
    this._build();
    if (this._hass) this._update();
  }

  set hass(h) {
    const prev = this._hass;
    this._hass = h;
    if (!this._settingsReq) {
      const done = (st) => {
        if (this._settingsDone) return;
        this._settingsDone = true;
        if (st) this._settings = st;
        if (this._raw) this._configure();
      };
      this._settingsReq = loadSettings(h, this).then(done);
      setTimeout(() => done(null), 1500);
    }
    if (this._popup) this._popup.card.hass = h;
    if (!this._els) return;
    const c = this._config;
    const lead = (h.states[c.entity]?.attributes.group_members || [])[0];
    if (prev && prev.states[c.entity] === h.states[c.entity] && (!lead || prev.states[lead] === h.states[lead])
      && (!c.power_entity || prev.states[c.power_entity] === h.states[c.power_entity])) return;
    this._update();
  }

  _settingsChanged(st) {
    const same = JSON.stringify(withSettings(this._raw, st, 'player')) === JSON.stringify(withSettings(this._raw, this._settings, 'player'));
    this._settings = st;
    if (!same && this._settingsDone && this._raw) this._configure();
  }

  _openPopup() {
    const c = this._config;
    const look = {};
    for (const k of ['theme', 'artwork', 'custom_background', 'custom_accent', 'custom_text']) if (c[k] !== undefined) look[k] = c[k];
    openPopup(this, TAG, { entity: c.entity, icons: c.icons || {}, ...look, ...(c.popup_config || {}), dsp_inline: true, ...(c.power_entity ? { power_entity: c.power_entity } : {}) });
  }

  connectedCallback() { clearInterval(this._timer); this._timer = setInterval(() => this._progress(), 1000); }
  disconnectedCallback() { clearInterval(this._timer); this._popup?.close(); }

  _icon(name, fallback) {
    const src = this._config.icons?.[name];
    return src ? `<img src="${esc(src)}" alt="">` : fallback;
  }

  _build() {
    const c = this._config;
    const th = resolveTheme(c);
    this._theme = th;
    this.shadowRoot.innerHTML = `<style>${BADGE_STYLE}</style>
      <div class="b ${th.glass ? 'glass' : ''}" id="b" style="${th.vars}">
        <div class="bg" id="bg"></div>
        <div class="art"><div class="img" id="img"></div></div>
        <div class="txt" id="txt"><div class="t" id="t"></div><div class="a" id="a" ${c.show_artist ? '' : 'hidden'}></div></div>
        <button class="bb" id="play"></button>
        <button class="bb" id="next" ${c.show_next ? '' : 'hidden'}>${this._icon('next', svg(P.next))}</button>
        ${c.power_entity ? `<button class="bb power" id="power">${this._icon('power', svg(P.power))}</button>` : ''}
        <div class="seek" id="seek" ${c.show_seek ? '' : 'hidden'}><div class="rail"></div><div class="fill" id="fill"></div></div>
      </div>`;
    const $ = (id) => this.shadowRoot.getElementById(id);
    this._els = { b: $('b'), bg: $('bg'), img: $('img'), seek: $('seek'), fill: $('fill'), t: $('t'), a: $('a'), play: $('play'), next: $('next'), power: $('power') };
    this._cache = {};
    const call = (svc, data = {}, id = c.entity) => this._hass.callService('media_player', svc, { entity_id: id, ...data });
    this._els.play.onclick = (e) => { e.stopPropagation(); call('media_play_pause'); };
    this._els.next.onclick = (e) => { e.stopPropagation(); call('media_next_track'); };
    const open = () => {
      if (c.popup === false) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: c.entity }, bubbles: true, composed: true }));
      else this._openPopup();
    };
    $('txt').onclick = open;
    this.shadowRoot.querySelector('.art').onclick = open;
    if (this._els.power) this._els.power.onclick = (ev) => {
      ev.stopPropagation();
      const id = c.power_entity, on = this._powerOn(), dom = id.split('.')[0];
      const svc = on ? 'turn_off' : 'turn_on';
      if (on) silencePlayer(this._hass, c.entity).catch(() => {});
      this._hass.callService(['media_player', 'switch', 'light', 'input_boolean', 'fan'].includes(dom) ? dom : 'homeassistant', svc, { entity_id: id });
      this._pending = !on; clearTimeout(this._pT);
      this._pT = setTimeout(() => { this._pending = null; this._update(); }, 20000);
      this._update();
    };

  }

  _powerOn() {
    const id = this._config.power_entity;
    if (!id) return true;
    const ps = this._hass?.states[id];
    return !!ps && !['off', 'standby', 'unavailable', 'unknown'].includes(ps.state);
  }

  _update() {
    const st = this._hass.states[this._config.entity];
    const e = this._els;
    const t = TEXT;
    if (!st) { e.t.textContent = `${t.notFound}`; return; }
    const a = st.attributes;
    const on = this._powerOn();
    if (this._pending != null && on === this._pending) { this._pending = null; clearTimeout(this._pT); }
    e.b.classList.toggle('off', !on);
    if (e.power) { e.power.classList.toggle('on', on); e.power.classList.toggle('pending', this._pending != null); }
    // a synced group member shows what its group leader plays
    const g = a.group_members || [];
    const lead = g.length > 1 && g[0] !== st.entity_id ? this._hass.states[g[0]] : null;
    const src = lead || st, m = src.attributes;
    const active = hasMedia(src);
    this._active = active;
    this._src = src.entity_id;
    e.b.classList.toggle('playing', src.state === 'playing');
    e.t.textContent = !on ? (a.friendly_name || '') : active ? (m.media_title || '') : t.nothing;
    e.a.textContent = !on ? '' : active ? (m.media_artist || m.media_album_name || '') : (a.friendly_name || '');
    e.a.hidden = !this._config.show_artist || !on;
    const playHtml = src.state === 'playing' ? this._icon('pause', svg(P.pause)) : this._icon('play', svg(P.play));
    if (this._cache.play !== playHtml) { this._cache.play = playHtml; e.play.innerHTML = playHtml; }
    const pic = active ? (m.entity_picture_local || m.entity_picture) : null;
    const bgPic = this._theme?.art ? pic : null;
    if (pic !== this._cache.pic) {
      this._cache.pic = pic;
      const url = pic ? (pic.startsWith('/') && this._hass.hassUrl ? this._hass.hassUrl(pic) : pic) : null;
      const css = url ? `url("${url.replace(/"/g, '%22')}")` : '';
      e.img.style.backgroundImage = css; e.bg.style.backgroundImage = bgPic ? css : '';
      e.img.innerHTML = url ? '' : svg(P.note);
    }
    this._progress();
  }

  _progress() {
    const st = this._hass?.states[this._src || this._config?.entity];
    if (!st || !this._els) return;
    const a = st.attributes;
    // live streams (radio stations) have no song length to show progress against
    const dur = this._active && !/:\/\/radio\//.test(a.media_content_id || '') ? +a.media_duration || 0 : 0;
    let pos = +a.media_position || 0;
    if (st.state === 'playing' && a.media_position_updated_at) pos += (Date.now() - new Date(a.media_position_updated_at).getTime()) / 1000;
    const f = this._seekF != null ? this._seekF : dur ? clamp(pos / dur) : (this._active ? 1 : 0);
    this._els.fill.style.width = `${f * 100}%`;
    this._els.seek.classList.toggle('live', !dur);
  }
}

function parseLrc(lrc) {
  if (!lrc || typeof lrc !== 'string') return [];
  const out = [];
  for (const line of lrc.split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!tags.length) continue;
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: +m[1] * 60 + +m[2], text });
  }
  return out.sort((a, b) => a.t - b.t);
}

const EDITOR_TEXT = {
  entity: 'Music Assistant player', show_power: 'Power button', power_entity: 'Entity for the power button',
  g_buttons: 'Buttons & elements', g_look: 'Appearance', g_sources: 'Sources', g_rooms: 'Multiroom', icons: 'Custom icons', g_conn: 'Connection',
  show_source_name: 'Music source name',
  show_previous: '"Previous" button', show_eq: 'DSP button', show_source: 'Library button', show_multiroom: 'Multiroom button',
  sync_group_volume: 'Main volume moves the whole group',
  theme: 'Color scheme', artwork: 'Artwork as background', custom_background: 'Background color', custom_accent: 'Buttons, sliders & spectrum color', custom_text: 'Text color',
  blur: 'Artwork blur', overlay: 'Overlay',
  source_tabs: 'Tabs', library_limit: 'Items per tab',
  provider_tabs: 'Add all Music Assistant sources automatically',
  h_provider_tabs: 'Used while no source is picked in the Tabs list. Once you add or move a source there, the list decides.',
  h_source_tabs: 'Music Assistant sources (Pandora, local files…) can be added, moved and removed here too.',
  players: 'Players you can group with',
  ma_url: 'Music Assistant URL', ma_token: 'Music Assistant token', ma_player_id: 'Music Assistant player id',
  config_entry_id: 'Music Assistant config entry id', ma_addon: 'Music Assistant add-on slug',
  h_power_entity: 'While it is off the player is blurred and only the power button works.',
  h_players: 'Empty = the players picked in the MAestro integration settings (all Music Assistant players if none are picked there). The button hides by itself while only one player is available.',
  h_show_multiroom: 'Off: this card controls only its own player, without the multiroom panel.',
  h_icons: 'Path to an image, e.g. /local/ma-player/play.svg. Empty = built-in icon.',
  h_ma_url: 'Only for a standalone Music Assistant server. With the add-on, DSP connects automatically.',
  h_config_entry_id: 'Only if sources fail to load for non-admin users.',
};

class MaMiniPlayerCardEditor extends HTMLElement {
  setConfig(config) { this._config = config; this._render(); this._loadSources(); }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._form) { this._render(); this._loadSources(); } else this._form.hass = hass;
  }

  // installed Music Assistant sources, offered as tabs in the "Tabs" list
  async _loadSources() {
    const entity = this._config?.entity;
    if (!this._hass || !entity || this._srcFor === entity) return;
    this._srcFor = entity;
    if (!this._hass.config?.components?.includes('maestro_cards')) return;
    try {
      const list = await this._hass.callWS({ type: 'maestro_cards/player/providers', entity_id: entity });
      if (this._srcFor !== entity) return;
      this._sources = list || [];
      this._render();
    } catch (_) { /* no Music Assistant player picked yet */ }
  }

  _autoTabs() { return [...DEFAULTS.source_tabs, ...(this._sources || []).map((p) => PROV + p.instance_id)]; }

  _tabOptions() {
    const T = TEXT;
    const opts = ALL_TABS.map((v) => ({ value: v, label: T[v] || v }));
    for (const p of this._sources || []) opts.push({ value: PROV + p.instance_id, label: p.name });
    // a source that is in the list but no longer installed stays visible so it can be removed
    for (const v of this._config?.source_tabs || []) if (!opts.some((o) => o.value === v)) opts.push({ value: v, label: v.replace(PROV, '') });
    return opts;
  }

  get _l() { return EDITOR_TEXT; }

  _schema() {
    const L = this._l, T = TEXT;
    const bool = (name) => ({ name, selector: { boolean: {} } });
    const text = (name, type) => ({ name, selector: { text: type ? { type } : {} } });
    return [
      { name: 'entity', required: true, selector: { entity: { filter: [{ integration: 'music_assistant', domain: 'media_player' }] } } },
      { name: 'show_power', selector: { boolean: {} } },
      ...(this._powerOnInEditor ? [{ name: 'power_entity', required: true, selector: { entity: { filter: [{ domain: ['media_player', 'switch', 'input_boolean', 'light'] }] } } }] : []),
      // one switch per line; waveform and track info are always on (keys still honoured in YAML)
      { type: 'expandable', name: 'g_buttons', flatten: true, icon: 'mdi:gesture-tap-button', schema: [
        bool('show_previous'), bool('show_eq'), bool('show_source'), bool('show_source_name'),
      ] },
      { type: 'expandable', name: 'g_look', flatten: true, icon: 'mdi:palette', schema: [
        { name: 'theme', selector: { select: { mode: 'dropdown', options: THEME_NAMES.map((v) => ({ value: v, label: THEME_LABELS[v] })) } } },
        ...(this._data?.theme === 'custom' ? [
          { type: 'grid', name: 'g_custom', flatten: true, schema: [
            { name: 'custom_background', selector: { color_rgb: {} } },
            { name: 'custom_accent', selector: { color_rgb: {} } },
            { name: 'custom_text', selector: { color_rgb: {} } },
          ] },
        ] : []),
        { name: 'artwork', selector: { boolean: {} } },
        { name: 'blur', selector: { number: { min: 0, max: 40, step: 1, mode: 'slider', unit_of_measurement: 'px' } } },
        { name: 'overlay', selector: { number: { min: 0, max: 1, step: 0.05, mode: 'slider' } } },
      ] },
      { type: 'expandable', name: 'g_sources', flatten: true, icon: 'mdi:music-box-multiple', schema: [
        { name: 'source_tabs', selector: { select: { multiple: true, reorder: true, mode: 'list', options: this._tabOptions() } } },
        { name: 'library_limit', selector: { number: { min: 5, max: 500, step: 5, mode: 'box' } } },
        { name: 'provider_tabs', selector: { boolean: {} } },
      ] },
      { type: 'expandable', name: 'g_rooms', flatten: true, icon: 'mdi:speaker-multiple', schema: [
        bool('show_multiroom'),
        ...(this._data?.show_multiroom === false ? [] : [
          { name: 'players', selector: { entity: { multiple: true, filter: [{ integration: 'music_assistant', domain: 'media_player' }] } } },
          bool('sync_group_volume'),
        ]),
      ] },
      { type: 'expandable', name: 'icons', icon: 'mdi:image-edit', schema: ICON_KEYS.map((k) => text(k)) },
      { type: 'expandable', name: 'g_conn', flatten: true, icon: 'mdi:lan-connect', schema: [
        text('ma_url'), text('ma_token', 'password'), text('ma_player_id'), text('config_entry_id'), text('ma_addon'),
      ] },
    ];
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.computeLabel = (s) => this._l[s.name] || (ICON_KEYS.includes(s.name) ? s.name : undefined) || s.name;
      this._form.computeHelper = (s) => this._l[`h_${s.name}`] || (s.name === 'icons' ? this._l.h_icons : undefined);
      this._form.addEventListener('value-changed', (e) => this._changed(e.detail.value));
      this.appendChild(this._form);
    }
    const c = this._config;
    const data = { ...DEFAULTS, ...c, icons: { ...(c.icons || {}) } };
    // show what the card shows: in automatic mode, the sources follow the regular tabs
    if (!c.source_tabs && c.provider_tabs !== false) data.source_tabs = this._autoTabs();
    data.show_power = c.show_power ?? !!c.power_entity;
    this._powerOnInEditor = data.show_power;
    const th = resolveTheme(c);
    data.theme = th.name;
    data.artwork = th.art;
    // one "Overlay" slider drives both the top and the bottom shade
    data.overlay = c.shade_top ?? c.shade?.[0] ?? c.shade_bottom ?? th.bottom;
    delete data.shade_top; delete data.shade_bottom; delete data.shade;
    if (th.name === 'custom') {
      data.custom_background ??= [28, 34, 51];
      data.custom_accent ??= [255, 255, 255];
      data.custom_text ??= th.fg.split(',').map(Number);
    }
    this._data = data;
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = data;
  }

  _changed(value) {
    const out = { type: this._config.type };
    const order = ['entity', 'power_entity'];
    const entries = Object.entries(value).sort(([a], [b]) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    for (const [k, v] of entries) {
      if (k === 'type' || k === 'shade' || k === 'shade_top' || k === 'shade_bottom') continue;
      if (k === 'overlay') {
        const c = this._config;
        if (v === this._data?.overlay) {
          // untouched: keep whatever the card had (theme default, or separate top/bottom)
          if (c.shade_top !== undefined) out.shade_top = c.shade_top;
          if (c.shade_bottom !== undefined) out.shade_bottom = c.shade_bottom;
          if (c.shade !== undefined && c.shade_top === undefined && c.shade_bottom === undefined) out.shade = c.shade;
        } else { out.shade_top = v; out.shade_bottom = v; }
        continue;
      }
      if (k === 'show_power') { if (v) out.show_power = true; continue; }
      if (k === 'theme') { if (v !== 'blue') out.theme = v; continue; }
      if (k.startsWith('custom_') && value.theme !== 'custom') continue;

      if (k === 'artwork' && value.theme !== resolveTheme(this._config).name && !(k in this._config)) continue;
      if (k === 'artwork') {
        const def = resolveTheme({ theme: value.theme, custom_background: value.custom_background, custom_accent: value.custom_accent, custom_text: value.custom_text });
        const d = def.art;
        if (v !== d) out[k] = v;
        continue;
      }
      if (k === 'power_entity' && !value.show_power) continue;
      if (v === '' || v === undefined || v === null) continue;
      if (Array.isArray(v) && !v.length && k !== 'source_tabs') continue;
      if (k === 'icons') {
        const icons = Object.fromEntries(Object.entries(v).filter(([, x]) => x));
        if (Object.keys(icons).length) out.icons = icons;
        continue;
      }
      // untouched automatic tab list: keep it automatic (new sources keep appearing)
      if (k === 'source_tabs' && !this._config.source_tabs && JSON.stringify(v) === JSON.stringify(this._autoTabs())) continue;
      if (k in DEFAULTS && JSON.stringify(DEFAULTS[k]) === JSON.stringify(v)) continue;
      out[k] = v;
    }
    this._config = out;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: out }, bubbles: true, composed: true }));
  }
}

window.customBadges = window.customBadges || [];
window.customCards = window.customCards || [];
if (!customElements.get(TAG)) customElements.define(TAG, MaMiniPlayerCard);
if (!customElements.get('maestro-player-badge')) customElements.define('maestro-player-badge', MaMiniPlayerBadge);
if (!window.customBadges.some((b) => b.type === 'maestro-player-badge')) {
  window.customBadges.push({ type: 'maestro-player-badge', name: 'MAestro Player (badge)', description: 'Tiny pill player. Requires Music Assistant.', preview: true });
}
if (!customElements.get('ma-mini-player-card')) customElements.define('ma-mini-player-card', class extends MaMiniPlayerCard {});
if (!customElements.get('ma-mini-player-badge')) customElements.define('ma-mini-player-badge', class extends MaMiniPlayerBadge {});
if (!customElements.get(`${TAG}-editor`)) customElements.define(`${TAG}-editor`, MaMiniPlayerCardEditor);
if (!window.customCards.some((c) => c.type === TAG)) {
  window.customCards.push({
    type: TAG,
    name: 'MAestro Player',
    description: 'Glass player: library, multiroom, spectrum, DSP, lyrics. Requires Music Assistant.',
    preview: true,
  });
}
