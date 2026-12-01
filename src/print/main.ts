import './print.css';
import { CATS } from '../config/categories';
import { GATE_ERA } from '../config/gates';
import { state } from '../core/state';
import { ll2w, w2ll } from '../core/view';
import { loadAll } from '../data/load';
import { prepare } from '../data/prepare';
import type { GateEra, GateStatus, Road } from '../data/types';
import { DARK, LIGHT, setTheme, theme, type Theme } from '../render/theme';
import { $, el } from '../ui/dom';
import { Occupancy } from './labels';
import { crossingName, drawCallouts, lineColour, net, pointMisses, renderMap, type Callout, type InsetRef, type Landmark, type MapResult, type ManualLabel, type PrintStyle, type Target } from './render';

/** Two hand-tuned sheets. URL: print.html?paper=a3|a4&theme=light|dark. `body.dataset.ready` = "1" when printable.
 *
 *  Each sheet is composed of map panels at their own round scales rather than one map with patches on it:
 *  an overview of the whole city (河西, 城北, 城东, both banks of the Yangtze, the ring roads and crossings) and a
 *  large-scale map of the walled city, where the dense streets are. The overview leaves the walled city's small streets
 *  to the detail map and outlines it; every position and scale below is chosen by eye for that paper. */
type Box = Partial<Record<'left' | 'top' | 'right' | 'bottom' | 'width' | 'height', number>>;
interface PanelDef { name: string; box: Box; scale: number; centre: [number, number]; outline?: string; manual: ManualLabel[]; matchLegend?: boolean; bare?: boolean; outlinesFirst?: boolean; no?: string }
interface Sheet {
  w: number; h: number; margin: number; credits: number;
  style: PrintStyle; css: Record<string, string>;
  overview: PanelDef; details: PanelDef[];
  title: Box; legend: Box; legendCols: number[][]; legendBand: boolean; crossingList?: boolean; counts?: boolean;
  how: string; howNumbers: string;
}
const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif SC", serif';

const LANDMARKS: Landmark[] = [
  { name: '新街口', lon: 118.7789, lat: 32.0438 }, { name: '鼓楼', lon: 118.7770, lat: 32.0626 }, { name: '夫子庙', lon: 118.7836, lat: 32.0227 },
  { name: '总统府', lon: 118.7923, lat: 32.0462 }, { name: '鸡鸣寺', lon: 118.7903, lat: 32.0612 }, { name: '南京站', lon: 118.7913, lat: 32.0890 },
  { name: '明孝陵', lon: 118.8347, lat: 32.0621 }, { name: '中山陵', lon: 118.8484, lat: 32.0614 }, { name: '南京博物院', lon: 118.8193, lat: 32.0430 },
  { name: '阅江楼', lon: 118.7413, lat: 32.0961 }, { name: '南京南站', lon: 118.7981, lat: 31.9706 },
];
// hand-placed names (positions picked by eye on each sheet)
const L = (text: string, lon: number, lat: number, kind: ManualLabel['kind'], extra: Partial<ManualLabel> = {}): ManualLabel => ({ text, lon, lat, kind, ...extra });
const YANGTZE = (lon: number, lat: number): ManualLabel => L('长江', lon, lat, 'water', { angle: 129, gap: 1.6, scale: 2 });
const COMMON: ManualLabel[] = [
  L('鼓楼区', 118.752, 32.075, 'district'), L('玄武区', 118.812, 32.089, 'district'), L('秦淮区', 118.812, 32.020, 'district'),
  L('建邺区', 118.725, 31.998, 'district'), L('雨花台区', 118.745, 31.987, 'district'),
  L('清凉山', 118.7558, 32.0538, 'hill', { gap: 0.15 }), L('狮子山', 118.7425, 32.0905, 'hill', { gap: 0.15 }),
  L('九华山', 118.8022, 32.0640, 'hill', { gap: 0.15 }), L('富贵山', 118.8152, 32.0608, 'hill', { gap: 0.15 }),
  L('玄武湖', 118.7965, 32.0745, 'water', { gap: 0.5, scale: 1.35 }), L('莫愁湖', 118.7612, 32.0372, 'water', { gap: 0.1 }),
];
const OLD_SOUTH = { name: '老城南', centre: [118.783, 32.0258] as [number, number], manual: [] };
const YIHE = { name: '颐和路—鼓楼', centre: [118.7665, 32.0615] as [number, number], manual: [] };
const XJK = { name: '城中偏东', centre: [118.7895, 32.0495] as [number, number], manual: [] };

const SHEETS: Record<'a3' | 'a4', Sheet> = {
  a3: {
    // every box below sits on ground measured empty on the 1:50,000 sheet (see scripts/probe.mjs)
    w: 420, h: 297, margin: 12, credits: 7,
    style: { arterialPt: 7, roadPt: 6.4, lanePt: 6.1, gatePt: 6.8, landmarkPt: 6.6, waterPt: 8.5, districtPt: 15, groupPt: 7.4, line: 1, sans: SANS, serif: SERIF },
    css: { '--h1': '24pt', '--lede': '9pt', '--small': '6.8pt', '--tiny': '6.2pt', '--how': '6.8pt', '--credit': '7pt' },
    overview: { name: '', bare: true, box: { left: 0, top: 0, right: 0, bottom: 0 }, scale: 50000, centre: [118.789, 32.041],
      manual: [YANGTZE(118.692, 31.995), ...COMMON.map(m => (m.text === '鼓楼区' ? { ...m, lon: 118.744, lat: 32.078 } : m)),
        L('浦口区', 118.735, 32.098, 'district'), L('紫金山', 118.8185, 32.0688, 'hill', { gap: 0.3, scale: 1.1 })] },
    details: [
      // south-east, left of Cangbo Gate's road
      { ...OLD_SOUTH, box: { right: 30, bottom: 4, width: 98, height: 118 }, scale: 26000, centre: [118.7835, 32.026] },
      // south of Zhonghua Gate
      { ...YIHE, box: { left: 138, bottom: 4, width: 84, height: 66 }, scale: 29000, centre: [118.7665, 32.0635] },
      // on the river, below the title: the Presidential Palace streets, then Taiping Gate and the Ming palace's north side
      { ...XJK, name: '总统府一带', box: { left: 4, top: 49, width: 72, height: 80 }, scale: 27000, centre: [118.7920, 32.0500] },
      { name: '太平门一带', manual: [L('紫金山', 118.8185, 32.0640, 'hill', { gap: 0.3 })], box: { left: 4, top: 133, width: 72, height: 73 }, scale: 32000, centre: [118.8148, 32.0530] },
    ],
    // title on the river, legend above the Zijin Shan woods
    title: { left: 4, top: 4, width: 72 }, legend: { right: 4, top: 4 }, legendCols: [[0, 1], [2, 3, 4], [5, 6]], legendBand: false,
    how: '颜色表示路名的来源，名字沿路书写。城北多省名，城中多城市名，城南一部分用古称；颐和路取名山胜迹；河西横街江河、纵路名山；老城南多明清坊巷。最密的{n}处另有放大图（①—{last}）。',
    howNumbers: '个别放不下名字的路标了数字，见图例。',
  },
  a4: {
    // half the paper of A3 for the same names: graded type (lanes 5.5 pt) and three insets on the measured empty ground
    w: 297, h: 210, margin: 10, credits: 6,
    style: { arterialPt: 6.2, roadPt: 5.8, lanePt: 5.5, gatePt: 5.9, landmarkPt: 5.9, waterPt: 7.2, districtPt: 11, groupPt: 6.4, line: 0.85, sans: SANS, serif: SERIF },
    css: { '--h1': '18pt', '--lede': '7.6pt', '--small': '5.9pt', '--tiny': '5.6pt', '--how': '5.9pt', '--credit': '6pt' },
    overview: { name: '', bare: true, box: { left: 0, top: 0, right: 0, bottom: 0 }, scale: 65000, centre: [118.767, 32.0420], outlinesFirst: true,
      manual: [YANGTZE(118.684, 32.004), ...COMMON.map(m => ({ 玄武区: { ...m, lon: 118.7995, lat: 32.0838 }, 玄武湖: { ...m, lat: 32.0715 }, 秦淮区: { ...m, lon: 118.790, lat: 31.996 }, 雨花台区: { ...m, lon: 118.745, lat: 31.990 } } as Record<string, ManualLabel>)[m.text] ?? m)] },
    details: [
      { ...OLD_SOUTH, box: { right: 3, top: 3, width: 77, height: 89 }, scale: 33000, centre: [118.7835, 32.026] },
      { ...YIHE, box: { left: 139, bottom: 3, width: 48, height: 48 }, scale: 38000, centre: [118.7640, 32.0615] },
      // one inset here for the two A3 has (③ and ④); A3's ③ is its western half
      { ...XJK, name: '总统府—太平门', manual: [L('紫金山', 118.8185, 32.0685, 'hill', { gap: 0.3 })], box: { right: 3, bottom: 3, width: 86, height: 78 }, scale: 45000, centre: [118.8015, 32.0578] },
    ],
    title: { left: 3, top: 3, width: 54 }, legend: { left: 3, top: 34, width: 50 }, legendCols: [[0, 1, 2, 3], [4, 5, 6]], legendBand: false, crossingList: false, counts: false,
    how: '颜色表示路名来源，名字沿路书写；最密的{n}处另有放大图（①—{last}）。',
    howNumbers: '标数字的路见图例。',
  },
};
const PRINT_DPI = 600, MM_PER_PX = 25.4 / 96;
const pxPerMetre = (scale: number): number => 1000 / scale / MM_PER_PX;

// print themes: the dark sheet uses a deep slate ink instead of pure black (less ink, softer); runway neutral grey
const INK = '#17212b';
const PRINT_DARK: Theme = { ...DARK, bg: INK, halo: INK, markerFill: INK,
  water: { fill: 'rgba(36, 118, 174, 0.48)', stroke: 'rgba(84, 188, 240, 0.52)', line: 'rgba(88, 196, 245, 0.68)' },
  hill: { ...DARK.hill, fill: 'rgba(64, 152, 102, 0.30)' },
  district: { ...DARK.district, stroke: 'rgba(92, 168, 186, 0.62)', label: 'rgba(175, 222, 235, 0.72)' },
  base: { minor: () => 'rgba(70,120,135,.16)', mid: 'rgba(80,140,158,.3)', major: 'rgba(110,170,188,.4)' }, runway: { body: 'rgba(150,165,175,.45)', dash: INK }, wall: { ...DARK.wall, core: INK } };
const PRINT_LIGHT: Theme = { ...LIGHT,
  water: { fill: 'rgba(105, 168, 214, 0.40)', stroke: 'rgba(110, 160, 200, 0.5)', line: 'rgba(120, 168, 206, 0.75)' },
  hill: { ...LIGHT.hill, fill: 'rgba(105, 168, 118, 0.24)' },
  district: { ...LIGHT.district, stroke: 'rgba(70, 105, 118, 0.65)', label: 'rgba(55, 85, 96, 0.72)' },
  runway: { body: 'rgba(140,150,155,.5)', dash: '#fff' }, wall: { body: 'rgba(105,98,90,.92)', core: '#fff' } };

const q = new URLSearchParams(location.search);
const paperId = q.get('paper') === 'a4' ? 'a4' : 'a3';
const S = SHEETS[paperId];
setTheme(q.get('theme') === 'dark' ? PRINT_DARK : PRINT_LIGHT);
document.body.className = theme.name;
const root = document.documentElement.style;
root.setProperty('--pw', S.w + 'mm'); root.setProperty('--ph', S.h + 'mm');
root.setProperty('--margin', S.margin + 'mm'); root.setProperty('--credits', S.credits + 'mm');
for (const [k, v] of Object.entries(S.css)) root.setProperty(k, v);
document.head.append(el('style', { textContent: `@page { size: ${paperId.toUpperCase()} landscape; margin: 0 }` }));
const place = (box: HTMLElement, p: Box): void => { for (const [k, v] of Object.entries(p)) box.style.setProperty(k, v + 'mm'); };
const CN = '零一二三四五六';
S.how = S.how.replace('{n}', CN[S.details.length]).replace('{last}', '①②③④⑤⑥'[S.details.length - 1]);
$('how').textContent = S.how;
place($('titleBox'), S.title); place($('legendBox'), S.legend);
if (S.legendBand) $('legendBox').classList.add('band');
if (S.counts === false) $('legendBox').classList.add('narrow');

/** A map panel: a bordered box with its canvas and a caption carrying its name, scale and a scale bar. */
const CIRCLED = '①②③④⑤⑥';
function panel(d: PanelDef): HTMLElement {
  if (d.bare) { const box = el('section', { className: 'panel bare' }, el('canvas')); place(box, d.box); $('frame').prepend(box); return box; }
  // a 500 m bar where it fits in the caption; a narrow panel gets 250 m
  const narrow = (d.box.width ?? 999) < 60, km = narrow ? 0.25 : d.scale <= 40000 ? 0.5 : d.scale <= 90000 ? 1 : 2;
  const cap = el('div', { className: 'panel-cap' }), bar = el('i', { className: 'cap-bar' });
  bar.style.width = (km * 1e6 / d.scale).toFixed(2) + 'mm';
  const no = S.details.indexOf(d), title = no >= 0 ? `${d.no ?? CIRCLED[no]} ${d.name}` : d.name;
  cap.append(title, el('span', { textContent: `1:${d.scale.toLocaleString('en-US')}` }), bar, el('span', { textContent: km < 1 ? `${km * 1000} 米` : `${km} 公里` }));
  const box = el('section', { className: 'box panel' }, el('canvas'), cap);
  place(box, d.box); $('frame').prepend(box);
  return box;
}
const detailEls = S.details.map(panel), overviewEl = panel(S.overview);

/** Size a canvas to its box at 300 dpi and return a render target centred on lon/lat at the given scale. */
function target(canvas: HTMLCanvasElement, box: DOMRect, scale: number, centre: [number, number]): Target {
  const DPR = PRINT_DPI / 96, s = pxPerMetre(scale);
  canvas.width = Math.round(box.width * DPR); canvas.height = Math.round(box.height * DPR);
  const [cx, cy] = ll2w(centre[0], centre[1]);
  return { g: canvas.getContext('2d')!, W: box.width, H: box.height, DPR, s, x: box.width / 2 - cx * s, y: box.height / 2 - cy * s };
}
/** A box's rectangle relative to another box (both on the page), padded. */
const relRect = (node: HTMLElement, to: DOMRect, pad = 1.5): [number, number, number, number] => {
  const r = node.getBoundingClientRect();
  return [r.left - to.left - pad, r.top - to.top - pad, r.right - to.left + pad, r.bottom - to.top + pad];
};
const overlaps = (a: DOMRect, b: DOMRect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Render one panel; boxes lying over it (title, legend, other panels) are kept clear, and its caption too. */
function renderPanel(box: HTMLElement, d: PanelDef, insets: InsetRef[], priority?: Set<string>): { t: Target; occ: Occupancy; res: MapResult; overlays: HTMLElement[] } {
  const rect = box.getBoundingClientRect(), t = target(box.querySelector('canvas')!, rect, d.scale, d.centre), occ = new Occupancy();
  // centre the ground on the part of the panel below its caption, which covers the top-left corner
  const cap = box.querySelector<HTMLElement>('.panel-cap');
  if (cap) t.y += cap.offsetHeight / 2;
  // the title and legend sit above every map; detail maps sit above the overview
  const above = [$('titleBox'), $('legendBox'), ...(box === overviewEl ? detailEls : [])];
  const overlays = [...box.querySelectorAll<HTMLElement>('.panel-cap'), ...above.filter(o => overlaps(o.getBoundingClientRect(), rect))];
  for (const o of overlays) occ.addRect(...relRect(o, rect, o.classList.contains('panel-cap') ? 3 : 1.5));   // a little more air round an inset's caption
  return { t, occ, res: renderMap(t, S.style, occ, { manual: d.manual, landmarks: LANDMARKS, insets, priority, outlinesFirst: d.outlinesFirst }), overlays };
}

const { map, gates } = loadAll();
Promise.all([map, gates, document.fonts.ready]).then(([dd, gg]) => {
  state.data = dd; state.paths = prepare(dd); state.gates = gg;
  if (q.has('probe')) { probe(); return; }
  buildLegend();
  buildCredits();
  S.details.forEach((d, i) => { if (d.matchLegend) detailEls[i].style.width = $('legendBox').offsetWidth + 'px'; });

  // 1) the detail maps first: whatever they name needs no room on the overview
  const insets: InsetRef[] = S.details.map((d, i) => {
    // a second pass puts the streets that found no room first; keep whichever pass names more
    let { t, res } = renderPanel(detailEls[i], d, []);
    const inside = (r: Road): boolean => { const x0 = r.bb[0] * t.s + t.x, x1 = r.bb[2] * t.s + t.x, y0 = r.bb[1] * t.s + t.y, y1 = r.bb[3] * t.s + t.y; return x0 > 0 && y0 > 0 && x1 < t.W && y1 < t.H; };
    const miss = res.unplaced.filter(inside);
    if (miss.length) {
      const again = renderPanel(detailEls[i], d, [], new Set(miss.map(r => r.n)));
      if (again.res.unplaced.filter(inside).length < miss.length) ({ t, res } = again);
      else ({ t, res } = renderPanel(detailEls[i], d, []));
    }
    const [lw, ln] = w2ll(-t.x / t.s, -t.y / t.s), [le, ls] = w2ll((t.W - t.x) / t.s, (t.H - t.y) / t.s);
    return { box: [lw, ls, le, ln], label: `${d.no ?? CIRCLED[i]} ${d.name}`, named: res.placed };
  });
  const named = new Set(insets.flatMap(i => [...i.named]));

  // 2) the overview, outlining the detail maps and leaving their small streets to them. Streets with no room on a pass
  //    go first on the next; after a few passes the best one is drawn for good.
  const orect = overviewEl.getBoundingClientRect();
  const missing = (r: MapResult): Road[] => r.unplaced.filter(x => !named.has(x.n) && seenOn(x));
  let seenOn: (r: Road) => boolean = () => true;
  let pass = renderPanel(overviewEl, S.overview, insets), best = { prio: new Set<string>(), n: Infinity };
  for (let k = 0, prio = new Set<string>(); k < 4; k++) {
    const boxes0 = pass.overlays.map(o => relRect(o, orect, 0)), m = pass.t;
    // a street counts as on the sheet only if more of it shows than its own name needs: a stub cut by the frame or
    // a box is left unnamed, as on any printed map
    const free = (x: number, y: number): boolean => x > 0 && y > 0 && x < m.W && y < m.H && !boxes0.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
    seenOn = (r: Road): boolean => {
      let shown = 0, hiddenPart = false;
      for (const f of r.flats) for (let i = 2; i < f.length; i += 2) {
        const ax = f[i - 2] * m.s + m.x, ay = f[i - 1] * m.s + m.y, bx = f[i] * m.s + m.x, by = f[i + 1] * m.s + m.y;
        if (free(ax, ay) && free(bx, by)) shown += Math.hypot(bx - ax, by - ay); else hiddenPart = true;
      }
      return shown > 0 && (!hiddenPart || shown > [...r.n].length * S.style.lanePt * (96 / 72) * 1.05);
    };
    const fails = missing(pass.res);
    if (fails.length < best.n) best = { prio: new Set(prio), n: fails.length };
    if (!fails.length) break;
    for (const r of fails) prio.add(r.n);
    pass = renderPanel(overviewEl, S.overview, insets, prio);
  }
  pointMisses.length = 0;
  pass = renderPanel(overviewEl, S.overview, insets, best.prio.size ? best.prio : undefined);
  const { t: main, occ, res, overlays } = pass;
  const boxes = overlays.map(o => relRect(o, orect, 0));
  // a road wholly under another box or outside the overview, or showing only a stub there, needs neither a name nor a number
  void boxes;
  const seen = seenOn;
  const left = res.unplaced.filter(r => !named.has(r.n) && seen(r));
  const hidden = res.unplaced.filter(r => !named.has(r.n) && !seen(r)).length;

  // 3) a number only for a road with no room anywhere — the layout aims for none
  const callouts: Callout[] = drawCallouts(main, left, S.style, occ);
  $('callouts').replaceChildren(...callouts.map(c => { const b = el('b', { textContent: String(c.k) }); b.style.color = c.colour; return el('span', {}, b, c.name); }));
  $('calloutHead').hidden = !callouts.length;
  $('how').textContent = S.how + (callouts.length ? S.howNumbers : '');
  const total = res.placed.size + res.unplaced.length;
  (window as unknown as { labelReport: unknown }).labelReport = {
    placed: total - callouts.length - hidden, total: total - hidden, leaders: 0, missing: callouts.map(c => c.name),
    numbered: callouts.length, inset: named.size, pointMisses: [...new Set(pointMisses)],
  };
  document.body.dataset.ready = '1';
}).catch((err: Error) => { document.body.dataset.ready = 'error'; document.body.prepend(el('pre', { textContent: '加载失败：' + err.message })); });

/** Measuring tool for laying out the sheets (not part of the print): print.html?paper=a3&probe=w,s,e,n,scale renders that
 *  patch alone at that scale and reports how many streets lying wholly inside it could not carry their names. */
function probe(): void {
  const [w, s, e, n, scale] = q.get('probe')!.split(',').map(Number), k = state.data!.k;
  const box = { left: 0, top: 0, width: ((e - w) * k[0] * 1000) / scale, height: ((n - s) * k[1] * 1000) / scale };
  const d: PanelDef = { name: 'probe', bare: true, box, scale, centre: [(w + e) / 2, (n + s) / 2], manual: [] };
  for (const x of [...detailEls, overviewEl]) x.remove();
  for (const x of [$('titleBox'), $('legendBox')]) x.style.display = 'none';
  const el2 = panel(d), { res } = renderPanel(el2, d, []);
  const [x0, y0] = ll2w(w, n), [x1, y1] = ll2w(e, s);
  const inside = (r: Road): boolean => r.bb[0] >= x0 && r.bb[2] <= x1 && r.bb[1] >= y0 && r.bb[3] <= y1;
  const all = state.paths!.roads.filter(inside), miss = res.unplaced.filter(inside);
  (window as unknown as { labelReport: unknown }).labelReport = { placed: all.length - miss.length, total: all.length, leaders: 0, missing: miss.map(r => r.n) };
  document.body.dataset.ready = '1';
}

const sym = (css: Partial<CSSStyleDeclaration>): HTMLElement => { const i = el('i'); Object.assign(i.style, css); return i; };

/** Era → outline shape only; status → filled swatch. The two encodings never share a symbol. */
function eraSym(era: GateEra): HTMLElement {
  const shape: Partial<CSSStyleDeclaration> = era === 'ming' ? { transform: 'rotate(45deg)', width: '1.7mm', height: '1.7mm' }
    : era === 'late' ? { width: '1.9mm', height: '1.9mm' } : { width: '2.1mm', height: '2.1mm', borderRadius: '50%' };
  return sym({ ...shape, border: '0.3mm solid var(--fg)' });
}
function statusSym(st: GateStatus): HTMLElement {
  const c = theme.gate[st];
  return sym({ width: '3.2mm', height: '1.8mm', background: c.fill ?? 'transparent', border: `0.3mm ${st === 'gone' ? 'dashed' : 'solid'} ${c.stroke}` });
}

function buildLegend(): void {
  const roads = state.paths!.roads, box = $('legendBox'), N = net();
  const main = el('div', { className: 'lg-main' }), side = el('div', { className: 'lg-side' });
  main.append(el('div', { className: 'lg-title', textContent: '路名的来历' }));
  // columns hug their content: swatch | name | count, each column only as wide as its longest name
  const cols = el('div', { className: 'lg-cols' });
  for (const groupIdx of S.legendCols) {
    const col = el('div', { className: 'lg-col' });
    if (S.counts === false) col.style.gridTemplateColumns = '4.5mm max-content';
    for (const gi of groupIdx) {
      const g = CATS[gi];
      const head = g.group.replace(/ · /g, '·'), h3 = el('h3');
      // in a narrow column a long group name breaks after its '·', never inside a word (国子监)
      // the same group names on both sheets; a narrow column may break one only after its '·'
      h3.textContent = head.replace('·', '·\u200b'); h3.style.wordBreak = 'keep-all';
      col.append(h3);
      for (const c of g.items) {
        const sw = el('span', { className: 'lg-sw' + (c.dash ? ' dash' : '') });
        sw.style.borderTopColor = lineColour(c);
        col.append(sw, el('span', { textContent: c.name.replace(/ · /g, '·') }));
        if (S.counts !== false) col.append(el('span', { className: 'lg-n', textContent: `${roads.filter(r => r.cat === c.id).length} 条` }));
      }
    }
    cols.append(col);
  }
  main.append(cols, el('p', { className: 'lg-note fit', textContent: '实线为街道；虚线为支路及巷、营、坊等小街巷。' }));

  const row = (label: string, ...items: HTMLElement[]): HTMLElement => el('div', { className: 'lg-row fit' }, el('span', { className: 'lg-label', textContent: label }), ...items);
  const item = (s: HTMLElement, t: string): HTMLElement => el('span', {}, s, t);
  const svg = (inner: string): HTMLElement => { const i = el('i'); i.innerHTML = `<svg width="11" height="11" viewBox="0 0 10 10">${inner}</svg>`; return i; };
  const status: Record<GateStatus, string> = { orig: '明代原构', standing: '现存（近现代）', rebuilt: '复建', gone: '已拆' };
  const ink = theme.name === 'dark' ? '#f2f6f7' : '#111a1e';
  const wallSw = sym({ width: '5mm', height: '0.25mm', background: theme.wall.core, borderTop: `0.3mm solid ${theme.wall.body}`, borderBottom: `0.3mm solid ${theme.wall.body}` });
  side.append(
    row('城门年代', ...(Object.keys(GATE_ERA) as GateEra[]).map(e => item(eraSym(e), GATE_ERA[e]))),
    row('城门现状', ...(Object.keys(status) as GateStatus[]).map(st => item(statusSym(st), status[st]))),
    row('道路网',
      item(sym({ width: '6mm', height: '2.2mm', background: N.inner }), '快速内环（井字形）'),
      item(svg(`<line x1="0" y1="5" x2="10" y2="5" stroke="${N.ring}" stroke-width="1.2" stroke-dasharray="3.5 1 0.8 1"/>`), '绕城公路、绕城高速'),
      item(sym({ width: '6mm', borderTop: `0.5mm dashed ${N.tunnel}` }), '隧道'),
      item(svg(`<circle cx="5" cy="5" r="3.4" fill="var(--box)" stroke="${N.hub}" stroke-width="1.3"/>`), '立交')),
    row('过江通道',
      item(svg(`<rect x="1.6" y="1.6" width="6.8" height="6.8" fill="var(--box)" stroke="${N.bridge}" stroke-width="1.3"/>`), '长江大桥'),
      item(svg(`<path d="M5 1.2 L9 8.6 L1 8.6 Z" fill="var(--box)" stroke="${N.river}" stroke-width="1.3"/>`), '过江隧道')),
    ...(S.crossingList === false ? [] : [el('p', { className: 'lg-note fit', textContent: '全部过江通道：' + (state.data!.hubs ?? []).filter(h => h.kind !== 'hub').map(h => crossingName(h.n)).join('、') + '。图框外或被放大图遮住的只列名。' })]),
    row('其他', item(wallSw, '明城墙'),
      item(sym({ width: '1.6mm', height: '1.6mm', borderRadius: '50%', background: ink }), '地标'),
      item(sym({ width: '4mm', height: '2.4mm', background: theme.water.fill, border: `0.25mm solid ${theme.water.line}` }), '水系'),
      item(sym({ width: '4mm', height: '2.4mm', background: theme.hill.fill, border: `0.25mm solid ${theme.hill.stroke}` }), '山体'),
      item(sym({ width: '5mm', borderTop: `0.3mm dashed ${theme.district.stroke}` }), '区界'),
      item(sym({ width: '5mm', borderTop: `0.45mm solid ${theme.name === 'dark' ? '#8a8f94' : '#8a969c'}`, opacity: '0.7' }), '地铁')),
  );
  const head = el('div', { className: 'lg-label', textContent: '图上编号的路' });
  head.id = 'calloutHead'; head.hidden = true;
  const north = el('div', { className: 'north' });
  north.innerHTML = `<svg width="${paperId === 'a3' ? 12 : 9}" height="${paperId === 'a3' ? 16 : 12}" viewBox="0 0 14 18"><path d="M7 0 L13 17 L7 13 L1 17 Z" fill="currentColor"/><path d="M7 0 L7 13 L1 17 Z" fill="var(--box)" stroke="currentColor" stroke-width="0.8"/></svg>北`;
  side.append(head, el('div', { className: 'callouts fit', id: 'callouts' }),
    el('div', { className: 'lg-foot fit' }, scaleBar(S.overview.scale), north));
  box.append(main, side);
}

/** The main map's scale bar (each inset carries its own in its caption). */
function scaleBar(scale: number): HTMLElement {
  const mmPerKm = 1e6 / scale, km = scale >= 60000 ? 2 : 4;
  const bar = el('div', { className: 'bar' }); bar.style.width = (mmPerKm * km).toFixed(2) + 'mm';
  for (let i = 0; i < km; i++) bar.append(el('b'));
  const ticks = el('div', { className: 'ticks' }); ticks.style.width = bar.style.width;
  for (let i = 0; i <= km; i++) { const t = el('span', { textContent: String(i) }); t.style.left = `${(100 * i) / km}%`; ticks.append(t); }
  return el('div', { className: 'scalebar' }, `主图 1:${scale.toLocaleString('en-US')}（公里）；放大图比例尺见各图左上角`, bar, ticks);
}

function buildCredits(): void {
  $('credits').replaceChildren(
    el('span', {}, el('b', { textContent: '底图' }), ' © OpenStreetMap 贡献者（ODbL），2026 年 11 月。',
      el('b', { textContent: '　考证' }), ' 《首都干路定名图》、南京市地方志办公室、南京城墙网等。'),
    el('span', {}, 'snownamida.github.io/nanjing-roads'),
  );
}
