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
import { drawCallouts, lineColour, placeLeaders, renderMap, type Callout, type Landmark, type MapResult, type ManualLabel, type PrintStyle, type Target } from './render';

/** Two hand-tuned sheets. URL: print.html?paper=a3|a4&theme=light|dark. `body.dataset.ready` = "1" when printable.
 *  Every position here is chosen by eye for that paper; the map is drawn at a round scale around a fixed centre. */
type Box = Partial<Record<'left' | 'top' | 'right' | 'bottom' | 'width' | 'height', number>>;
interface Sheet {
  w: number; h: number; margin: number; credits: number;
  scale: number; centre: [number, number];
  style: PrintStyle; css: Record<string, string>;
  title: Box; legend: Box; calloutBox?: Box; how: string; howNumbers: string;
  legendCols: number[][];   // which CATS groups go in which legend column, balanced by hand
  inset: { box: Box; scale: number; area: [number, number, number, number] };   // area = [w, s, e, n]
  manual: ManualLabel[];
}
const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif SC", serif';
const OLD_SOUTH: [number, number, number, number] = [118.7635, 32.0088, 118.8025, 32.0428];

const LANDMARKS: Landmark[] = [
  { name: '新街口', lon: 118.7789, lat: 32.0438 }, { name: '鼓楼', lon: 118.7770, lat: 32.0626 }, { name: '夫子庙', lon: 118.7836, lat: 32.0227 },
  { name: '总统府', lon: 118.7923, lat: 32.0462 }, { name: '鸡鸣寺', lon: 118.7903, lat: 32.0612 }, { name: '南京站', lon: 118.7913, lat: 32.0890 },
  { name: '明孝陵', lon: 118.8347, lat: 32.0621 }, { name: '中山陵', lon: 118.8484, lat: 32.0614 }, { name: '南京博物院', lon: 118.8193, lat: 32.0430 },
  { name: '阅江楼', lon: 118.7413, lat: 32.0961 },
];
// hand-placed names (positions picked by eye on the sheet)
const COMMON: ManualLabel[] = [
  { text: '鼓楼区', lon: 118.752, lat: 32.075, kind: 'district' },
  { text: '玄武区', lon: 118.812, lat: 32.089, kind: 'district' },
  { text: '秦淮区', lon: 118.800, lat: 32.006, kind: 'district' },
  { text: '建邺区', lon: 118.698, lat: 32.025, kind: 'district' },
  { text: '雨花台区', lon: 118.762, lat: 31.983, kind: 'district' },
  { text: '浦口区', lon: 118.700, lat: 32.0975, kind: 'district' },   // A3: the strip of Pukou above the title box
  { text: '河西中南部：横街江河，纵路名山（顺长江偏转约35°）', lon: 118.704, lat: 31.9835, kind: 'group' },
  { text: '清凉山', lon: 118.7558, lat: 32.0538, kind: 'hill', gap: 0.15 },
  { text: '狮子山', lon: 118.7465, lat: 32.0915, kind: 'hill', gap: 0.15 },
  { text: '九华山', lon: 118.8022, lat: 32.0640, kind: 'hill', gap: 0.15 },
  { text: '富贵山', lon: 118.8152, lat: 32.0608, kind: 'hill', gap: 0.15 },
  { text: '紫金山', lon: 118.819, lat: 32.0695, kind: 'hill', gap: 0.25 },   // its western slope, left of the inset
  { text: '玄武湖', lon: 118.7965, lat: 32.0745, kind: 'water', gap: 0.5, scale: 1.35 },
  { text: '莫愁湖', lon: 118.7612, lat: 32.0372, kind: 'water', gap: 0.1 },
];

const YANGTZE = (lon: number, lat: number): ManualLabel => ({ text: '长江', lon, lat, kind: 'water', angle: 129, gap: 1.6, scale: 2 });
const SHEETS: Record<'a3' | 'a4', Sheet> = {
  a3: {
    w: 420, h: 297, margin: 12, credits: 7, scale: 50000, centre: [118.789, 32.041],
    style: { arterialPt: 7.2, roadPt: 6.6, lanePt: 6.2, gatePt: 7, landmarkPt: 6.8, waterPt: 8.5, districtPt: 15, groupPt: 7.6, line: 1, sans: SANS, serif: SERIF },
    css: { '--h1': '30pt', '--lede': '11pt', '--small': '7pt', '--tiny': '6.3pt', '--how': '8.2pt', '--credit': '7pt' },
    title: { left: 4, top: 28, width: 96 }, legend: { right: 4, bottom: 4 }, legendCols: [[0, 1], [2, 3, 4], [5, 6]],
    inset: { box: { right: 4, top: 4, height: 124 }, scale: 25000, area: OLD_SOUTH },
    how: '1930 年《首都干路定名图》：城北多用省名，城中用大城市名，城南一部分用南京古称；颐和路一带取全国名山胜迹；河西中南部路网顺长江偏转约 35°，横街江河、纵路名山；老城南多明清坊巷，另见右上放大图。街巷太密处，路名写在一旁，用细线连到路上。',
    howNumbers: '个别放不下名字的路标了数字，见图例下方。',
    manual: [YANGTZE(118.705, 32.046), ...COMMON],
  },
  a4: {
    w: 297, h: 210, margin: 10, credits: 6, scale: 70000, centre: [118.774, 32.041],
    style: { arterialPt: 6.4, roadPt: 6, lanePt: 6, gatePt: 6.2, landmarkPt: 6.2, waterPt: 7.4, districtPt: 11, groupPt: 6.6, line: 0.85, sans: SANS, serif: SERIF },
    css: { '--h1': '20pt', '--lede': '8pt', '--small': '6pt', '--tiny': '6pt', '--how': '6.1pt', '--credit': '6pt', '--cow': '16mm' },
    title: { left: 3, top: 3, width: 76 }, legend: { right: 3, bottom: 3 }, legendCols: [[0, 1, 2, 3], [4, 5, 6]],
    calloutBox: { left: 3, top: 43, width: 42 },
    inset: { box: { right: 3, top: 3, height: 92 }, scale: 35000, area: OLD_SOUTH },
    how: '1930 年定名：城北多用省名，城中用大城市名，城南一部分用古称；颐和路取名山胜迹；河西顺江偏转约 35°，横街江河、纵路名山；老城南坊巷见右上放大图；太密处路名用细线引出。',
    howNumbers: '标数字的路见左表。',
    manual: [YANGTZE(118.684, 32.004), ...COMMON.filter(m => m.kind !== 'group').map(m => m.text === '玄武区' ? { ...m, lon: 118.7995, lat: 32.0838 } : m.text === '玄武湖' ? { ...m, lat: 32.0715 } : m)].filter(m => m.text !== '浦口区' && m.text !== '紫金山'),   // on A4 the visible bit of Pukou sits under the title and number boxes, and the slope of Zijin Shan under the inset
  },
};
const PRINT_DPI = 300, MM_PER_PX = 25.4 / 96;
const pxPerMetre = (scale: number): number => 1000 / scale / MM_PER_PX;

// print themes: the dark sheet uses a deep slate ink instead of pure black (less ink, softer); runway neutral grey
const INK = '#17212b';
const PRINT_DARK: Theme = { ...DARK, bg: INK, halo: INK, markerFill: INK,
  water: { fill: 'rgba(36, 118, 174, 0.48)', stroke: 'rgba(84, 188, 240, 0.52)', line: 'rgba(88, 196, 245, 0.68)' },
  hill: { ...DARK.hill, fill: 'rgba(64, 152, 102, 0.30)' },
  district: { ...DARK.district, stroke: 'rgba(92, 168, 186, 0.62)', label: 'rgba(175, 222, 235, 0.72)' },
  base: { minor: () => 'rgba(70,120,135,.16)', mid: 'rgba(80,140,158,.3)', major: 'rgba(110,170,188,.4)' }, runway: { body: 'rgba(150,165,175,.45)', dash: INK }, wall: { ...DARK.wall, core: INK } };
const PRINT_LIGHT: Theme = { ...LIGHT,
  water: { fill: 'rgba(105, 168, 214, 0.40)', stroke: 'rgba(56, 126, 178, 0.55)', line: 'rgba(42, 114, 172, 0.72)' },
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
$('how').textContent = S.how;
if (S.calloutBox) { $('calloutBox').hidden = false; place($('calloutBox'), S.calloutBox); }
place($('titleBox'), S.title); place($('legendBox'), S.legend); place($('insetBox'), S.inset.box);
{
  const bar = el('i', { className: 'cap-bar' }); bar.style.width = (500 * 1000 / S.inset.scale).toFixed(2) + 'mm';
  $('insetCap').append('老城南放大图', el('span', { textContent: `1:${S.inset.scale.toLocaleString('en-US')}（主图的 ${(S.scale / S.inset.scale).toFixed(1).replace(/\.0$/, '')} 倍）` }), bar, el('span', { textContent: '500 米' }));
}

/** Size a canvas to its box at 300 dpi and return a render target centred on lon/lat at the given scale. */
function target(canvas: HTMLCanvasElement, box: DOMRect, scale: number, centre: [number, number]): Target {
  const DPR = PRINT_DPI / 96, s = pxPerMetre(scale);
  canvas.width = Math.round(box.width * DPR); canvas.height = Math.round(box.height * DPR);
  const [cx, cy] = ll2w(centre[0], centre[1]);
  return { g: canvas.getContext('2d')!, W: box.width, H: box.height, DPR, s, x: box.width / 2 - cx * s, y: box.height / 2 - cy * s };
}
const relRect = (id: string, frame: DOMRect, pad = 1.5): [number, number, number, number] => {
  const r = $(id).getBoundingClientRect();
  return [r.left - frame.left - pad, r.top - frame.top - pad, r.right - frame.left + pad, r.bottom - frame.top + pad];
};

const { map, gates } = loadAll();
Promise.all([map, gates, document.fonts.ready]).then(([d, g]) => {
  state.data = d; state.paths = prepare(d); state.gates = g;
  buildLegend();
  buildCredits();
  // the legend is as wide as its content; the inset above it takes the same width so the right column is one block
  $('insetBox').style.width = $('legendBox').offsetWidth + 'px';
  const frame = $('frame').getBoundingClientRect();

  // 1) the inset first: whatever it names needs no number on the main map
  const ib = $('insetBox').getBoundingClientRect(), [w, s, e, n] = S.inset.area;
  const inset = target($<HTMLCanvasElement>('insetMap'), ib, S.inset.scale, [(w + e) / 2, (s + n) / 2]);
  const insetOcc = new Occupancy();
  const cap = $('insetCap').getBoundingClientRect();
  insetOcc.addRect(cap.left - ib.left - 1, cap.top - ib.top - 1, cap.right - ib.left + 1, cap.bottom - ib.top + 4);
  // what the inset actually shows, outlined on the main map
  const [lw, ln] = w2ll(-inset.x / inset.s, -inset.y / inset.s), [le, ls] = w2ll((inset.W - inset.x) / inset.s, (inset.H - inset.y) / inset.s);
  const covered: [number, number, number, number] = [lw, ls, le, ln];
  const insetRes = renderMap(inset, S.style, insetOcc, { manual: [], landmarks: LANDMARKS });

  // 2) the main map, with the overlay boxes blocked out, then 3) numbers for roads named on neither map.
  // The number list lives in a box on the map, so its size feeds back: draw, fill the list, and redraw against the
  // boxes' real size until the list stops growing.
  const main = target($<HTMLCanvasElement>('map'), frame, S.scale, S.centre);
  const list = $('callouts');
  let mainRes: MapResult, left: Road[], callouts: Callout[] = [], lastH = -1, leaders = 0, hidden = 0;
  for (let pass = 0; pass < 4; pass++) {
    const occ = new Occupancy();
    for (const id of ['titleBox', 'legendBox', 'insetBox', ...(S.calloutBox && !$('calloutBox').hidden ? ['calloutBox'] : [])]) occ.addRect(...relRect(id, frame));
    mainRes = renderMap(main, S.style, occ, { manual: S.manual, landmarks: LANDMARKS, outline: covered, namedInInset: insetRes.placed });
    // a road hidden entirely under the boxes is not on the map at all: it needs neither a name nor a number
    const boxes = ['titleBox', 'legendBox', 'insetBox', ...(S.calloutBox && !$('calloutBox').hidden ? ['calloutBox'] : [])].map(id => relRect(id, frame, 0));
    const seen = (r: Road): boolean => r.flats.some(f => { for (let i = 0; i < f.length; i += 2) {
      const x = f[i] * main.s + main.x, y = f[i + 1] * main.s + main.y;
      if (x > 0 && y > 0 && x < main.W && y < main.H && !boxes.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) return true;
    } return false; });
    left = mainRes.unplaced.filter(r => !insetRes.placed.has(r.n) && seen(r));
    hidden = mainRes.unplaced.filter(r => !insetRes.placed.has(r.n) && !seen(r)).length;
    // names that fit nowhere on the road go beside it with a leader line; only what still has no room gets a number
    const stillLeft = placeLeaders(main, placeLeaders(main, left, S.style, occ), S.style, occ, true);
    leaders = left.length - stillLeft.length;
    callouts = drawCallouts(main, stillLeft, S.style, occ);
    list.replaceChildren(...callouts.map(c => { const b = el('b', { textContent: String(c.k) }); b.style.color = c.colour; return el('span', {}, b, c.name); }));
    $('calloutHead').hidden = !callouts.length;
    if (S.calloutBox) $('calloutBox').hidden = !callouts.length;   // no numbers, no number box
    $('how').textContent = S.how + (callouts.length ? S.howNumbers : '');
    const h = list.offsetHeight;
    if (h <= lastH) break;
    lastH = h;
  }
  const total = mainRes!.placed.size + mainRes!.unplaced.length;
  (window as unknown as { labelReport: unknown }).labelReport = {
    placed: total - callouts.length - hidden, total: total - hidden, leaders, missing: callouts.map(c => c.name),
    numbered: callouts.length, inset: insetRes.placed.size,
  };
  document.body.dataset.ready = '1';
}).catch((err: Error) => { document.body.dataset.ready = 'error'; document.body.prepend(el('pre', { textContent: '加载失败：' + err.message })); });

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
  const roads = state.paths!.roads, box = $('legendBox');
  box.append(el('div', { className: 'lg-title', textContent: '路名的来历' }));
  // columns hug their content: swatch | name | count, each column only as wide as its longest name
  const cols = el('div', { className: 'lg-cols' });
  for (const groupIdx of S.legendCols) {
    const col = el('div', { className: 'lg-col' });
    for (const gi of groupIdx) {
      const g = CATS[gi];
      col.append(el('h3', { textContent: g.group.replace(/ · /g, '·') }));
      for (const c of g.items) {
        const sw = el('span', { className: 'lg-sw' + (c.dash ? ' dash' : '') });
        sw.style.borderTopColor = lineColour(c);
        col.append(sw, el('span', { textContent: c.name.replace(/ · /g, '·') }), el('span', { className: 'lg-n', textContent: `${roads.filter(r => r.cat === c.id).length} 条` }));
      }
    }
    cols.append(col);
  }
  box.append(cols, el('p', { className: 'lg-note fit', textContent: '实线为街道；虚线为支路及巷、营、坊等小街巷。' }), el('div', { className: 'lg-sep' }));

  const gates = el('div', { className: 'lg-row fit' }, el('span', { className: 'lg-label', textContent: '城门年代' }));
  for (const e of Object.keys(GATE_ERA) as GateEra[]) gates.append(el('span', {}, eraSym(e), GATE_ERA[e]));
  const status: Record<GateStatus, string> = { orig: '明代原构', standing: '现存（近现代）', rebuilt: '复建', gone: '已拆' };
  const sts = el('div', { className: 'lg-row fit' }, el('span', { className: 'lg-label', textContent: '城门现状' }));
  for (const s of Object.keys(status) as GateStatus[]) sts.append(el('span', {}, statusSym(s), status[s]));
  box.append(gates, sts);

  const ink = theme.name === 'dark' ? '#f2f6f7' : '#111a1e';
  const wallSw = sym({ width: '5mm', height: '0.25mm', background: theme.wall.core, borderTop: `0.3mm solid ${theme.wall.body}`, borderBottom: `0.3mm solid ${theme.wall.body}` });
  const base = el('div', { className: 'lg-row fit' },
    el('span', {}, wallSw, '明城墙'),
    el('span', {}, sym({ width: '1.6mm', height: '1.6mm', borderRadius: '50%', background: ink }), '地标'),
    el('span', {}, sym({ width: '4mm', height: '2.4mm', background: theme.water.fill, border: `0.25mm solid ${theme.water.line}` }), '水系'),
    el('span', {}, sym({ width: '4mm', height: '2.4mm', background: theme.hill.fill, border: `0.25mm solid ${theme.hill.stroke}` }), '山体'),
    el('span', {}, sym({ width: '5mm', borderTop: `0.3mm dashed ${theme.district.stroke}` }), '区界'),
    el('span', {}, sym({ width: '5mm', borderTop: `0.45mm solid ${theme.name === 'dark' ? '#64748b' : '#8a969c'}`, opacity: '0.7' }), '地铁'),
  );
  box.append(el('div', { className: 'lg-sep' }), base);

  const head = el('div', {}, el('div', { className: 'lg-sep' }), el('div', { className: 'lg-label', textContent: '图上编号的路' }));
  head.id = 'calloutHead'; head.hidden = true;
  (S.calloutBox ? $('calloutBox') : box).append(head, el('div', { className: 'callouts fit', id: 'callouts' }));
  if (S.calloutBox) head.firstElementChild!.remove();

  const mmPerKm = 1e6 / S.scale, km = S.scale >= 60000 ? 4 : 5;
  const bar = el('div', { className: 'bar' }); bar.style.width = (mmPerKm * km).toFixed(2) + 'mm';
  for (let i = 0; i < km; i++) bar.append(el('b'));
  const ticks = el('div', { className: 'ticks' }); ticks.style.width = bar.style.width;
  for (let i = 0; i <= km; i++) { const t = el('span', { textContent: String(i) }); t.style.left = `${(100 * i) / km}%`; ticks.append(t); }
  const scale = el('div', { className: 'scalebar' }, `比例尺 1:${S.scale.toLocaleString('en-US')}（单位：公里）`, bar, ticks);
  const north = el('div', { className: 'north' });
  north.innerHTML = `<svg width="${paperId === 'a3' ? 13 : 10}" height="${paperId === 'a3' ? 17 : 13}" viewBox="0 0 14 18"><path d="M7 0 L13 17 L7 13 L1 17 Z" fill="currentColor"/><path d="M7 0 L7 13 L1 17 Z" fill="var(--box)" stroke="currentColor" stroke-width="0.8"/></svg>北`;
  box.append(el('div', { className: 'lg-foot fit' }, scale, north));
}

function buildCredits(): void {
  $('credits').replaceChildren(
    el('span', {}, el('b', { textContent: '底图' }), ' © OpenStreetMap 贡献者（ODbL），2026 年 11 月。',
      el('b', { textContent: '　考证' }), ' 《首都干路定名图》、南京市地方志办公室、南京城墙网等。'),
    el('span', {}, 'snownamida.github.io/nanjing-roads'),
  );
}
