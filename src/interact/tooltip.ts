import { CAT } from '../config/categories';
import { CHECKPOINT_COLOUR, GATE_ERA, GATE_STATUS, OUTER_GATE_COLOUR } from '../config/gates';
import { HUB_STYLE } from '../config/style';
import { byLineOrder, lineLabel } from '../core/metro';
import { viewport } from '../core/view';
import { isOuterGate, type AnyGate, type Hub, type MetroLine, type Ring, type Road, type Station } from '../data/types';
import type { Background } from './hit';
import { stationLines } from './hit';

// All strings below come from data that was sanitised at load (see data/sanitize.ts).
const tip = document.getElementById('tip') as HTMLElement;

export function hideTip(): void { tip.hidden = true; }

function show(html: string, colour: string, x: number, y: number): void {
  tip.style.setProperty('--tc', colour);
  tip.innerHTML = html;
  tip.hidden = false;
  const { W, H } = viewport;
  tip.style.left = Math.min(W - tip.offsetWidth - 10, x + 14) + 'px';
  tip.style.top = Math.min(H - tip.offsetHeight - 10, Math.max(10, y + 14)) + 'px';
}

const card = (kind: string, name: string, ...rows: string[]): string =>
  `<div class="tc">${kind}</div><div class="tn">${name}</div>${rows.join('')}`;
const row = (t: string, strong = false): string => (t ? `<div class="tr2"${strong ? ' style="color:var(--fg)"' : ''}>${t}</div>` : '');

export function showRoad(r: Road, x: number, y: number): void {
  const c = CAT[r.cat];
  show(card(c.name, r.n, row(r.note ?? '', true), row(c.rule)), c.c, x, y);
}

export const gateColour = (g: AnyGate): string =>
  isOuterGate(g) ? (g.kind === 'checkpoint' ? CHECKPOINT_COLOUR : OUTER_GATE_COLOUR) : GATE_STATUS[g.status].stroke;

export function gateCard(g: AnyGate): string {
  if (isOuterGate(g)) return card(g.kind === 'checkpoint' ? '清代税卡（非城门）' : '明外郭 · 外十八门', g.now, row(g.note));
  const st = GATE_STATUS[g.status];
  const title = g.now + (g.ming && g.ming !== g.now ? `<span style="font-size:12px;color:var(--dim);font-weight:400"> 明代原名 ${g.ming}</span>` : '');
  return card(`${GATE_ERA[g.era]} · ${st.name}`, title,
    row('名称：' + g.names.join('；')), row('开辟：' + g.opened), row('现状：' + g.statusNote),
    g.approx ? row('位置：城门已拆，按同名地物大致标出') : '', g.pos ? '' : row('位置：未核实，暂不在图上标出'));
}
export function showGate(g: AnyGate, x: number, y: number): void { show(gateCard(g), gateColour(g), x, y); }

export function showHub(h: Hub, x: number, y: number): void {
  const st = HUB_STYLE[h.kind];
  show(card(st.label, h.n, row(h.note)), st.colour, x, y);
}

const badge = (m: MetroLine): string =>
  `<span style="display:inline-block;margin:2px 4px 0 0;padding:1px 6px;border-radius:2px;background:${m.colour};color:#000;font-weight:700;font-size:11px">${lineLabel(m)}</span>`;
export function showStation(st: Station, x: number, y: number): void {
  const ls = [...stationLines(st)].sort(byLineOrder);
  show(card('地铁站' + (ls.length > 1 ? ' · 换乘' : ''), st.n, `<div>${ls.map(badge).join('')}</div>`), ls[0]?.colour ?? '#dfe9ec', x, y);
}

export function showRing(rg: Ring, x: number, y: number): void { show(card('城市环线', rg.name, row(rg.note)), rg.c, x, y); }
export function showBackground(b: Background, x: number, y: number): void { show(card(b.kind, b.n, row(b.note)), b.c, x, y); }
