import './print.css';
import { CATS } from '../config/categories';
import { GATE_ERA } from '../config/gates';
import { LAYERS } from '../config/layers';
import { byLineOrder, lineLabel } from '../core/metro';
import { state } from '../core/state';
import { fitBox, layout, view, viewport } from '../core/view';
import { loadAll } from '../data/load';
import { prepare } from '../data/prepare';
import type { GateEra, GateStatus } from '../data/types';
import { canvas, font, renderOpts } from '../render/canvas';
import { draw } from '../render/draw';
import { DARK, LIGHT, setTheme, theme } from '../render/theme';
import { $, el } from '../ui/dom';

/** Print sheet for A4 / A3 landscape, dark or light. URL: print.html?paper=a3&theme=light.
 *  The map is drawn at 300 dpi; `document.body.dataset.ready` turns "1" once it is safe to print. */
interface Paper { w: number; h: number; margin: number; gap: number; map: number; fs: number; cols: number; labelScale: number; box: [number, number, number, number]; roadNames: boolean }
const PAPERS: Record<'a4' | 'a3', Paper> = {
  a4: { w: 297, h: 210, margin: 7, gap: 3, map: 166, fs: 2.15, cols: 2, labelScale: 0.62, box: [118.685, 31.955, 118.9, 32.135], roadNames: false },
  a3: { w: 420, h: 297, margin: 10, gap: 4, map: 240, fs: 2.45, cols: 2, labelScale: 0.78, box: [118.665, 31.945, 118.915, 32.145], roadNames: true },
};
const PRINT_DPI = 300;
const PRINT_LAYERS = new Set(['roads', 'water', 'terrain', 'metro', 'wall', 'gates', 'dist', 'fill', 'labels']);
const MM_PER_PX = 25.4 / 96;

const q = new URLSearchParams(location.search);
const paperId = q.get('paper') === 'a4' ? 'a4' : 'a3';
const paper = PAPERS[paperId];
const T = q.get('theme') === 'dark' ? DARK : LIGHT;
setTheme(T);
document.body.className = T.name;

// page geometry
const root = document.documentElement.style;
root.setProperty('--pw', paper.w + 'mm'); root.setProperty('--ph', paper.h + 'mm');
root.setProperty('--margin', paper.margin + 'mm'); root.setProperty('--gap', paper.gap + 'mm');
root.setProperty('--map', paper.map + 'mm'); root.setProperty('--fs', paper.fs + 'mm'); root.setProperty('--cols', String(paper.cols));
document.head.append(el('style', { textContent: `@page { size: ${paperId.toUpperCase()} landscape; margin: 0 }` }));

for (const l of LAYERS) state.layerOn[l.id] = PRINT_LAYERS.has(l.id);
renderOpts.print = true;
font.scale = paper.labelScale;
layout.inset = 0;

const { map, gates } = loadAll();
Promise.all([map, gates, document.fonts.ready]).then(([d, g]) => {
  state.data = d; state.paths = prepare(d); state.gates = g;
  font.body = getComputedStyle(document.documentElement).getPropertyValue('--f-body');

  const box = $('mapbox').getBoundingClientRect();
  viewport.W = box.width; viewport.H = box.height; viewport.DPR = PRINT_DPI / 96;
  canvas.width = Math.round(box.width * viewport.DPR); canvas.height = Math.round(box.height * viewport.DPR);
  fitBox(paper.box, { padTop: 0, padBottom: 0 });
  draw();

  buildScale();
  buildLegend();
  buildFooter();
  document.body.dataset.ready = '1';
}).catch((err: Error) => { document.body.dataset.ready = 'error'; document.body.prepend(el('pre', { textContent: '加载失败：' + err.message })); });

/** 1:N scale and a scale bar on the map. */
function buildScale(): void {
  const mmPerMetre = view.s * MM_PER_PX;
  const denom = Math.round(1000 / mmPerMetre / 500) * 500;
  const len = [500, 1000, 2000, 5000].find(m => m * mmPerMetre >= 15) ?? 5000;
  const bar = el('i'); bar.style.width = (len * mmPerMetre).toFixed(2) + 'mm';
  $('scale').replaceChildren(`${len >= 1000 ? len / 1000 + ' km' : len + ' m'}`, bar);
  $('meta').replaceChildren(
    `比例尺 1 : ${denom.toLocaleString('en-US')}`, el('br'),
    `${paperId.toUpperCase()} 横向 · ${T.name === 'dark' ? '深色' : '浅色'}版`, el('br'),
    '数据取于 2026-11-30',
  );
}

const sym = (css: Partial<CSSStyleDeclaration>, text = ''): HTMLElement => { const i = el('i', { textContent: text }); Object.assign(i.style, css); return i; };
const line = (c: string, w = 0.7, dash = false): HTMLElement => sym({ width: '5mm', height: '0', borderTop: `${w}mm ${dash ? 'dashed' : 'solid'} ${c}` });
const swatch = (c: string): HTMLElement => sym({ width: '4.5mm', height: '2.6mm', background: c });

function gateSym(era: GateEra, st: GateStatus): HTMLElement {
  const c = theme.gate[st];
  const shape: Partial<CSSStyleDeclaration> = era === 'ming' ? { transform: 'rotate(45deg)', width: '1.8mm', height: '1.8mm' }
    : era === 'late' ? { width: '2mm', height: '2mm' } : { width: '2.2mm', height: '2.2mm', borderRadius: '50%' };
  return sym({ ...shape, background: c.fill ?? 'transparent', border: `0.3mm ${st === 'gone' ? 'dashed' : 'solid'} ${c.stroke}` });
}

function buildLegend(): void {
  const legend = $('legend'), roads = state.paths!.roads;
  for (const g of CATS) {
    const grp = el('section', { className: 'lg-group' }, el('h2', { textContent: g.group }));
    for (const c of g.items) {
      const list = roads.filter(r => r.cat === c.id).sort((a, b) => a.n.localeCompare(b.n, 'zh'));
      const sw = el('span', { className: 'lg-sw' + (c.dash ? ' dash' : '') });
      sw.style.borderTopColor = theme.catColour(c.c);
      const row = el('div', { className: 'lg-cat' }, sw, el('span', { className: 'lg-name', textContent: c.name }), el('span', { className: 'lg-cnt', textContent: `${list.length} 条` }));
      if (paper.roadNames) row.append(el('span', { className: 'lg-roads', textContent: list.map(r => r.n).join('、') }));
      grp.append(row);
    }
    legend.append(grp);
  }

  const gk = el('div', { className: 'lg-key' });
  for (const e of Object.keys(GATE_ERA) as GateEra[]) gk.append(gateSym(e, 'standing'), el('span', { textContent: GATE_ERA[e] }));
  const statusName: Record<GateStatus, string> = { orig: '现存明代原构', standing: '现存（近代改建或新辟）', rebuilt: '拆后复建', gone: '已拆，仅存地名' };
  for (const s of Object.keys(statusName) as GateStatus[]) gk.append(gateSym('late', s), el('span', { textContent: statusName[s] }));
  legend.append(el('section', { className: 'lg-group' }, el('h2', { textContent: '明城墙城门（形状 = 年代，填色 = 现状）' }), gk));

  const bk = el('div', { className: 'lg-key' },
    line(theme.wall.body, 0.9), el('span', { textContent: '明城墙（现存段）' }),
    swatch(theme.water.fill), el('span', { textContent: '水系' }),
    swatch(theme.hill.fill), el('span', { textContent: '山体' }),
    line(theme.runway.body, 1), el('span', { textContent: '大校场机场跑道' }),
    line(theme.district.stroke, 0.3, true), el('span', { textContent: '区界（2013 年至今）' }),
  );
  const chips = el('div', { className: 'lg-chips' });
  for (const m of [...state.data!.metro].sort(byLineOrder)) { const c = el('span', { textContent: lineLabel(m, true) }); c.style.background = m.colour; chips.append(c); }
  bk.append(line(theme.base.major, 0.3), el('span', {}, '地铁（官方线路色）', chips));
  legend.append(el('section', { className: 'lg-group' }, el('h2', { textContent: '底图' }), bk));
}

function buildFooter(): void {
  $('foot').replaceChildren(
    el('b', { textContent: '数据来源 ' }),
    '底图 © OpenStreetMap 贡献者（ODbL），2026-11-30 获取；2002 年前浦口区、江浦县边界 © OpenHistoricalMap（CC0）。',
    '道路分类与考证依据：《首都干路定名图》、南京市地方志办公室、维基百科、南京城墙网等，逐条出处见项目 docs/research/。',
    el('b', { textContent: ' 网页版 ' }), 'snownamida.github.io/nanjing-roads（可悬停查看每条路的考证注记与存疑清单）',
  );
}
