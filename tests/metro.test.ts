import { describe, expect, it } from 'vitest';
import { byLineOrder, lineLabel } from '../src/core/metro';
import type { MetroLine } from '../src/data/types';

const L = (ref: string, kind: MetroLine['kind'] = 'subway', name = ref + '号线'): MetroLine => ({ ref, kind, name, colour: '#000000', paths: [] });

describe('metro lines', () => {
  it('labels subway lines and trams', () => {
    expect(lineLabel(L('2'))).toBe('2 号线');
    expect(lineLabel(L('S8'), true)).toBe('S8');
    const tram = L('HEXI', 'light_rail', '河西有轨电车 奥体中心→鱼嘴');
    expect(lineLabel(tram)).toBe('河西有轨电车');
    expect(lineLabel(tram, true)).toBe('河西电车');
  });
  it('orders numbered lines, then S-lines, then trams', () => {
    const order = [L('10'), L('S1'), L('2'), L('QILIN', 'light_rail', '麒麟有轨电车'), L('S9'), L('1')].sort(byLineOrder).map(m => m.ref);
    expect(order).toEqual(['1', '2', '10', 'S1', 'S9', 'QILIN']);
  });
});
