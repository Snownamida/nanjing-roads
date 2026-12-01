import { HUB_STYLE } from '../config/style';
import { data, state } from '../core/state';
import { onScreen, toScreen, view } from '../core/view';
import { ctx, font, fs, haloText } from './canvas';
import { theme as TH } from './theme';
import type { Placer } from './labels';

/** Interchanges (circle), Yangtze bridges (square), river tunnels (triangle). */
export function drawHubs(place: Placer): void {
  for (const h of data().hubs ?? []) {
    const [x, y] = toScreen(h.p); if (!onScreen([x, y])) continue;
    const col = HUB_STYLE[h.kind].colour;
    ctx.beginPath();
    if (h.kind === 'hub') ctx.arc(x, y, 5, 0, 7);
    else if (h.kind === 'bridge') ctx.rect(x - 4.5, y - 4.5, 9, 9);
    else { ctx.moveTo(x, y - 5.5); ctx.lineTo(x + 5.5, y + 4.5); ctx.lineTo(x - 5.5, y + 4.5); ctx.closePath(); }
    ctx.fillStyle = TH.markerFill; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
    if (state.layerOn.labels && view.s > 0.02) {
      ctx.font = `600 11px ${font.body}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(h.n).width;
      if (place(x + 8 + w / 2, y, w, 14)) haloText(h.n, x + 8, y, col);
      ctx.textAlign = 'center';
    }
  }
}

export function peakLabels(place: Placer): void {
  ctx.font = `600 ${fs(11)}px ${font.body}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const pk of data().terrain?.peaks ?? []) {
    const [x, y] = toScreen(pk.p), t = '▲ ' + pk.n;
    if (place(x, y, ctx.measureText(t).width, 14)) haloText(t, x, y, TH.hill.peakLabel);
  }
}
