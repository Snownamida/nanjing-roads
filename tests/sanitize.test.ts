import { describe, expect, it } from 'vitest';
import { FALLBACK_COLOUR, sanitize } from '../src/data/sanitize';

describe('sanitize', () => {
  it('turns HTML-special characters into full-width forms', () => {
    expect(sanitize('<img src=x onerror="alert(1)">')).toBe('＜img src=x onerror=＂alert(1)＂＞');
    expect(sanitize("a & b ' `")).toBe('a ＆ b ＇ ｀');
  });
  it('leaves ordinary Chinese text untouched', () => {
    expect(sanitize('汉中路（1930 年定名）“石城虎踞”')).toBe('汉中路（1930 年定名）“石城虎踞”');
  });
  it('only lets hex colours through colour keys', () => {
    expect(sanitize({ colour: '#c7003f', c: '#abc', color: 'red;background:url(x)' })).toEqual({ colour: '#c7003f', c: '#abc', color: FALLBACK_COLOUR });
  });
  it('walks nested arrays and objects and keeps numbers', () => {
    const d = sanitize({ cats: { prov: [{ n: '<b>', paths: [[1, 2, 3, 4]] }] } });
    expect(d.cats.prov[0].n).toBe('＜b＞');
    expect(d.cats.prov[0].paths).toEqual([[1, 2, 3, 4]]);
  });
});
