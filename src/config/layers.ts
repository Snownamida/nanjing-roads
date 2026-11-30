export type LayerId =
  | 'roads' | 'water' | 'terrain' | 'tunnels' | 'rings' | 'hubs' | 'metro' | 'wall'
  | 'gates' | 'outer' | 'dist' | 'fill' | 'labels' | 'stations';

export interface LayerDef { id: LayerId; name: string; on: boolean }

export const LAYERS: LayerDef[] = [
  { id: 'roads', name: '路网', on: true },
  { id: 'water', name: '水系', on: true },
  { id: 'terrain', name: '山体与跑道', on: true },
  { id: 'tunnels', name: '穿城隧道', on: false },
  { id: 'rings', name: '城市环线', on: false },
  { id: 'hubs', name: '立交与过江通道', on: false },
  { id: 'metro', name: '地铁', on: true },
  { id: 'wall', name: '明城墙', on: true },
  { id: 'gates', name: '城门', on: true },
  { id: 'outer', name: '外郭十八门', on: false },
  { id: 'dist', name: '区划', on: true },
  { id: 'fill', name: '区划填色', on: true },
  { id: 'labels', name: '路名标注', on: true },
  { id: 'stations', name: '站名', on: false },
];
