import type { MetroLine } from '../data/types';

/** '1 号线' / 'S8 号线' / '河西有轨电车'; short form for legend chips: '1' / 'S8' / '河西电车'. */
export function lineLabel(m: Pick<MetroLine, 'ref' | 'name' | 'kind'>, short = false): string {
  if (m.kind === 'light_rail') {
    const n = m.name.split(/\s/)[0];
    return short ? n.replace('有轨电车', '电车') : n;
  }
  return short ? m.ref : `${m.ref} 号线`;
}

/** Numbered lines first, then S-lines, then trams. */
export function lineOrder(m: Pick<MetroLine, 'ref' | 'kind'>): number {
  if (m.kind === 'light_rail') return 3000;
  if (/^[0-9]+$/.test(m.ref)) return Number(m.ref);
  return 1000 + (parseInt(m.ref.slice(1), 10) || 0);
}

export const byLineOrder = <T extends Pick<MetroLine, 'ref' | 'kind'>>(a: T, b: T): number => lineOrder(a) - lineOrder(b);
