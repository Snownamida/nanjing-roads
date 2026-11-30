import { describe, expect, it } from 'vitest';
import { formatRoute, parseHash, type Route } from '../src/core/router';

describe('parseHash', () => {
  it.each<[string, Route]>([
    ['', { kind: 'none' }],
    ['#road=%E9%A2%90%E5%92%8C%E8%B7%AF', { kind: 'road', value: '颐和路' }],
    ['#gate=中华门', { kind: 'gate', value: '中华门' }],
    ['#hub=新庄立交', { kind: 'hub', value: '新庄立交' }],
    ['#station=新街口', { kind: 'station', value: '新街口' }],
    ['#tour=河西 35° 旋转网格', { kind: 'tour', value: '河西 35° 旋转网格' }],
    ['#cat=prov,city', { kind: 'cat', value: ['prov', 'city'] }],
    ['#era=e2002', { kind: 'era', value: 'e2002' }],
    ['#e2000', { kind: 'era', value: 'e2000' }],
    ['#history', { kind: 'era', value: null }],
    ['#era=bogus', { kind: 'none' }],
    ['#road=', { kind: 'none' }],
    ['#unknown=1', { kind: 'none' }],
    ['#%E0%A4%A', { kind: 'none' }],
  ])('%s', (hash, route) => expect(parseHash(hash)).toEqual(route));
});

describe('formatRoute', () => {
  it('round-trips through parseHash', () => {
    const routes: Route[] = [
      { kind: 'road', value: '颐和路' }, { kind: 'cat', value: ['prov', 'city'] }, { kind: 'era', value: 'e2002' },
      { kind: 'tour', value: '三级城市环线' }, { kind: 'station', value: '新街口' },
    ];
    for (const r of routes) expect(parseHash('#' + formatRoute(r))).toEqual(r);
  });
  it('clears the hash for empty routes', () => {
    expect(formatRoute({ kind: 'none' })).toBe('');
    expect(formatRoute({ kind: 'cat', value: [] })).toBe('');
  });
});
