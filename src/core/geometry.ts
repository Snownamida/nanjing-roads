import type { Flat } from '../data/types';

/** Distance from point p to segment a–b. */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Smallest distance from a point to a flat polyline. */
export function flatDist(f: Flat, x: number, y: number): number {
  let best = Infinity;
  for (let i = 2; i < f.length; i += 2) best = Math.min(best, segDist(x, y, f[i - 2], f[i - 1], f[i], f[i + 1]));
  return best;
}

export const nearFlat = (f: Flat, x: number, y: number, tol: number): boolean => flatDist(f, x, y) < tol;

export function flatLength(f: Flat): number {
  let len = 0;
  for (let i = 2; i < f.length; i += 2) len += Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]);
  return len;
}

/** Bounding box [minX, minY, maxX, maxY] of several polylines. */
export function bbox(flats: Flat[]): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of flats) for (let i = 0; i < f.length; i += 2) {
    b[0] = Math.min(b[0], f[i]); b[1] = Math.min(b[1], f[i + 1]);
    b[2] = Math.max(b[2], f[i]); b[3] = Math.max(b[3], f[i + 1]);
  }
  return b;
}

export function toPath(flat: Flat, close = false): Path2D {
  const p = new Path2D();
  p.moveTo(flat[0], flat[1]);
  for (let i = 2; i < flat.length; i += 2) p.lineTo(flat[i], flat[i + 1]);
  if (close) p.closePath();
  return p;
}

export function mergePaths(flats: Flat[], close = false): Path2D {
  const p = new Path2D();
  for (const f of flats) p.addPath(toPath(f, close));
  return p;
}
