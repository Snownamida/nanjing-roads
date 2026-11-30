import { GATE_ERA, GATE_STATUS, OUTER_GATE_COLOUR, CHECKPOINT_COLOUR } from '../config/gates';
import { HUB_STYLE } from '../config/style';
import { byLineOrder, lineLabel } from '../core/metro';
import { data, state } from '../core/state';
import type { GateEra, GateStatus } from '../data/types';
import { showGate } from '../interact/tooltip';
import { $, el } from './dom';
import { flyToGate } from './nav';

// Symbols are built from style properties, labels via textContent; colours are validated hex/rgba literals.
function sym(css: Partial<CSSStyleDeclaration>, text = ''): HTMLElement {
  const i = el('i', { textContent: text });
  Object.assign(i.style, css);
  return i;
}
const line = (c: string, dash = false, w = 3): HTMLElement => sym({ width: '22px', height: '0', borderTop: `${w}px ${dash ? 'dashed' : 'solid'} ${c}` });
const box = (c: string, round = false): HTMLElement => sym({ width: '9px', height: '9px', border: `2px solid ${c}`, borderRadius: round ? '50%' : '0' });
const tri = (c: string): HTMLElement => sym({ width: '0', height: '0', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: `10px solid ${c}` });
const swatch = (c: string): HTMLElement => sym({ width: '18px', height: '11px', background: c });

/** 图层图例: one row per non-road layer, plus the metro line colours. */
export function buildLayerKey(): void {
  const d = data();
  const rows: [HTMLElement, string][] = [
    [line('rgba(255,228,185,.95)'), '明城墙（现存段）'],
    [line('rgba(77,208,225,.7)', true, 2), '外郭十八门示意连线'],
    [tri(OUTER_GATE_COLOUR), '明外郭城门'],
    [sym({ color: CHECKPOINT_COLOUR, font: '700 13px/1 sans-serif' }, '✕'), '卡子门（清代税卡）'],
    ...(d.rings ?? []).map(r => [line(r.c), r.name] as [HTMLElement, string]),
    [box(HUB_STYLE.hub.colour, true), HUB_STYLE.hub.label],
    [box(HUB_STYLE.bridge.colour), HUB_STYLE.bridge.label],
    [tri(HUB_STYLE.tunnel.colour), HUB_STYLE.tunnel.label],
    [line('rgba(255,120,60,.9)', true), '穿城隧道'],
    [swatch('rgba(20,78,118,.6)'), '水系'],
    [swatch('rgba(42,110,74,.45)'), '山体'],
    [line('rgba(255,196,80,.8)', false, 4), '大校场机场跑道'],
    [sym({ width: '7px', height: '7px', border: '1.5px solid #e6f5fa', borderRadius: '50%' }), '地铁站（放大后显示，悬停看线路）'],
  ];
  const key = $('lkey');
  key.replaceChildren(...rows.flatMap(([s, t]) => [s, el('span', { textContent: t })]));
  const chips = el('div');
  chips.style.lineHeight = '1';
  for (const m of [...d.metro].sort(byLineOrder)) {
    const c = el('span', { textContent: lineLabel(m, true) });
    Object.assign(c.style, { display: 'inline-block', margin: '0 4px 4px 0', padding: '1px 5px', background: m.colour, color: '#000', fontSize: '10.5px', fontWeight: '700' });
    chips.append(c);
  }
  key.append(el('span'), chips);
}

function gateSymbol(era: GateEra, st: GateStatus): HTMLElement {
  const c = GATE_STATUS[st];
  const shape: Partial<CSSStyleDeclaration> = era === 'ming' ? { transform: 'rotate(45deg)', width: '8px', height: '8px' }
    : era === 'late' ? { width: '9px', height: '9px' } : { width: '10px', height: '10px', borderRadius: '50%' };
  return sym({ display: 'inline-block', ...shape, background: c.fill ?? 'transparent', border: `1.5px ${st === 'gone' ? 'dashed' : 'solid'} ${c.stroke}`, marginRight: '6px', verticalAlign: '-1px' });
}

/** 明城墙城门 section: symbol key and one button per gate. */
export function buildGateLegend(): void {
  const gates = state.gates?.gates ?? [];
  const sec = el('div', { className: 'group', id: 'gateLegend' });
  $('legend').append(el('details', { className: 'fold' },
    el('summary', {}, el('b', { textContent: '明城墙城门' }), el('span', { textContent: `${gates.length} 座` })), sec));
  sec.append(el('div', { className: 'crule', textContent: '形状表示年代，填色表示现状。标签写今名，明代原名不同的另起一行注出。' }));
  const key = el('div', { className: 'gkey' });
  for (const e of Object.keys(GATE_ERA) as GateEra[]) key.append(el('span', {}, gateSymbol(e, 'standing'), GATE_ERA[e]));
  for (const s of Object.keys(GATE_STATUS) as GateStatus[]) key.append(el('span', {}, gateSymbol('late', s), GATE_STATUS[s].name));
  sec.append(key);
  for (const e of Object.keys(GATE_ERA) as GateEra[]) {
    sec.append(el('div', { className: 'crule', textContent: GATE_ERA[e] }));
    const row = el('div', { className: 'roads' });
    row.style.display = 'flex'; row.style.paddingLeft = '0';
    for (const g of gates.filter(x => x.era === e)) {
      const b = el('button', { className: 'rn' }, g.now);
      if (g.ming && g.ming !== g.now) { const m = el('span', { textContent: ' ' + g.ming }); m.style.color = 'var(--dim)'; b.append(m); }
      if (!g.pos) { b.title = '位置未核实'; b.style.opacity = '.5'; }
      b.onclick = () => { if (g.pos) flyToGate(g); else { const r = b.getBoundingClientRect(); showGate(g, r.right, r.top); } };
      row.append(b);
    }
    sec.append(row);
  }
}
