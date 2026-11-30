import type { LayerId } from './layers';

/** Guided views: highlight some categories, switch layers on and frame a lon/lat box [w, s, e, n]. */
export interface Tour { name: string; cats: string[]; box?: [number, number, number, number]; on?: LayerId[] }

export const TOURS: Tour[] = [
  { name: '民国双轴与颐和路', cats: ['prov', 'city', 'memo', 'yihe'], box: [118.74, 32.035, 118.815, 32.095] },
  { name: '河西 35° 旋转网格', cats: ['river', 'mtn', 'river2'], box: [118.67, 31.96, 118.76, 32.07], on: ['water'] },
  { name: '老城南与大校场', cats: ['anc', 'south', 'craft', 'office', 'camp'], box: [118.755, 31.985, 118.83, 32.042], on: ['water', 'terrain'] },
  { name: '城门 · 外郭 · 穿城隧道', cats: ['gate', 'ming', 'panju'], box: [118.70, 31.97, 118.92, 32.15], on: ['wall', 'gates', 'outer', 'tunnels'] },
  { name: '三级城市环线', cats: ['panju'], box: [118.58, 31.83, 119.02, 32.25], on: ['rings', 'water', 'wall', 'hubs'] },
  { name: '重置全图', cats: [] },
];
