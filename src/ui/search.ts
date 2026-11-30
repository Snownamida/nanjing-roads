import { CAT } from '../config/categories';
import { HUB_STYLE } from '../config/style';
import { data, paths, state } from '../core/state';
import { viewport } from '../core/view';
import { showRoad } from '../interact/tooltip';
import { $, el } from './dom';
import { flyTo, flyToGate, flyToHub, flyToStation, syncCats } from './nav';

interface Hit { label: string; sub: string; go: () => void }
const MAX_RESULTS = 12;

/** Full-text search over road names and notes, gates, interchanges/crossings and metro stations. */
export function search(q: string): Hit[] {
  const hits: Hit[] = [], has = (t: string): boolean => t.toLowerCase().includes(q);
  for (const r of paths().roads) {
    if (has(`${r.n} ${r.note ?? ''} ${CAT[r.cat].name}`)) hits.push({ label: r.n, sub: CAT[r.cat].name, go: () => {
      if (state.selected.size && !state.selected.has(r.cat)) { state.selected.add(r.cat); syncCats(); }
      flyTo(r); state.hoverRoad = r; showRoad(r, viewport.W / 2, viewport.H / 2);
    } });
    if (hits.length >= 16) break;
  }
  for (const g of state.gates?.gates ?? []) if (has(`${g.now} ${g.ming ?? ''} ${g.names.join(' ')} ${g.statusNote}`)) hits.push({ label: g.now, sub: '京城城门', go: () => flyToGate(g) });
  for (const g of state.gates?.outerGates ?? []) if (has(`${g.now} ${g.note}`)) hits.push({ label: g.now, sub: g.kind === 'checkpoint' ? '清代税卡' : '明外郭门', go: () => flyToGate(g) });
  for (const h of data().hubs ?? []) if (has(`${h.n} ${h.note}`)) hits.push({ label: h.n, sub: HUB_STYLE[h.kind].search, go: () => flyToHub(h) });
  for (const st of data().stations) if (has(st.n)) hits.push({ label: st.n, sub: '地铁站' + (st.l?.length ? ' · ' + st.l.join('/') : ''), go: () => flyToStation(st) });
  return hits;
}

export function initSearch(): void {
  const inp = $<HTMLInputElement>('search'), res = $('searchRes');
  inp.addEventListener('input', () => {
    const q = inp.value.trim().toLowerCase();
    res.replaceChildren();
    if (!q) { res.hidden = true; return; }
    const hits = search(q);
    if (!hits.length) res.append(el('div', { className: 'crule', textContent: '无匹配结果' }));
    for (const h of hits.slice(0, MAX_RESULTS)) {
      const b = el('button', { className: 'sitem' }, el('b', { textContent: h.label }), el('span', { textContent: h.sub }));
      b.onclick = () => { h.go(); res.hidden = true; };
      res.append(b);
    }
    res.hidden = false;
  });
}
