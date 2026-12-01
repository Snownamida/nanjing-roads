import { CAT, type Category } from '../config/categories';
import { distColor } from '../config/style';
import { data, paths, state } from '../core/state';
import { ll2w } from '../core/view';
import type { Flat, GateEra, Pt, Road } from '../data/types';
import { darkenForPaper, theme } from '../render/theme';
import { charRuns, cumulative, labelDiscs, Occupancy, pointAt } from './labels';

/** Font sizes in pt, line widths in CSS px (1 px = 0.2646 mm). */
export interface PrintStyle {
  arterialPt: number; roadPt: number; lanePt: number; gatePt: number; landmarkPt: number; waterPt: number; districtPt: number; groupPt: number;
  line: number; sans: string; serif: string;
}
/** Hand-placed text: water names, district names, group captions. Angle in degrees (0 = horizontal), characters upright. */
export interface ManualLabel { text: string; lon: number; lat: number; kind: 'water' | 'district' | 'group' | 'note' | 'hill'; angle?: number; gap?: number; scale?: number }
export interface Landmark { name: string; lon: number; lat: number }
/** Where and how big one map is drawn: canvas context, size in CSS px, world→screen transform. */
export interface Target { g: CanvasRenderingContext2D; W: number; H: number; DPR: number; s: number; x: number; y: number }

const PT = 96 / 72;   // CSS px per pt
let g: CanvasRenderingContext2D;
let T: Target;
const sc = (p: Pt): Pt => [p[0] * T.s + T.x, p[1] * T.s + T.y];
const inFrame = ([x, y]: Pt, pad = 0): boolean => x > -pad && y > -pad && x < T.W + pad && y < T.H + pad;

/** Colours: lines use the hand-picked paper colour on white; text a touch darker still so small type keeps contrast. */
const dark = (): boolean => theme.name === 'dark';
/** Print-dark colours that differ from the screen palette, to pull apart neighbours that read alike on paper. */
const DARK_PRINT: Record<string, string> = {
  anc: '#8c9eff', yihe: '#a78bfa', fu: '#80cbc4', drill: '#b39ddb', gzj: '#4fc3f7', panju: '#e2e8f0', river: '#5c9bff', gate: '#26c6da',
  scenic: '#b7c98a', bridge: '#ffb3d0', city2: '#e8d27a', office: '#ff5c8a', camp: '#9db8a0', craft: '#ff9233', lane: '#f7b888',
};
export const lineColour = (c: Category): string => (dark() ? DARK_PRINT[c.id] ?? c.c : c.lc);
export const textColour = (c: Category): string => (dark() ? DARK_PRINT[c.id] ?? c.c : darkenForPaper(c.lc, 0.26, 0.5));

/** An inset as the main map sees it: the ground it covers [w, s, e, n], its caption, and the streets it names. */
export interface InsetRef { box: [number, number, number, number]; label: string; named: Set<string> }

export interface MapResult { placed: Set<string>; unplaced: Road[] }

/** Road network overlays: the ring roads, tunnels, interchanges and Yangtze crossings, in paper and dark colours. */
export const net = (): { inner: string; ring: string; tunnel: string; bridge: string; river: string; hub: string } => dark()
  ? { inner: 'rgba(205, 190, 165, 0.26)', ring: '#b8c6cc', tunnel: '#9fb0b8', bridge: '#dfe7ea', river: '#dfe7ea', hub: '#b8c6cc' }
  : { inner: 'rgba(150, 132, 108, 0.34)', ring: '#4e5d64', tunnel: '#5f6f76', bridge: '#263238', river: '#263238', hub: '#4e5d64' };
const RING_NAME: Record<string, string> = { inner: '快速内环', middle: '绕城公路', outer: '绕城高速' };

/** Draw one map (main sheet or inset) and place its labels. */
export function renderMap(target: Target, st: PrintStyle, occ: Occupancy, opts: { manual: ManualLabel[]; landmarks: Landmark[]; insets?: InsetRef[]; priority?: Set<string>; outlinesFirst?: boolean }): MapResult {
  T = target; g = target.g; currentInsets = opts.insets ?? []; namedCrossings.clear();
  const P = paths(), TH = theme, s = T.s;
  const world = (): void => g.setTransform(T.DPR * s, 0, 0, T.DPR * s, T.DPR * T.x, T.DPR * T.y);
  const screen = (): void => g.setTransform(T.DPR, 0, 0, T.DPR, 0, 0);
  const px = (v: number): number => v / s;
  screen();
  g.fillStyle = TH.bg; g.fillRect(0, 0, T.W, T.H);
  g.lineJoin = 'round'; g.lineCap = 'round';

  world();
  for (const x of P.dist) { g.fillStyle = distColor(x.name, dark() ? 0.07 : 0.045); g.fill(x.path); }
  g.fillStyle = TH.water.fill; g.strokeStyle = TH.water.stroke; g.lineWidth = px(0.6);
  for (const w of P.waterPolys) { g.fill(w.path); g.stroke(w.path); }
  g.strokeStyle = TH.water.line; g.lineWidth = px(1.4 * st.line);
  for (const w of P.waterLines) g.stroke(w.path);
  g.fillStyle = TH.hill.fill;
  for (const h of P.hills) g.fill(h.path);
  g.strokeStyle = TH.base.minor(0.4); g.lineWidth = px(0.5 * st.line); g.stroke(P.base.minor);
  g.strokeStyle = TH.base.mid; g.lineWidth = px(0.65 * st.line); g.stroke(P.base.mid);
  g.strokeStyle = TH.base.major; g.lineWidth = px(1 * st.line); g.stroke(P.base.major);
  g.setLineDash([px(5), px(4)]); g.strokeStyle = TH.district.stroke; g.lineWidth = px(0.7 * st.line);
  for (const x of P.dist) g.stroke(x.path);
  g.setLineDash([]);
  g.globalAlpha = dark() ? 0.45 : 0.35;
  g.strokeStyle = dark() ? '#8a8f94' : '#8a969c'; g.lineWidth = px(0.95 * st.line);   // neutral grey: never mistaken for a river
  for (const m of P.metro) g.stroke(m.path);
  g.globalAlpha = 1;
  g.strokeStyle = TH.runway.body; g.lineWidth = px(2.4 * st.line); for (const r of P.runway) g.stroke(r);
  g.strokeStyle = TH.wall.body; g.lineWidth = px(3.2 * st.line); g.stroke(P.wall);
  g.strokeStyle = TH.wall.core; g.lineWidth = px(0.7 * st.line); g.stroke(P.wall);

  // ring roads under everything named: the 井字 inner ring as a broad tinted band, the outer rings as dashed lines
  const N = net();
  for (const rg of P.rings) {
    if (rg.id === 'inner') { g.strokeStyle = N.inner; g.lineWidth = px(7.5 * st.line); g.stroke(rg.path); continue; }
    g.setLineDash([px(6), px(1.6), px(1.2), px(1.6)]); g.strokeStyle = N.ring;   // dash-dot: a ring road, unlike a tunnel's dashes g.lineWidth = px((rg.id === 'middle' ? 1.7 : 1.3) * st.line); g.stroke(rg.path);
  }
  g.setLineDash([px(2.6), px(1.8)]); g.strokeStyle = N.tunnel; g.lineWidth = px(1.7 * st.line);
  for (const t of P.tunnels) g.stroke(t.path);
  g.setLineDash([]);

  // thematic roads; on paper a background-coloured casing lifts them off the grey base map
  if (!dark()) { g.strokeStyle = TH.bg; g.lineWidth = px(3.8 * st.line); for (const r of P.roads) g.stroke(r.path); }
  for (const r of P.roads) {
    const c = CAT[r.cat];
    g.setLineDash(c.dash ? [px(5.6), px(2.4)] : []); g.lineCap = c.dash ? 'butt' : 'round';   // round caps would fill the gaps
    g.strokeStyle = lineColour(c); g.lineWidth = px((r.cat === 'memo' ? 3.4 : c.dash ? 2.4 : 2.6) * st.line); g.stroke(r.path);
  }
  g.setLineDash([]);

  // ---- labels, most constrained first, sharing one occupancy map
  screen();
  for (const i of opts.insets ?? []) drawOutline(i.box);
  // gate, crossing and landmark names first (they have many places to go and drop their old-name line before they give
  // up), then the streets that found no room on an earlier pass, then everything else
  const gates = drawGateMarkers(st, occ);
  const marks = drawLandmarks(opts.landmarks, st, occ);
  const crossings = drawHubs(st, occ, ['bridge', 'tunnel']), hubs = drawHubs(st, occ, ['hub']);
  placePointLabels([...gates, ...crossings, ...marks], st, occ);
  // inset captions before or after the waiting streets: whichever suits the sheet (set by hand per paper)
  if (opts.outlinesFirst) for (const i of opts.insets ?? []) outlineLabel(i.box, i.label, st, occ);
  const first = opts.priority?.size ? placeRoadLabels(st, occ, opts.insets ?? [], opts.priority) : null;
  if (!opts.outlinesFirst) for (const i of opts.insets ?? []) outlineLabel(i.box, i.label, st, occ);
  for (const m of opts.manual) if (m.kind !== 'district') placeManual(m, st, occ);
  const res = placeRoadLabels(st, occ, opts.insets ?? [], undefined, first ? new Set([...first.placed, ...first.unplaced.map(r => r.n)]) : undefined);
  if (first) { for (const n of first.placed) res.placed.add(n); res.unplaced.push(...first.unplaced); }
  // district names are pale ground: they go where the streets left room, never between a street name's characters
  for (const m of opts.manual) if (m.kind === 'district') placeManual(m, st, occ);
  // a river can carry its name anywhere along its course, so it yields the crowded stretches to the streets
  placeRiverLabels(st, occ);
  // the network names come last: they are context, the road names are the subject
  placeNetLabels(st, occ);
  placePointLabels(hubs, st, occ);
  return res;
}

/** The river tunnels by their current full names (2019 renaming), without the old nickname in brackets. */
export const crossingName = (n: string): string => n.replace(/^(应天大街|定淮门|燕子矶)隧道（.*）$/, '$1长江隧道');

/** Interchanges (circle), Yangtze bridges (square), river tunnels (triangle) — the web map's symbols. */
function drawHubs(st: PrintStyle, occ: Occupancy, kinds: string[]): PointLabel[] {
  const out: PointLabel[] = [], N = net(), r = 2.4 * st.line;
  for (const h of data().hubs ?? []) {
    if (!kinds.includes(h.kind)) continue;
    const [x, y] = sc(h.p);
    if (!inFrame([x, y], -2)) continue;
    const col = h.kind === 'hub' ? N.hub : h.kind === 'bridge' ? N.bridge : N.river;
    g.beginPath();
    if (h.kind === 'hub') g.arc(x, y, r * 0.85, 0, 7);
    else if (h.kind === 'bridge') g.rect(x - r, y - r, 2 * r, 2 * r);
    else { g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.15, y + r * 0.9); g.lineTo(x - r * 1.15, y + r * 0.9); g.closePath(); }
    g.fillStyle = theme.markerFill; g.fill(); g.lineWidth = 1.1 * st.line; g.strokeStyle = col; g.stroke();
    occ.add(x, y, r + 1);
    out.push({ x, y, r, text: crossingName(h.n), colour: dark() ? col : darkenForPaper(col, 0.32, 0.5), subColour: col, weight: 600, pt: st.landmarkPt * (h.kind === 'hub' ? 0.92 : 1), minor: h.kind === 'hub' });
  }
  return out;
}

/** Ring and tunnel names along their lines, where there is room left. */
function placeNetLabels(st: PrintStyle, occ: Occupancy): void {
  const N = net(), size = st.roadPt * PT * 0.95;
  const along = (name: string, flats: number[][], colour: string, times: number): void => {
    let n = 0, last: Pt | null = null;
    g.font = `600 ${size}px ${st.sans}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const run of charRuns(flats, (x, y) => sc([x, y]), [...name].length, size, 0.5)) {
      if (!run.every(p => inFrame(p, -size * 1.7))) continue;
      if (last && Math.hypot(run[0][0] - last[0], run[0][1] - last[1]) < 120) continue;   // repeats spread apart
      const discs = capped(run, size);
      if (!occ.fits(discs)) continue;
      occ.claim(discs);
      run.forEach(([x, y], i) => halo([...name][i], x, y, colour, size * 0.36));
      last = run[0];
      if (++n >= times) break;
    }
  };
  for (const rg of data().rings ?? []) along(RING_NAME[rg.id] ?? rg.name, rg.paths, dark() ? N.ring : '#37474f', rg.id === 'inner' ? 2 : 1);
  // river tunnels are named at their crossing symbol; if that symbol is covered, the visible stretch carries the name
  for (const t of data().tunnels ?? []) if (!/出入口|立交/.test(t.n) && !namedCrossings.has(t.n.replace(/^南京/, ''))) along(t.n.replace(/^南京/, ''), t.paths, dark() ? N.tunnel : darkenForPaper(N.tunnel, 0.32, 0.5), 1);
}

function halo(text: string, x: number, y: number, fill: string, width: number): void {
  g.lineWidth = width; g.strokeStyle = theme.halo; g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
}

/** Water names: Chinese maps use a left-leaning Song face (左斜宋体), not a Western italic. */
function slanted(text: string, x: number, y: number, fill: string, width: number): void {
  g.save(); g.translate(x, y); g.transform(1, 0, 0.28, 1, 0, 0);
  halo(text, 0, 0, fill, width); g.restore();
}
const WATER_INK = (): string => (dark() ? '#7cc0ea' : '#2b6a99');

function drawOutline(b: [number, number, number, number]): void {
  const [x0, y0] = sc(ll2w(b[0], b[3])), [x1, y1] = sc(ll2w(b[2], b[1]));
  g.setLineDash([4, 3]); g.lineWidth = 0.9; g.strokeStyle = dark() ? 'rgba(230,240,245,.7)' : 'rgba(30,45,50,.75)';
  g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]);
}

/** An inset's number and name at whichever corner of its outline is free (outside first, then just inside). */
function outlineLabel(b: [number, number, number, number], label: string, st: PrintStyle, occ: Occupancy): void {
  // the full caption if it fits somewhere, else just its number
  if (!outlineLabelAs(b, label, st, occ) && !outlineLabelAs(b, label.split(' ')[0], st, occ)) pointMisses.push(label);
}
function outlineLabelAs(b: [number, number, number, number], label: string, st: PrintStyle, occ: Occupancy): boolean {
  const [x0, y0] = sc(ll2w(b[0], b[3])), [x1, y1] = sc(ll2w(b[2], b[1])), size = st.landmarkPt * PT;
  g.font = `700 ${size}px ${st.sans}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(label).width, h = size, m = 2;
  const spots: Pt[] = [[x0 + w / 2 + 1, y0 - h / 2 - m], [x1 - w / 2 - 1, y0 - h / 2 - m], [x0 + w / 2 + 1, y1 + h / 2 + m], [x1 - w / 2 - 1, y1 + h / 2 + m],
    [x0 + w / 2 + 2, y0 + h / 2 + m], [x1 - w / 2 - 2, y0 + h / 2 + m], [x0 + w / 2 + 2, y1 - h / 2 - m], [x1 - w / 2 - 2, y1 - h / 2 - m],
    [(x0 + x1) / 2, y0 - h / 2 - m], [(x0 + x1) / 2, y1 + h / 2 + m], [(x0 + x1) / 2, y0 + h / 2 + m], [(x0 + x1) / 2, y1 - h / 2 - m], [(x0 + x1) / 2, (y0 + y1) / 2]];
  for (const clear of [true, false]) for (const [cx, cy] of spots) {   // first a spot off the roads, then any free one
    const discs = labelDiscs(cx, cy, w, h, 0);
    if (!occ.fits(discs) || !inFrame([cx - w / 2, cy], -2) || !inFrame([cx + w / 2, cy], -2)) continue;
    if (occ.inRect(cx - w / 2, cy) || occ.inRect(cx + w / 2, cy)) continue;
    if (clear && onOtherRoad(discs.map(([x, y]) => [x, y] as Pt), h * 0.5, '')) continue;
    occ.claim(discs); halo(label, cx, cy, dark() ? '#e6f0f3' : '#1e2d32', size * 0.3); return true;
  }
  return false;
}

interface PointLabel { x: number; y: number; r: number; text: string; sub?: string; colour: string; subColour: string; weight: number; pt: number; minor?: boolean }

function drawGateMarkers(st: PrintStyle, occ: Occupancy): PointLabel[] {
  const TH = theme, out: PointLabel[] = [], r = 2.8 * st.line;
  for (const gt of state.gates?.gates ?? []) {
    if (!gt.pos) continue;
    const [x, y] = sc(ll2w(gt.pos[1], gt.pos[0]));
    if (!inFrame([x, y])) continue;
    const c = TH.gate[gt.status];
    shape(gt.era, x, y, r);
    g.fillStyle = c.fill ?? TH.markerFill; g.fill();
    g.lineWidth = 1.15 * st.line; g.strokeStyle = c.stroke;
    g.setLineDash(gt.status === 'gone' ? [2.2, 1.5] : []); g.stroke(); g.setLineDash([]);
    occ.add(x, y, r + 1);
    out.push({ x, y, r, text: gt.now, sub: gt.ming && gt.ming !== gt.now ? '明·' + gt.ming : undefined, colour: c.label, subColour: TH.gateSubLabel, weight: 700, pt: st.gatePt });
  }
  return out;
}

function drawLandmarks(list: Landmark[], st: PrintStyle, occ: Occupancy): PointLabel[] {
  const out: PointLabel[] = [], r = 1.7 * st.line, ink = dark() ? '#f2f6f7' : '#111a1e';
  for (const m of list) {
    const [x, y] = sc(ll2w(m.lon, m.lat));
    if (!inFrame([x, y])) continue;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = ink; g.fill();
    g.lineWidth = 0.8; g.strokeStyle = theme.halo; g.stroke();
    occ.add(x, y, r + 1);
    out.push({ x, y, r, text: m.name, colour: ink, subColour: ink, weight: 600, pt: st.landmarkPt });
  }
  return out;
}

function shape(era: GateEra, x: number, y: number, r: number): void {
  g.beginPath();
  if (era === 'ming') { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); }
  else if (era === 'late') g.rect(x - r, y - r, r * 2, r * 2);
  else g.arc(x, y, r, 0, 7);
}

/** Point names beside their marker: right, left, above or below, whichever is free. */
let currentInsets: InsetRef[] = [];
function insetCovers(x: number, y: number): boolean {
  return currentInsets.some(i => { const [x0, y0] = sc(ll2w(i.box[0], i.box[3])), [x1, y1] = sc(ll2w(i.box[2], i.box[1])); return x > x0 && x < x1 && y > y0 && y < y1; });
}
/** Gate, landmark and crossing names that found no place on the last sheet drawn (reported by the PDF script). */
export const pointMisses: string[] = [];
const namedCrossings = new Set<string>();
function placePointLabels(items: PointLabel[], st: PrintStyle, occ: Occupancy): void {
  for (const it of items) {
    let ok = false;
    const big = it.pt * PT, small = Math.max(big * 0.78, 5.6 * PT);
    g.font = `${it.weight} ${big}px ${st.sans}`; const w1 = g.measureText(it.text).width;
    g.font = `400 ${small}px ${st.sans}`; const w2Full = it.sub ? g.measureText(it.sub).width : 0;
    // with its old name if possible, else the name alone; beside, above, below, then diagonal, then a step further out
    search: for (const withSub of it.sub ? [true, false] : [false]) {
      const w2 = withSub ? w2Full : 0, w = Math.max(w1, w2), h = withSub ? big + small + 1 : big;
      for (const far of [1, 1.7]) {
        const gx = (it.r + 2) * far + w / 2, gy = (it.r + 2) * far + h / 2;
        const spots: Pt[] = [[gx, 0], [-gx, 0], [0, -gy], [0, gy], [gx, -gy], [-gx, -gy], [gx, gy], [-gx, gy]].map(([dx, dy]) => [it.x + dx, it.y + dy]);
        for (const [cx, cy] of spots) {
          const ty = cy - (withSub ? small * 0.56 : 0);
          const discs = [...labelDiscs(cx, ty, w1, big, 0), ...(withSub ? labelDiscs(cx, cy + big * 0.58, w2, small, 0) : [])];
          if (!occ.fits(discs) || !inFrame([cx - w / 2, ty], -3) || !inFrame([cx + w / 2, ty + h / 2], -3)) continue;
          occ.claim(discs);
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `${it.weight} ${big}px ${st.sans}`; halo(it.text, cx, ty, it.colour, big * 0.34);
          if (withSub) { g.font = `400 ${small}px ${st.sans}`; halo(it.sub!, cx, cy + big * 0.58, it.subColour, small * 0.32); }
          ok = true; namedCrossings.add(it.text); break search;
        }
      }
    }
    if (!ok && !it.minor && !occ.inRect(it.x, it.y) && !insetCovers(it.x, it.y)) pointMisses.push(it.text);   // under a box, or named in an inset, is fine   // a point under a box is not on the sheet
  }
}

/** Upright characters along a straight direction, drawn whether or not they collide (hand-placed text). */
function placeManual(m: ManualLabel, st: PrintStyle, occ: Occupancy): void {
  let [x, y] = sc(ll2w(m.lon, m.lat));
  if (!inFrame([x, y], 40)) return;
  const pt = { water: st.waterPt, district: st.districtPt, group: st.groupPt, note: st.landmarkPt, hill: st.landmarkPt }[m.kind], size = pt * PT * (m.scale ?? 1);
  const chars = [...m.text], gap = m.gap ?? (m.kind === 'district' ? 0.9 : m.kind === 'water' ? 0.6 : 0.05), a = ((m.angle ?? 0) * Math.PI) / 180;
  const step = size * (1 + gap), n = chars.length, ux = Math.cos(a), uy = Math.sin(a);
  const colour = m.kind === 'water' ? WATER_INK() : m.kind === 'district' ? (dark() ? 'rgba(170,205,215,.55)' : 'rgba(45,80,92,.36)')
    : m.kind === 'group' ? (dark() ? 'rgba(235,215,170,.85)' : 'rgba(110,80,30,.9)') : m.kind === 'hill' ? (dark() ? '#8fd3a0' : '#2f6b3c') : (dark() ? '#cfdde2' : '#2e3e44');
  const font = m.kind === 'water' ? `600 ${size}px ${st.serif}` : m.kind === 'group' || m.kind === 'hill' ? `600 ${size}px ${st.serif}` : `${m.kind === 'district' ? 700 : 500} ${size}px ${st.sans}`;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (m.kind === 'hill' || m.kind === 'district') {   // a hill or district name moves within its hill to the nearest free spot, or is left out — never over a gate or road name
    const at = (dx: number, dy: number): [number, number, number][] => chars.map((_, i) => [x + dx + ux * (i * step - ((n - 1) * step) / 2), y + dy + uy * (i * step - ((n - 1) * step) / 2), size * 0.62]);
    const far = m.kind === 'district' ? [1, 2, 3.2] : [1];
    const spot = far.flatMap(f => [[0, 0], [0, -1.5], [0, 1.5], [-2.2, 0], [2.2, 0], [-2.2, -1.5], [2.2, 1.5], [-2.2, 1.5], [2.2, -1.5]].map(([a, b]) => [a * size * f, b * size * f])).find(([dx, dy]) => { const d = at(dx, dy); return occ.fits(d) && d.every(([px_, py]) => inFrame([px_, py], -size * 0.7)); });   // whole name inside the frame
    if (!spot) return;
    x += spot[0]; y += spot[1];
  }
  if (m.kind === 'group') {   // a captioned note: give it a small plate so it does not float
    const len = (n - 1) * step + size, pad = size * 0.55;
    g.fillStyle = dark() ? 'rgba(18,26,34,.92)' : 'rgba(255,255,255,.94)'; g.strokeStyle = dark() ? 'rgba(232,194,122,.7)' : 'rgba(138,90,18,.6)'; g.lineWidth = 0.6;
    g.beginPath(); g.rect(x - len / 2 - pad, y - size / 2 - pad * 0.8, len + 2 * pad, size + pad * 1.6); g.fill(); g.stroke();
    occ.claim(labelDiscs(x, y, len + 2 * pad, size + pad * 1.6, 0));
  }
  for (let i = 0; i < n; i++) {
    const t = i * step - ((n - 1) * step) / 2, cx = x + ux * t, cy = y + uy * t;
    if (m.kind === 'district') { g.fillStyle = colour; g.fillText(chars[i], cx, cy); }
    else if (m.kind === 'water') slanted(chars[i], cx, cy, colour, Math.min(size * 0.3, 1.8));
    else if (m.kind === 'group') { g.fillStyle = colour; g.fillText(chars[i], cx, cy); }
    else halo(chars[i], cx, cy, colour, size * 0.3);
    // district names are a pale ground under everything else, as on printed city maps: they take no room from road names
    occ.add(cx, cy, size * 0.62);
  }
}

/** River names along the river lines, in the water style. */
function placeRiverLabels(st: PrintStyle, occ: Occupancy): void {
  const size = st.waterPt * PT * 0.92, colour = WATER_INK();
  const want = new Set(['秦淮河', '外秦淮河', '内秦淮河', '金川河', '清溪河', '珍珠河']);
  const done = new Set<string>();
  const lines = [...(data().water?.lines ?? [])].filter(l => want.has(l.n)).sort((a, b) => b.pts.length - a.pts.length);
  g.font = `600 ${size}px ${st.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of lines) {
    if (done.has(l.n)) continue;
    for (const run of charRuns([l.pts], (x, y) => sc([x, y]), [...l.n].length, size, 0.8)) {
      if (!run.every(p => inFrame(p, -4))) continue;
      const discs = capped(run, size);
      if (!occ.fits(discs)) continue;
      occ.claim(discs);
      run.forEach(([x, y], i) => slanted([...l.n][i], x, y, colour, size * 0.3));
      done.add(l.n); break;
    }
  }
}

const sizeOf = (r: Road, st: PrintStyle): number => (r.len >= 1500 ? st.arterialPt : CAT[r.cat].dash ? st.lanePt : st.roadPt) * PT;

/** Street names: upright characters along the road (Chinese map convention) over a background-coloured mask so the
 *  line does not show between characters; arterials first and in a larger size, then lanes, most constrained first. */
/** Fallback for roads too short to carry their name: the name beside the road's middle, following its direction —
 *  a whole line tilted with the road when it is under 45°, a column of upright characters when it is steeper. */
function placeBeside(r: Road, chars: string[], size: number, colour: string, occ: Occupancy, force = false): boolean {
  const f = r.longest, pairs = f.length / 2;
  // a bridge, or a street of a few dozen metres, is a place rather than a line: its name may sit over the road it is on;
  // `force` (the last resort) allows that for any street, keeping the name right next to it
  const point = force || r.len < 160;
  for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) if (besideAt(f, Math.min(pairs - 1, Math.round(t * (pairs - 1))) * 2, chars, size, colour, occ, r.n, point)) return true;
  return false;
}

function besideAt(f: number[], m: number, chars: string[], size: number, colour: string, occ: Occupancy, own: string, point = false): boolean {
  const [mx, my] = sc([f[m], f[m + 1]]);
  // only beside a stretch of road that actually shows (not under a caption or box, not past the frame)
  if (occ.inRect(mx, my) || !inFrame([mx, my], -1)) return false;
  const i0 = Math.max(0, m - 2), i1 = Math.min(f.length - 2, m + 2);
  const [ax, ay] = sc([f[i0], f[i0 + 1]]), [bx, by] = sc([f[i1], f[i1 + 1]]);
  let a = Math.atan2(by - ay, bx - ax);
  if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
  const steep = Math.abs(a) > Math.PI / 4, n = chars.length, step = size * 1.08;
  const w = g.measureText(chars.join('')).width, st2 = w / n;
  const nx = steep ? 1 : -Math.sin(a), ny = steep ? 0 : Math.cos(a);   // offset direction: across the road
  for (const k of [0, 1, -1, 1.7, -1.7, 2.5, -2.5, 3.3, -3.3]) {
    const cx = mx + nx * size * 0.95 * k, cy = my + ny * size * 0.95 * k;
    // upright characters, in a column on a steep road, else stepped along the road's direction
    const pts: Pt[] = steep ? chars.map((_, i) => [cx, cy + (i - (n - 1) / 2) * step])
      : chars.map((_, i) => { const t = (i - (n - 1) / 2) * st2; return [cx + Math.cos(a) * t, cy + Math.sin(a) * t] as Pt; });
    const discs = pts.map(([x, y]) => [x, y, size * 0.6] as [number, number, number]);
    if (!pts.every(p => inFrame(p, -size * 1.7)) || !occ.fits(discs) || (!point && !occ.fits(capped(pts, size).slice(n)))) continue;
    if (k !== 0) {
      // never on another named road, and never with another road between the name and its own
      if (!point && onOtherRoad(pts, size * 0.55, own)) continue;
      const between: Pt[] = [0.35, 0.5, 0.65, 0.8].map(t => [mx + (cx - mx) * t, my + (cy - my) * t]);
      if (Math.abs(k) > 1.8 && onOtherRoad(between, size * 0.25, own)) continue;
    }
    occ.claim(discs);
    pts.forEach(([x, y], i) => halo(chars[i], x, y, colour, size * 0.36));
    return true;
  }
  return false;
}

/** OSM cuts a street into many ways; for lettering, rejoin the pieces whose ends meet (within `tol` metres) into
 *  continuous lines, so a long street offers its whole length rather than its longest fragment. Cached per road. */
const chainCache = new WeakMap<Road, Flat[]>();
function chained(r: Road, tol = 30): Flat[] {
  const hit = chainCache.get(r);
  if (hit) return hit;
  const pieces: number[][] = r.flats.map(f => Array.from(f));
  const end = (f: number[], last: boolean): Pt => (last ? [f[f.length - 2], f[f.length - 1]] : [f[0], f[1]]);
  const near = (a: Pt, b: Pt): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
  const rev = (f: number[]): number[] => { const o: number[] = []; for (let i = f.length - 2; i >= 0; i -= 2) o.push(f[i], f[i + 1]); return o; };
  for (let merged = true; merged;) {
    merged = false;
    outer: for (let i = 0; i < pieces.length; i++) for (let j = 0; j < pieces.length; j++) {
      if (i === j) continue;
      const a = pieces[i], b = pieces[j];
      let joined: number[] | null = null;
      if (near(end(a, true), end(b, false))) joined = a.concat(b.slice(2));
      else if (near(end(a, true), end(b, true))) joined = a.concat(rev(b).slice(2));
      else if (near(end(a, false), end(b, false))) joined = rev(a).concat(b.slice(2));
      if (!joined) continue;
      pieces[i] = joined; pieces.splice(j, 1); merged = true; break outer;
    }
  }
  const out: Flat[] = pieces;
  chainCache.set(r, out);
  return out;
}

/** The discs a name occupies, plus a small cap just beyond its first and last character along its own direction, so
 *  no other name can butt onto its head or tail and be read on with it ("中山东路龙…", "明瓦张府园廊"). */
function capped(run: Pt[], size: number): [number, number, number][] {
  const out = run.map(([x, y]) => [x, y, size * 0.6] as [number, number, number]), n = run.length;
  if (n < 2) return out;
  const cap = (a: Pt, b: Pt): [number, number, number] => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [b[0] + (dx / l) * size * 1.15, b[1] + (dy / l) * size * 1.15, size * 0.45]; };
  out.push(cap(run[1], run[0]), cap(run[n - 2], run[n - 1]));
  return out;
}

/** A run of character centres moved sideways (perpendicular to its own direction) by d px. */
function shifted(run: Pt[], d: number): Pt[] {
  return run.map((p, i) => {
    const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / len) * d, p[1] + ((b[0] - a[0]) / len) * d] as Pt;
  });
}

/** Where the named roads run on screen, by name, so a name set beside its road never lands on a neighbour. */
let roadGrid = new Map<string, [number, number, string][]>();
const GRID = 12;
function indexRoads(): void {
  roadGrid = new Map();
  for (const r of paths().roads) for (const f of r.flats) {
    let prev: Pt | null = null;
    for (let i = 0; i < f.length; i += 2) {
      const p = sc([f[i], f[i + 1]]);
      const steps = prev ? Math.max(1, Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / 2)) : 1;
      for (let k = 1; k <= steps; k++) {
        const x = prev ? prev[0] + ((p[0] - prev[0]) * k) / steps : p[0], y = prev ? prev[1] + ((p[1] - prev[1]) * k) / steps : p[1];
        if (!inFrame([x, y], 20)) continue;
        const key = `${Math.floor(x / GRID)},${Math.floor(y / GRID)}`;
        if (!roadGrid.has(key)) roadGrid.set(key, []);
        roadGrid.get(key)!.push([x, y, r.n]);
      }
      prev = p;
    }
  }
}
function onOtherRoad(run: Pt[], rad: number, own: string): boolean {
  for (const [x, y] of run) for (let i = Math.floor((x - rad) / GRID); i <= Math.floor((x + rad) / GRID); i++) for (let j = Math.floor((y - rad) / GRID); j <= Math.floor((y + rad) / GRID); j++)
    for (const [px_, py, n] of roadGrid.get(`${i},${j}`) ?? []) if (n !== own && Math.hypot(px_ - x, py - y) < rad) return true;
  return false;
}

function placeRoadLabels(st: PrintStyle, occ: Occupancy, insets: InsetRef[], only?: Set<string>, skip?: Set<string>): MapResult {
  indexRoads();
  const roads = paths().roads.filter(r => { const [x0, y0, x1, y1] = r.bb; return x1 * T.s + T.x > 0 && x0 * T.s + T.x < T.W && y1 * T.s + T.y > 0 && y0 * T.s + T.y < T.H; });
  const gateNames = new Set((state.gates?.gates ?? []).map(x => x.now));
  // small streets lying wholly inside an inset's frame are named there; repeating them here only crowds the main map
  const named = new Set<string>();
  for (const i of insets) {
    const [bx0, by0] = ll2w(i.box[0], i.box[3]), [bx1, by1] = ll2w(i.box[2], i.box[1]);
    for (const r of roads) if (i.named.has(r.n) && r.len < 1500 && r.bb[0] >= bx0 && r.bb[2] <= bx1 && r.bb[1] >= by0 && r.bb[3] <= by1) named.add(r.n);
  }
  const jobs = roads.filter(r => !gateNames.has(r.n) && !named.has(r.n) && (!only || only.has(r.n)) && !skip?.has(r.n))   // a road named exactly like its gate (新民门) is named by the gate label
    .map(r => { const size = sizeOf(r, st); return { r, size, chars: [...r.n], runs: charRuns(chained(r), (x, y) => sc([x, y]), [...r.n].length, size, 0.38) }; })
    .sort((a, b) => {
      const ma = a.r.len >= 1500, mb = b.r.len >= 1500;
      if (ma !== mb) return ma ? -1 : 1;
      return ma ? b.r.len - a.r.len : a.runs.length - b.runs.length || a.r.len - b.r.len;
    });
  const placed = new Set<string>(), unplaced: Road[] = [];
  for (const { r, size, chars, runs } of jobs) {
    const c = CAT[r.cat], colour = textColour(c);
    g.font = `${r.len >= 1500 ? 700 : 600} ${size}px ${st.sans}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    let done = false;
    for (const run of runs) {
      if (!run.every(p => inFrame(p, -size * 1.7))) continue;
      const discs = capped(run, size);
      if (!occ.fits(discs)) continue;
      occ.claim(discs);
      // mask: a background stroke along the run hides the road line between characters
      g.beginPath(); run.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineWidth = size * 1.08; g.strokeStyle = theme.halo; g.lineCap = 'round'; g.stroke();
      run.forEach(([x, y], i) => { g.fillStyle = colour; g.fillText(chars[i], x, y); });
      done = true; break;
    }
    // no room on the road itself: the same run set just beside it, parallel, as long as it does not sit on another
    // named road (where it would read as that road's name)
    for (const run of done ? [] : runs.slice(0, 14)) for (const side of [1, -1]) {
      const off = shifted(run, size * 1.05 * side);
      if (!off.every(p => inFrame(p, -size * 1.7))) continue;
      const discs = capped(off, size);
      if (!occ.fits(discs) || onOtherRoad(off, size * 0.55, r.n) || onOtherRoad(shifted(run, size * 0.5 * side), size * 0.3, r.n)) continue;
      occ.claim(discs);
      off.forEach(([x, y], i) => halo(chars[i], x, y, colour, size * 0.36));
      done = true; break;
    }
    if (!done) done = placeBeside(r, chars, size, colour, occ) || placeBeside(r, chars, size, colour, occ, true);
    // last resort, for a handful of streets wedged between gate names and crossings: one step smaller type (≈5.5 pt)
    if (!done) {
      const small = Math.max(size * 0.88, 5.4 * PT);
      g.font = `600 ${small}px ${st.sans}`;
      for (const run of charRuns(chained(r), (x, y) => sc([x, y]), chars.length, small, 0.3)) {
        if (!run.every(p => inFrame(p, -small * 0.8))) continue;   // a street cut by the frame may run its name closer to the edge
        const discs = run.map(([x, y]) => [x, y, small * 0.6] as [number, number, number]);   // the last resort skips the end caps
        if (!occ.fits(discs)) continue;
        occ.claim(discs);
        g.beginPath(); run.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.lineWidth = small * 1.08; g.strokeStyle = theme.halo; g.lineCap = 'round'; g.stroke();
        run.forEach(([x, y], i) => { g.fillStyle = colour; g.fillText(chars[i], x, y); });
        done = true; break;
      }
      if (!done) done = placeBeside(r, chars, small, colour, occ) || placeBeside(r, chars, small, colour, occ, true);
    }
    if (done) placed.add(r.n); else unplaced.push(r);
  }
  if (!only) for (const n of named) placed.add(n);
  return { placed, unplaced };
}

export interface Callout { k: number; name: string; colour: string; cat: string }

/** Numbered circles for roads named nowhere else, offset from the road with a short leader line into free space. */
export function drawCallouts(target: Target, roads: Road[], st: PrintStyle, occ: Occupancy): Callout[] {
  T = target; g = target.g;
  g.setTransform(T.DPR, 0, 0, T.DPR, 0, 0);
  const size = st.lanePt * PT, rad = size * 0.7, out: Callout[] = [];
  const band = (r: Road): number => {
    const [, cy] = sc([(r.bb[0] + r.bb[2]) / 2, (r.bb[1] + r.bb[3]) / 2]);
    return Math.round(cy / 75) * 10000 + (r.bb[0] + r.bb[2]);
  };
  const sorted = [...roads].sort((a, b) => band(a) - band(b));   // north-to-south bands, west → east
  for (const r of sorted) {
    const k = out.length + 1, c = CAT[r.cat], colour = textColour(c);
    const pts: Pt[] = []; for (const f of r.flats) for (let i = 0; i < f.length; i += 2) pts.push(sc([f[i], f[i + 1]]));
    const cum = cumulative(pts), anchors = [0.5, 0.3, 0.7, 0.15, 0.85].map(t => pointAt(pts, cum, t * cum[cum.length - 1]));
    let spot: Pt | null = null, anchor: Pt = anchors[0];
    search: for (const a of anchors) for (const d of [rad * 2.2, rad * 3.4, rad * 4.8]) for (let j = 0; j < 8; j++) {
      const ang = (j * Math.PI) / 4 - Math.PI / 2, p: Pt = [a[0] + Math.cos(ang) * d, a[1] + Math.sin(ang) * d];
      if (inFrame(p, -rad) && occ.fits([[p[0], p[1], rad + 0.8]])) { spot = p; anchor = a; break search; }
    }
    const p = spot ?? anchor;
    occ.add(p[0], p[1], rad + 0.8);
    if (spot) { g.beginPath(); g.moveTo(anchor[0], anchor[1]); g.lineTo(p[0], p[1]); g.lineWidth = 0.6; g.strokeStyle = colour; g.stroke(); }
    g.beginPath(); g.arc(p[0], p[1], rad, 0, 7); g.fillStyle = theme.markerFill; g.fill();
    g.lineWidth = size * 0.14; g.strokeStyle = colour; g.stroke();
    g.font = `700 ${size * 0.82}px ${st.sans}`; g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(k), p[0], p[1] + size * 0.03);
    out.push({ k, name: r.n, colour, cat: r.cat });
  }
  return out;
}
