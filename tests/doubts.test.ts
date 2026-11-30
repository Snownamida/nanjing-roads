import { describe, expect, it } from 'vitest';
import { isDoubtful } from '../src/core/doubt';

describe('isDoubtful', () => {
  it('flags notes with hedge words', () => {
    for (const t of ['命名年份未核实', '1958 年拆除（另说 1954 年）', '相传为蓝玉府址', '属推测']) expect(isDoubtful(t)).toBe(true);
  });
  it('ignores plain notes and empty values', () => {
    expect(isDoubtful('1930 年称国府路')).toBe(false);
    expect(isDoubtful(undefined)).toBe(false);
  });
});
