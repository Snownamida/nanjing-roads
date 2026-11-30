import { LAYERS, type LayerId } from '../config/layers';
import type { AnyGate, GateData, HistData, MapData, Road } from '../data/types';
import type { Prepared } from '../data/prepare';

/** Single shared, mutable app state. Modules read and write it directly; redraws go through `dirty()`. */
export const state = {
  data: null as MapData | null,
  paths: null as Prepared | null,
  gates: null as GateData | null,
  hist: null as HistData | null,
  eraIdx: 3,
  layerOn: Object.fromEntries(LAYERS.map(l => [l.id, l.on])) as Record<LayerId, boolean>,
  /** Highlighted categories; empty = all lit. */
  selected: new Set<string>(),
  hoverRoad: null as Road | null,
  flashRoad: null as Road | null,
  hoverGate: null as AnyGate | null,
  /** Last pointer position in CSS pixels, for the coordinate readout. */
  mouse: null as [number, number] | null,
};

export const catLit = (cid: string): boolean => state.selected.size === 0 || state.selected.has(cid);

/** Data accessors for code that only runs after loading. */
export function data(): MapData {
  if (!state.data) throw new Error('map data not loaded');
  return state.data;
}
export function paths(): Prepared {
  if (!state.paths) throw new Error('paths not prepared');
  return state.paths;
}

let drawFn: () => void = () => {};
let pending = false;
export function setDrawer(fn: () => void): void { drawFn = fn; }
/** Schedule one redraw on the next animation frame. */
export function dirty(): void {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; drawFn(); });
}
