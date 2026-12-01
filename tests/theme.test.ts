import { describe, expect, it } from 'vitest';
import { darkenForPaper } from '../src/render/theme';

const lightness = (hsl: string): number => Number(/(\d+)%\)$/.exec(hsl)![1]);

describe('darkenForPaper', () => {
  it('caps lightness so neon category colours stay readable on white', () => {
    expect(lightness(darkenForPaper('#ffe14d'))).toBeLessThanOrEqual(42);
    expect(lightness(darkenForPaper('#9ec5ff'))).toBeLessThanOrEqual(42);
  });
  it('keeps the hue', () => {
    expect(darkenForPaper('#ff0000')).toMatch(/^hsl\(0, /);
    expect(darkenForPaper('#0000ff')).toMatch(/^hsl\(240, /);
  });
  it('leaves already-dark colours alone and passes non-hex through', () => {
    expect(darkenForPaper('#1a3a8a')).toBe('hsl(223, 68%, 32%)');
    expect(darkenForPaper('rgba(0,0,0,.5)')).toBe('rgba(0,0,0,.5)');
  });
});
