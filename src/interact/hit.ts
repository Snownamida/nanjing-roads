import { flatDist, nearFlat, segDist } from '../core/geometry';
import { catLit, data, paths, state } from '../core/state';
import { toScreen, toWorld, view } from '../core/view';
import type { AnyGate, Hub, MetroLine, Ring, Road, Station } from '../data/types';
import { ctx } from '../render/canvas';
import { gateXY, outerLoopXY } from '../render/gates';

/** Nearest categorised road within 8 px. */
export function hitRoad(sx: number, sy: number): Road | null {
  if (!state.layerOn.roads) return null;
  const [wx, wy] = toWorld(sx, sy), tol = 8 / view.s;
  let best: Road | null = null, bd = tol;
  for (const r of paths().roads) {
    if (!catLit(r.cat)) continue;
    const b = r.bb;
    if (wx < b[0] - tol || wx > b[2] + tol || wy < b[1] - tol || wy > b[3] + tol) continue;
    for (const f of r.flats) { const d = flatDist(f, wx, wy); if (d < bd) { bd = d; best = r; } }
  }
  return best;
}

export function hitGate(sx: number, sy: number): AnyGate | null {
  let best: AnyGate | null = null, bd = 11;
  const consider = (g: AnyGate): void => { if (!g.pos) return; const [x, y] = gateXY(g), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = g; } };
  if (state.layerOn.gates) state.gates?.gates.forEach(consider);
  if (state.layerOn.outer) state.gates?.outerGates?.forEach(consider);
  return best;
}

export function hitHub(sx: number, sy: number): Hub | null {
  if (!state.layerOn.hubs) return null;
  let best: Hub | null = null, bd = 12;
  for (const h of data().hubs ?? []) { const [x, y] = toScreen(h.p), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = h; } }
  return best;
}

export function hitRing(sx: number, sy: number): Ring | null {
  if (!state.layerOn.rings) return null;
  const [wx, wy] = toWorld(sx, sy);
  let best: Ring | null = null, bd = 7 / view.s;
  for (const rg of data().rings ?? []) for (const f of rg.paths) { const d = flatDist(f, wx, wy); if (d < bd) { bd = d; best = rg; } }
  return best;
}

/** Station dots are drawn from zoom 0.09 on; hovering follows the same threshold. */
export function hitStation(sx: number, sy: number): Station | null {
  if (!state.layerOn.metro || view.s <= 0.09) return null;
  let best: Station | null = null, bd = 9;
  for (const st of data().stations) { const [x, y] = toScreen(st.p), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = st; } }
  return best;
}

let stationLineCache: Map<string, MetroLine[]> | null = null;
/** Lines serving a station: from OSM route stop members; proximity (250 m) only as a fallback. */
export function stationLines(st: Station): MetroLine[] {
  if (!stationLineCache) {
    stationLineCache = new Map();
    const d = data(), byRef = new Map(d.metro.map(m => [m.ref, m]));
    for (const s of d.stations) {
      if (s.l?.length) { stationLineCache.set(s.n, s.l.map(r => byRef.get(r)).filter((m): m is MetroLine => !!m)); continue; }
      stationLineCache.set(s.n, d.metro.filter(m => m.paths.some(f => {
        for (let i = 0; i < f.length; i += 2) if (Math.abs(f[i] - s.p[0]) < 250 && Math.abs(f[i + 1] - s.p[1]) < 250 && Math.hypot(f[i] - s.p[0], f[i + 1] - s.p[1]) < 250) return true;
        return false;
      })));
    }
  }
  return stationLineCache.get(st.n) ?? [];
}

function inWorldPath(path: Path2D, wx: number, wy: number): boolean {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const r = ctx.isPointInPath(path, wx, wy);
  ctx.restore();
  return r;
}

export interface Background { kind: string; n: string; note: string; c: string }
/** Background features: outer-wall loop, runway, peaks, water, hills — only when nothing more specific is under the pointer. */
export function hitBackground(sx: number, sy: number): Background | null {
  const L = state.layerOn, d = data(), P = paths(), [wx, wy] = toWorld(sx, sy), tol = 6 / view.s;
  const outerNote = state.gates?.outerLoopNote;
  if (L.outer && outerNote) {
    const pts = outerLoopXY();
    for (let i = 1; i < pts.length; i++) if (segDist(sx, sy, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < 6) return { kind: '明外郭', n: '外郭十八门（示意连线）', note: outerNote, c: '#4dd0e1' };
  }
  const T = d.terrain;
  if (L.terrain && T) {
    for (const r of T.runway) if (nearFlat(r, wx, wy, tol + 30)) return { kind: '跑道', n: '大校场机场主跑道', note: T.runwayNote ?? '', c: '#ffc450' };
    for (const pk of T.peaks) { const [x, y] = toScreen(pk.p); if (Math.hypot(x - sx, y - sy) < 10) return { kind: '山', n: pk.n, note: T.hillNotes?.[pk.n] ?? '', c: '#48a870' }; }
  }
  if (L.water) {   // before hills: the 钟山风景名胜区 outline also encloses 玄武湖
    const notes = d.waterNotes ?? {};
    for (const w of P.waterLines) if (nearFlat(w.p, wx, wy, tol)) return { kind: '水系', n: w.n, note: notes[w.n] ?? '', c: '#38a8e0' };
    for (const w of P.waterPolys) if (inWorldPath(w.path, wx, wy)) return { kind: '水系', n: w.n, note: notes[w.n] ?? '', c: '#38a8e0' };
  }
  if (L.terrain && T) for (const h of P.hills) if (inWorldPath(h.path, wx, wy)) return { kind: '山', n: h.n, note: T.hillNotes?.[h.n] ?? '', c: '#48a870' };
  return null;
}
