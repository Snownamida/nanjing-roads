import { mergePaths } from '../core/geometry';
import { setRoute } from '../core/router';
import { dirty, state } from '../core/state';
import type { Flat, HistData } from '../data/types';
import { $, el } from './dom';

const waiting: (() => void)[] = [];
/** Run fn once history.json is ready (immediately if it already is). */
export function whenHist(fn: () => void): void { if (state.hist) fn(); else waiting.push(fn); }

/** Era picker in the 区划 section. Geometry in history.json is shared across eras by index. */
export function initEras(p: Promise<HistData>): void {
  p.then(h => {
    const shape = (i: number | Flat): Flat => (typeof i === 'number' ? h.shapes[i] : i);
    for (const e of h.eras) for (const u of e.units) {
      u.path = mergePaths(u.paths.map(shape));
      u.fillPath = mergePaths((u.fill ?? []).map(shape), true);
    }
    state.hist = h; state.eraIdx = h.eras.length - 1;
    const box = $('eraSteps');
    h.eras.forEach((e, i) => {
      const b = el('button', { className: 'era-step', id: 'era-' + e.id }, el('b', { textContent: e.span }), el('span', { textContent: e.title }));
      b.onclick = () => { state.eraIdx = i; renderEra(); setRoute(i === h.eras.length - 1 ? { kind: 'none' } : { kind: 'era', value: e.id }); };
      box.append(b);
    });
    renderEra();
    waiting.splice(0).forEach(f => f());
  }).catch((err: Error) => { $('eraNote').textContent = '区划年代数据加载失败：' + err.message; });
}

export function renderEra(): void {
  const h = state.hist; if (!h) return;
  h.eras.forEach((e, i) => $('era-' + e.id).setAttribute('aria-pressed', String(i === state.eraIdx)));
  $('eraNote').textContent = h.eras[state.eraIdx].note;
  dirty();
}
