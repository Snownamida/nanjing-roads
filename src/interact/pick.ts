import { dirty, state } from '../core/state';
import { hitBackground, hitGate, hitHub, hitRing, hitRoad, hitStation } from './hit';
import { hideTip, showBackground, showGate, showHub, showRing, showRoad, showStation } from './tooltip';

/** Resolve what is under the pointer, most specific first, and show its card. */
export function pick(x: number, y: number): void {
  state.hoverRoad = null; state.hoverGate = null;
  const g = hitGate(x, y);
  if (g) { state.hoverGate = g; showGate(g, x, y); return; }
  const hb = hitHub(x, y);
  if (hb) { showHub(hb, x, y); return; }
  const st = hitStation(x, y);
  if (st) { showStation(st, x, y); return; }
  const road = hitRoad(x, y);
  if (road) { state.hoverRoad = road; showRoad(road, x, y); return; }
  const rg = hitRing(x, y);
  if (rg) { showRing(rg, x, y); return; }
  const bg = hitBackground(x, y);
  if (bg) { showBackground(bg, x, y); return; }
  hideTip();
}

export function clearPick(): void {
  state.hoverRoad = null; state.hoverGate = null; hideTip(); dirty();
}
