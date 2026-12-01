import { distColor } from '../config/style';
import { state } from '../core/state';
import { toScreen } from '../core/view';
import { ctx, font, fs, haloText } from './canvas';
import { theme as TH } from './theme';
import type { Placer } from './labels';

/** Districts of the selected era (world transform already applied). Counties are dashed. */
export function drawHist(px: (v: number) => number): void {
  const era = state.hist?.eras[state.eraIdx]; if (!era) return;
  if (state.layerOn.fill) for (const u of era.units) { ctx.fillStyle = distColor(u.n, TH.district.fillAlpha); if (u.fillPath) ctx.fill(u.fillPath); }
  ctx.strokeStyle = TH.district.histStroke; ctx.lineWidth = px(1.2);
  for (const u of era.units) {
    ctx.setLineDash(u.kind === '县' ? [px(7), px(5)] : []);
    if (u.path) ctx.stroke(u.path);
  }
  ctx.setLineDash([]);
}

export function histLabels(place: Placer): void {
  const era = state.hist?.eras[state.eraIdx]; if (!era) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 ${fs(12)}px ${font.body}`;
  for (const u of era.units) {
    const [x, y] = toScreen(u.label), t = u.n + (u.approx ? '≈' : '');
    if (place(x, y, ctx.measureText(t).width, 16)) haloText(t, x, y, TH.district.histLabel);
  }
}
