/** Flat coordinate list in world metres: [x0, y0, x1, y1, …]. y grows southwards. */
export type Flat = number[];
export type Pt = [number, number];
/** [lat, lon] as stored in gates.json */
export type LatLon = [number, number];

export interface RoadEntry { n: string; paths: Flat[]; note?: string }
export interface District { name: string; rings: Flat[]; label: Pt }
export interface MetroLine { ref: string; name: string; colour: string; kind: 'subway' | 'light_rail'; paths: Flat[] }
export interface Station { n: string; p: Pt; l?: string[] }
export interface Ring { id: 'inner' | 'middle' | 'outer'; name: string; c: string; note: string; paths: Flat[]; jiangbei?: Flat[] }
export interface Hub { n: string; kind: 'hub' | 'bridge' | 'tunnel'; p: Pt; note: string }
export interface Named { n: string; pts: Flat }
export interface Peak { n: string; p: Pt }
export interface Tunnel { n: string; paths: Flat[] }

export interface MapData {
  origin: [number, number];
  k: [number, number];
  districts: District[];
  wall: Flat[];
  metro: MetroLine[];
  stations: Station[];
  base: { major: Flat[]; mid: Flat[]; minor: Flat[] };
  cats: Record<string, RoadEntry[]>;
  rings?: Ring[];
  hubs?: Hub[];
  water?: { polys: Named[]; lines: Named[] };
  waterNotes?: Record<string, string>;
  terrain?: { hills: Named[]; peaks: Peak[]; runway: Flat[]; runwayNote?: string; hillNotes?: Record<string, string> };
  tunnels?: Tunnel[];
}

export type GateEra = 'ming' | 'late' | 'prc';
export type GateStatus = 'orig' | 'standing' | 'rebuilt' | 'gone';
export interface Gate {
  now: string; ming?: string; era: GateEra; opened: string; names: string[];
  status: GateStatus; statusNote: string; pos: LatLon | null; approx?: boolean;
}
export interface OuterGate { now: string; kind: 'outer' | 'checkpoint'; note: string; pos: LatLon | null }
export type AnyGate = Gate | OuterGate;
export interface GateData {
  gates: Gate[];
  outerGates?: OuterGate[];
  outerLoop?: string[];
  outerLoopNote?: string;
}

export interface HistUnit {
  n: string; kind: '区' | '县'; paths: (number | Flat)[]; fill: (number | Flat)[];
  label: Pt; approx: boolean; changed: boolean;
  path?: Path2D; fillPath?: Path2D;
}
export interface Era { id: string; span: string; title: string; note: string; units: HistUnit[] }
export interface HistData { shapes: Flat[]; eras: Era[] }

/** A categorised road prepared for drawing and hit-testing. */
export interface Road {
  cat: string; n: string; note?: string; flats: Flat[]; path: Path2D;
  bb: [number, number, number, number]; longest: Flat; len: number;
}

export const isOuterGate = (g: AnyGate): g is OuterGate => 'kind' in g;
