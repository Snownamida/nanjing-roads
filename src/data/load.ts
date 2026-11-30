import { sanitize } from './sanitize';
import type { GateData, HistData, MapData } from './types';

/** Bump when public/data/*.json changes, so browsers and GitHub Pages' 10-minute cache don't pair new code with old data. */
export const DATA_V = 18;

async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(`${url}?v=${DATA_V}`);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  return sanitize((await r.json()) as T);
}

/** All three files are requested at once; history is awaited lazily by the era panel. */
export function loadAll(): { map: Promise<MapData>; gates: Promise<GateData>; hist: Promise<HistData> } {
  const map = getJSON<MapData>('data/nanjing.json').then(d => {
    for (const rg of d.rings ?? []) if (rg.jiangbei) rg.paths = rg.jiangbei.concat(rg.paths);   // 绕城公路: 江北 pieces + 江南 section
    return d;
  });
  return { map, gates: getJSON<GateData>('data/gates.json'), hist: getJSON<HistData>('data/history.json') };
}
