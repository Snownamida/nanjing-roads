import { CHECKPOINT_COLOUR, GATE_STATUS, OUTER_GATE_COLOUR } from '../config/gates';
import { state } from '../core/state';
import { ll2w, onScreen, toScreen, view } from '../core/view';
import type { AnyGate, GateEra, OuterGate, Pt } from '../data/types';
import { ctx, font, haloText } from './canvas';
import type { Placer } from './labels';

export const gateXY = (g: AnyGate): Pt => (g.pos ? toScreen(ll2w(g.pos[1], g.pos[0])) : [NaN, NaN]);

/** Screen points of the 外十八门 in loop order (schematic line, not the real wall). */
export function outerLoopXY(): Pt[] {
  const gd = state.gates;
  if (!gd?.outerLoop || !gd.outerGates) return [];
  const by = new Map<string, OuterGate>(gd.outerGates.map(g => [g.now, g]));
  return gd.outerLoop.map(n => by.get(n)).filter((g): g is OuterGate => !!g?.pos).map(gateXY);
}

function gateShape(era: GateEra, x: number, y: number, r: number): void {
  ctx.beginPath();
  if (era === 'ming') { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.25, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.25, y); ctx.closePath(); }
  else if (era === 'late') ctx.rect(x - r, y - r, r * 2, r * 2);
  else ctx.arc(x, y, r, 0, 7);
}

/** 京城 gates: shape = era, fill = status. */
export function drawGates(): void {
  const r = view.s > 0.06 ? 5 : 3.5;
  for (const g of state.gates?.gates ?? []) {
    if (!g.pos) continue;
    const p = gateXY(g); if (!onScreen(p)) continue;
    const st = GATE_STATUS[g.status];
    gateShape(g.era, p[0], p[1], g === state.hoverGate ? r + 2 : r);
    ctx.fillStyle = st.fill ?? '#000'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = st.stroke;
    if (g.status === 'gone') ctx.setLineDash([2, 2]);
    ctx.stroke(); ctx.setLineDash([]);
  }
}

/** Gate labels claim space before road labels so they are never crowded out. */
export function gateLabels(place: Placer): void {
  if (!state.layerOn.labels || view.s <= 0.05) return;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (const g of state.gates?.gates ?? []) {
    if (!g.pos) continue;
    const [x, y] = gateXY(g), sub = g.ming && g.ming !== g.now ? '明·' + g.ming : '';
    ctx.font = `700 12px ${font.body}`; const w1 = ctx.measureText(g.now).width;
    ctx.font = `400 10px ${font.body}`; const w2 = sub ? ctx.measureText(sub).width : 0;
    const w = Math.max(w1, w2), h = sub ? 26 : 14, lx = x + 9;
    if (!place(lx + w / 2, y, w, h)) continue;
    const col = g.status === 'gone' ? '#9fb3b9' : g.status === 'orig' ? '#ffd27a' : '#e8f1f3';
    ctx.font = `700 12px ${font.body}`;
    haloText(g.now, lx, sub ? y - 6 : y, col);
    if (sub) { ctx.font = `400 10px ${font.body}`; haloText(sub, lx, y + 7, '#8fa9b0'); }
  }
  ctx.textAlign = 'center';
}

/** 外郭十八门 + 卡子门 and the dashed schematic loop. */
export function drawOuterGates(): void {
  const loop = outerLoopXY();
  if (loop.length > 2) {
    ctx.beginPath(); loop.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.setLineDash([6, 5]); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(77, 208, 225, 0.55)'; ctx.stroke(); ctx.setLineDash([]);
  }
  const r = view.s > 0.05 ? 4.5 : 3;
  for (const g of state.gates?.outerGates ?? []) {
    if (!g.pos) continue;
    const [x, y] = gateXY(g); if (!onScreen([x, y])) continue;
    const isCp = g.kind === 'checkpoint', R = g === state.hoverGate ? r + 2 : r;
    ctx.beginPath();
    if (isCp) { ctx.moveTo(x - R, y - R); ctx.lineTo(x + R, y + R); ctx.moveTo(x + R, y - R); ctx.lineTo(x - R, y + R); }
    else { ctx.moveTo(x, y - R * 1.2); ctx.lineTo(x + R * 1.1, y + R * 0.9); ctx.lineTo(x - R * 1.1, y + R * 0.9); ctx.closePath(); ctx.fillStyle = 'rgba(10, 18, 22, 0.9)'; ctx.fill(); }
    ctx.lineWidth = 1.6; ctx.strokeStyle = isCp ? CHECKPOINT_COLOUR : OUTER_GATE_COLOUR; ctx.stroke();
    if (state.layerOn.labels && view.s > 0.035) {
      ctx.font = `600 10.5px ${font.body}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      haloText(g.now, x + 7, y, isCp ? CHECKPOINT_COLOUR : '#80deea');
      ctx.textAlign = 'center';
    }
  }
}
