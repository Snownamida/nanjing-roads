import type { Flat, Pt } from '../data/types';

/** Occupied space on the sheet, as discs on a coarse grid. Labels are approximated by a row of discs
 *  along their baseline, which follows rotated text far better than an axis-aligned box. */
export class Occupancy {
  private cells = new Map<string, [number, number, number][]>();
  private rects: [number, number, number, number][] = [];
  /** Extra clearance between separate labels, so neighbouring names never read as one ("明瓦张府园廊"). */
  gap = 2.2;
  constructor(private cell = 24) {}

  /** Block a whole rectangle (overlay boxes such as the legend). */
  addRect(x0: number, y0: number, x1: number, y1: number): void { this.rects.push([x0, y0, x1, y1]); }

  /** Whether a point lies under one of the blocked rectangles (an overlay box). */
  inRect(x: number, y: number): boolean { return this.rects.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1); }

  hits(x: number, y: number, r: number): boolean {
    for (const [x0, y0, x1, y1] of this.rects) if (x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1) return true;
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      for (const [ox, oy, or] of this.cells.get(`${i},${j}`) ?? []) if (Math.hypot(ox - x, oy - y) < or + r + this.gap) return true;
    }
    return false;
  }

  add(x: number, y: number, r: number): void {
    const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((y - r) / c); j <= Math.floor((y + r) / c); j++) {
      const k = `${i},${j}`;
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k)!.push([x, y, r]);
    }
  }

  fits(discs: [number, number, number][]): boolean { return discs.every(([x, y, r]) => !this.hits(x, y, r)); }
  claim(discs: [number, number, number][]): void { for (const [x, y, r] of discs) this.add(x, y, r); }
}

/** Discs covering a label of width w and height h centred at (cx, cy), rotated by angle a. */
export function labelDiscs(cx: number, cy: number, w: number, h: number, a: number, pad = 1): [number, number, number][] {
  const r = h / 2 + pad, n = Math.max(1, Math.ceil(w / r)), out: [number, number, number][] = [];
  const ux = Math.cos(a), uy = Math.sin(a);
  for (let i = 0; i <= n; i++) {
    const t = -w / 2 + (w * i) / n;
    out.push([cx + ux * t, cy + uy * t, r]);
  }
  return out;
}

/** Point and tangent at arc length d along a polyline given as screen points. */
export function pointAt(pts: Pt[], cum: number[], d: number): Pt {
  let i = 1;
  while (i < pts.length - 1 && cum[i] < d) i++;
  const seg = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (d - cum[i - 1]) / seg));
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
}

export function cumulative(pts: Pt[]): number[] {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return c;
}

export interface LineCandidate { x: number; y: number; angle: number }

/** Straight label positions along a road: the chord of length w centred at several arc positions, skipped where
 *  the road bends away from the chord by more than `maxBend` (the text would leave the line). */
export function lineCandidates(flats: Flat[], toScreen: (x: number, y: number) => Pt, w: number, maxBend: number): LineCandidate[] {
  const out: LineCandidate[] = [];
  const paths = flats.map(f => { const pts: Pt[] = []; for (let i = 0; i < f.length; i += 2) pts.push(toScreen(f[i], f[i + 1])); return pts; })
    .map(pts => ({ pts, cum: cumulative(pts) }))
    .sort((a, b) => b.cum[b.cum.length - 1] - a.cum[a.cum.length - 1]);
  for (const { pts, cum } of paths) {
    const L = cum[cum.length - 1];
    if (L < w * 1.05) continue;
    const steps = Math.min(9, Math.max(1, Math.floor(L / (w * 0.8))));
    const order = Array.from({ length: steps }, (_, i) => (i + 0.5) / steps).sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
    for (const f of order) {
      const mid = Math.max(w / 2, Math.min(L - w / 2, f * L));
      const a = pointAt(pts, cum, mid - w / 2), b = pointAt(pts, cum, mid + w / 2);
      let bend = 0;
      for (let i = 0; i < pts.length; i++) if (cum[i] > mid - w / 2 && cum[i] < mid + w / 2) {
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
        bend = Math.max(bend, Math.abs((pts[i][0] - a[0]) * dy - (pts[i][1] - a[1]) * dx) / len);
      }
      if (bend > maxBend) continue;
      let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (angle > Math.PI / 2) angle -= Math.PI; else if (angle < -Math.PI / 2) angle += Math.PI;   // keep text upright
      out.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, angle });
    }
  }
  return out;
}

/** Chinese-map street names: every character upright, laid out along the road (following its curve) with
 *  character spacing (字隔), reading left→right or top→bottom. Returns candidate runs of character centres. */
export function charRuns(flats: Flat[], toScreen: (x: number, y: number) => Pt, n: number, size: number, maxGap = 1.0): Pt[][] {
  const out: Pt[][] = [];
  const pieces = flats.map(f => { const pts: Pt[] = []; for (let i = 0; i < f.length; i += 2) pts.push(toScreen(f[i], f[i + 1])); return pts; })
    .map(pts => ({ pts, cum: cumulative(pts) }))
    .sort((a, b) => b.cum[b.cum.length - 1] - a.cum[a.cum.length - 1]);
  // preferred spacing first (name spread over ~35 % of the piece), then tighter fallbacks
  for (const tight of [false, true]) for (const { pts, cum } of pieces) {
    const L = cum[cum.length - 1];
    if (L < n * size * 1.1) continue;
    const spread = n > 1 ? Math.max(0.15, Math.min(maxGap, (L * 0.35 - n * size) / ((n - 1) * size))) : 0;
    const gap = tight ? 0.12 : spread;
    if (tight && spread <= 0.2) continue;   // same as the first pass
    const step = size * (1 + gap), span = n * size + (n - 1) * gap * size;
    const slots = Math.min(20, Math.max(1, Math.floor(L / (span * 1.05))));
    const order = Array.from({ length: slots }, (_, i) => (i + 0.5) / slots).sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
    for (const f of order) {
      const start = Math.max(0, Math.min(L - span, f * L - span / 2)) + size / 2;
      const run = Array.from({ length: n }, (_, i) => pointAt(pts, cum, start + i * step));
      if (!smooth(run, step)) continue;
      const dx = run[n - 1][0] - run[0][0], dy = run[n - 1][1] - run[0][1];
      if ((Math.abs(dx) >= Math.abs(dy) && dx < 0) || (Math.abs(dx) < Math.abs(dy) && dy < 0)) run.reverse();
      out.push(run);
    }
  }
  return out;
}

/** A run reads as one name only if it does not fold round a sharp bend: neighbours keep most of their spacing
 *  and the direction turns by at most ~60° from one character to the next. */
function smooth(run: Pt[], step: number): boolean {
  let prev: number | null = null;
  for (let i = 1; i < run.length; i++) {
    const dx = run[i][0] - run[i - 1][0], dy = run[i][1] - run[i - 1][1];
    if (Math.hypot(dx, dy) < step * 0.72) return false;
    const a = Math.atan2(dy, dx);
    if (prev !== null) { let d = Math.abs(a - prev); if (d > Math.PI) d = 2 * Math.PI - d; if (d > 1.05) return false; }
    prev = a;
  }
  return true;
}
