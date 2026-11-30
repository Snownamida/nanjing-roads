import type { GateEra, GateStatus } from '../data/types';

export const GATE_STATUS: Record<GateStatus, { name: string; fill: string | null; stroke: string }> = {
  orig: { name: '现存明代原构', fill: '#ffd27a', stroke: '#ffd27a' },
  standing: { name: '现存（近代改建或新辟）', fill: '#dfe9ec', stroke: '#dfe9ec' },
  rebuilt: { name: '拆后复建', fill: null, stroke: '#dfe9ec' },
  gone: { name: '已拆，仅存地名', fill: null, stroke: '#7d949b' },
};

export const GATE_ERA: Record<GateEra, string> = { ming: '明初京城十三门', late: '清末民国增辟', prc: '1949 年后新辟' };

export const OUTER_GATE_COLOUR = '#4dd0e1';
export const CHECKPOINT_COLOUR = '#ffcf6b';
