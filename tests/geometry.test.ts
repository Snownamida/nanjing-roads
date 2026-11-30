import { describe, expect, it } from 'vitest';
import { bbox, flatDist, flatLength, nearFlat, segDist } from '../src/core/geometry';

describe('geometry', () => {
  it('measures distance to a segment, clamped to its ends', () => {
    expect(segDist(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(segDist(-4, 3, 0, 0, 10, 0)).toBe(5);
    expect(segDist(1, 1, 2, 2, 2, 2)).toBeCloseTo(Math.SQRT2);
  });
  it('works on flat polylines', () => {
    const f = [0, 0, 10, 0, 10, 10];
    expect(flatLength(f)).toBe(20);
    expect(flatDist(f, 12, 5)).toBe(2);
    expect(nearFlat(f, 12, 5, 3)).toBe(true);
    expect(nearFlat(f, 12, 5, 1)).toBe(false);
    expect(bbox([f, [-5, 3, 1, 20]])).toEqual([-5, 0, 10, 20]);
  });
});
