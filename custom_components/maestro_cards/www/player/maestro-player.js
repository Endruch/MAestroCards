// MAestro Player: entry module, registers the card, its editor and the badge.
import { TAG } from './const.js?v=1.5.3-f310844e';
import { MaestroPlayerCard } from './card.js?v=1.5.3-f310844e';
import { MaMiniPlayerBadge } from './badge.js?v=1.5.3-f310844e';
import { MaMiniPlayerCardEditor } from './editor.js?v=1.5.3-f310844e';

window.customBadges = window.customBadges || [];
window.customCards = window.customCards || [];
if (!customElements.get(TAG)) customElements.define(TAG, MaestroPlayerCard);
if (!customElements.get('maestro-player-badge')) customElements.define('maestro-player-badge', MaMiniPlayerBadge);
if (!window.customBadges.some((b) => b.type === 'maestro-player-badge')) {
  window.customBadges.push({ type: 'maestro-player-badge', name: 'MAestro Player (badge)', description: 'Tiny pill player. Requires Music Assistant.', preview: true });
}
if (!customElements.get('ma-mini-player-card')) customElements.define('ma-mini-player-card', class extends MaestroPlayerCard {});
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
