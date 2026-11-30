import { isDoubtful } from '../core/doubt';
import { data, paths, state } from '../core/state';
import { $, el } from './dom';
import { flyTo, flyToGate, flyToHub } from './nav';


interface Item { n: string; t: string; go?: () => void }

/** 存疑清单: every note that carries a hedge word, click to locate. */
export function buildDoubts(): void {
  const d = data(), items: Item[] = [];
  for (const r of paths().roads) if (isDoubtful(r.note)) items.push({ n: r.n, t: r.note, go: () => flyTo(r) });
  for (const g of state.gates?.gates ?? []) {
    const t = [g.opened, ...g.names, g.statusNote].filter(isDoubtful).join('；');
    if (t || g.approx || !g.pos) items.push({ n: g.now + '（城门）', t: t || (g.pos ? '位置按同名地物大致标出' : '位置未核实'), go: g.pos ? () => flyToGate(g) : undefined });
  }
  for (const g of state.gates?.outerGates ?? []) if (isDoubtful(g.note)) items.push({ n: g.now + '（外郭）', t: g.note, go: () => flyToGate(g) });
  for (const h of d.hubs ?? []) if (isDoubtful(h.note)) items.push({ n: h.n, t: h.note, go: () => flyToHub(h) });
  for (const [n, t] of Object.entries({ ...d.waterNotes, ...d.terrain?.hillNotes })) if (isDoubtful(t)) items.push({ n, t });
  $('doubtCount').textContent = `${items.length} 条`;
  $('doubts').replaceChildren(...items.map(it => {
    const b = el('button', {}, el('b', { textContent: it.n }), it.t);
    if (it.go) b.onclick = it.go;
    return b;
  }));
}
