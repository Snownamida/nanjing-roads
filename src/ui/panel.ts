import { CATS } from '../config/categories';
import { LAYERS } from '../config/layers';
import { TOURS } from '../config/tours';
import { setRoute } from '../core/router';
import { dirty, paths, state } from '../core/state';
import { fitHome, isMobile, viewport, zoomAt } from '../core/view';
import { $, el } from './dom';
import { flyTo, runTour, setLayer, syncCats } from './nav';

/** Tours, layer chips, the foldable category legend, panel toggle and zoom buttons. */
export function initPanel(): void {
  const tours = $('tours');
  for (const t of TOURS) {
    const b = el('button', { className: 'tour', textContent: t.name });
    b.onclick = () => { runTour(t); setRoute(t.box ? { kind: 'tour', value: t.name } : { kind: 'none' }); };
    tours.append(b);
  }

  const layers = $('layers');
  for (const l of LAYERS) {
    const b = el('button', { className: 'chip', id: 'layer-' + l.id }, el('i'), l.name);
    b.setAttribute('aria-pressed', String(state.layerOn[l.id]));
    b.onclick = () => setLayer(l.id, !state.layerOn[l.id]);
    layers.append(b);
  }

  const legend = $('legend'), roads = paths().roads;
  for (const g of CATS) {
    const nRoads = roads.filter(r => g.items.some(c => c.id === r.cat)).length;
    const sec = el('div', { className: 'group' });
    legend.append(el('details', { className: 'fold' },
      el('summary', {}, el('b', { textContent: g.group }), el('span', { textContent: `${g.items.length} 类 · ${nRoads} 条` })), sec));
    for (const c of g.items) {
      const list = roads.filter(r => r.cat === c.id).sort((a, b) => a.n.localeCompare(b.n, 'zh'));
      const km = list.reduce((t, r) => t + r.len, 0) / 1000;
      const btn = el('button', { className: 'cat', id: 'cat-' + c.id },
        el('span', { className: 'sw' + (c.dash ? ' dash' : '') }),
        el('span', { className: 'cname', textContent: c.name }),
        el('span', { className: 'cnt', textContent: `${list.length} 条 · ${km.toFixed(1)} km` }),
        el('span', { className: 'crule', textContent: c.rule }));
      btn.style.setProperty('--c', c.c);
      btn.onclick = () => { if (state.selected.has(c.id)) state.selected.delete(c.id); else state.selected.add(c.id); syncCats(); dirty(); };
      const chips = el('div', { className: 'roads' });
      chips.style.setProperty('--c', c.c);
      for (const r of list) {
        const rn = el('button', { className: 'rn', textContent: r.n });
        rn.onclick = () => flyTo(r);
        rn.onmouseenter = () => { state.hoverRoad = r; dirty(); };
        rn.onmouseleave = () => { state.hoverRoad = null; dirty(); };
        chips.append(rn);
      }
      sec.append(btn, chips);
    }
  }
  $('reset').onclick = () => { state.selected.clear(); syncCats(); dirty(); };

  const tp = $('togglePanel'), panel = $('panel');
  tp.onclick = () => { const c = panel.classList.toggle('collapsed'); tp.textContent = c ? '展开' : '收起'; tp.setAttribute('aria-expanded', String(!c)); };
  if (isMobile()) tp.click();
  $('zin').onclick = () => zoomAt(1.6, viewport.W / 2, viewport.H / 2);
  $('zout').onclick = () => zoomAt(1 / 1.6, viewport.W / 2, viewport.H / 2);
  $('zhome').onclick = fitHome;
}
