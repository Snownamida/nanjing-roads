import { bbox, flatLength, mergePaths, toPath } from '../core/geometry';
import type { Flat, MapData, Road } from './types';

export interface Prepared {
  base: { major: Path2D; mid: Path2D; minor: Path2D };
  wall: Path2D;
  dist: { name: string; label: [number, number]; path: Path2D }[];
  metro: { ref: string; colour: string; kind: string; path: Path2D }[];
  waterPolys: { n: string; path: Path2D; p: Flat }[];
  waterLines: { n: string; path: Path2D; p: Flat }[];
  hills: { n: string; path: Path2D }[];
  runway: Path2D[];
  tunnels: { n: string; path: Path2D; p: Flat }[];
  rings: { id: string; c: string; path: Path2D }[];
  /** Longest first, so long roads win label placement. */
  roads: Road[];
}

/** Turn the flat coordinate lists into Path2D objects once, so every frame only strokes. */
export function prepare(d: MapData): Prepared {
  const roads: Road[] = [];
  for (const [cat, list] of Object.entries(d.cats)) for (const r of list) {
    let longest = r.paths[0], ll = -1, len = 0;
    for (const f of r.paths) { const l = flatLength(f); len += l; if (l > ll) { ll = l; longest = f; } }
    roads.push({ cat, n: r.n, note: r.note, flats: r.paths, path: mergePaths(r.paths), bb: bbox(r.paths), longest, len });
  }
  roads.sort((a, b) => b.len - a.len);
  return {
    base: { major: mergePaths(d.base.major), mid: mergePaths(d.base.mid), minor: mergePaths(d.base.minor) },
    wall: mergePaths(d.wall),
    dist: d.districts.map(x => ({ name: x.name, label: x.label, path: mergePaths(x.rings, true) })),
    metro: d.metro.filter(m => m.paths.length).map(m => ({ ref: m.ref, colour: m.colour, kind: m.kind, path: mergePaths(m.paths) })),
    waterPolys: (d.water?.polys ?? []).map(w => ({ n: w.n, path: toPath(w.pts, true), p: w.pts })),
    waterLines: (d.water?.lines ?? []).map(w => ({ n: w.n, path: toPath(w.pts), p: w.pts })),
    hills: (d.terrain?.hills ?? []).map(h => ({ n: h.n, path: toPath(h.pts, true) })),
    runway: (d.terrain?.runway ?? []).map(r => toPath(r)),
    tunnels: (d.tunnels ?? []).map(t => ({ n: t.n, path: mergePaths(t.paths), p: t.paths[0] })),
    rings: (d.rings ?? []).map(rg => ({ id: rg.id, c: rg.c, path: mergePaths(rg.paths) })),
    roads,
  };
}
