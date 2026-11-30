import { CAT } from '../config/categories';
import type { LayerId } from '../config/layers';
import { TOURS, type Tour } from '../config/tours';
import { setRoute, type Route } from '../core/router';
import { data, dirty, paths, state } from '../core/state';
import { centreOn, fitAll, fitBox, fitHome, isMobile, ll2w, view, viewport } from '../core/view';
import type { AnyGate, Hub, Road, Station } from '../data/types';
import { isOuterGate } from '../data/types';
import { gateXY } from '../render/gates';
import { showGate } from '../interact/tooltip';
import { $ } from './dom';
import { renderEra, whenHist } from './era';

/** Layer and category state changes that also keep the panel controls in sync. */
export function setLayer(id: LayerId, on: boolean): void {
  state.layerOn[id] = on;
  document.getElementById('layer-' + id)?.setAttribute('aria-pressed', String(on));
  if (id === 'dist') $('eraFold').hidden = !on;
  dirty();
}

export function syncCats(): void {
  $('resetWrap').hidden = state.selected.size === 0;
  for (const id in CAT) {
    const b = document.getElementById('cat-' + id);
    b?.classList.toggle('on', state.selected.has(id));
    b?.classList.toggle('off', state.selected.size > 0 && !state.selected.has(id));
  }
  if (state.selected.size) setRoute({ kind: 'cat', value: [...state.selected] });
  else if (location.hash.startsWith('#cat=')) setRoute({ kind: 'none' });
}

export function runTour(t: Tour): void {
  state.selected.clear(); t.cats.forEach(c => state.selected.add(c));
  t.on?.forEach(id => setLayer(id, true));
  syncCats();
  if (t.box) fitBox(t.box); else fitHome();
  dirty();
}

let flashTimer = 0;
export function flyTo(r: Road): void {
  const [x0, y0, x1, y1] = r.bb, { W, H } = viewport;
  const padL = W >= 1000 ? 380 : 20, padB = isMobile() ? H * 0.5 : 40;
  const s = Math.min(0.4, (W - padL - 60) / Math.max(200, x1 - x0), (H - padB - 80) / Math.max(200, y1 - y0));
  view.s = s; view.x = padL + (W - padL - 20) / 2 - ((x0 + x1) / 2) * s; view.y = 40 + (H - padB - 40) / 2 - ((y0 + y1) / 2) * s;
  state.flashRoad = r; dirty();
  clearTimeout(flashTimer); flashTimer = window.setTimeout(() => { state.flashRoad = null; dirty(); }, 2400);
  setRoute({ kind: 'road', value: r.n });
}

export function flyToGate(g: AnyGate): void {
  if (!g.pos) return;
  if (isOuterGate(g)) setLayer('outer', true); else setLayer('gates', true);
  centreOn(ll2w(g.pos[1], g.pos[0]), 0.25);
  state.hoverGate = g;
  const [x, y] = gateXY(g);
  showGate(g, x, y);
  setRoute({ kind: 'gate', value: g.now });
}

export function flyToHub(h: Hub): void {
  setLayer('hubs', true); centreOn(h.p, 0.14);
  setRoute({ kind: 'hub', value: h.n });
}

export function flyToStation(st: Station): void {
  setLayer('metro', true); setLayer('stations', true); centreOn(st.p, 0.2);
  setRoute({ kind: 'station', value: st.n });
}

/** Open whatever the current URL hash points at. */
export function applyRoute(r: Route): void {
  switch (r.kind) {
    case 'era':
      whenHist(() => {
        if (r.value) { const i = state.hist!.eras.findIndex(e => e.id === r.value); if (i >= 0) state.eraIdx = i; }
        renderEra(); fitAll();
      });
      break;
    case 'cat':
      state.selected.clear(); r.value.filter(c => CAT[c]).forEach(c => state.selected.add(c)); syncCats(); dirty();
      break;
    case 'road': { const x = paths().roads.find(v => v.n === r.value); if (x) flyTo(x); break; }
    case 'gate': {
      const gd = state.gates, g = gd?.gates.find(v => v.now === r.value) ?? gd?.outerGates?.find(v => v.now === r.value);
      if (g) flyToGate(g);
      break;
    }
    case 'hub': { const h = data().hubs?.find(v => v.n === r.value); if (h) flyToHub(h); break; }
    case 'station': { const st = data().stations.find(v => v.n === r.value); if (st) flyToStation(st); break; }
    case 'tour': { const t = TOURS.find(v => v.name === r.value); if (t) { runTour(t); setRoute(r); } break; }
    case 'none': break;
  }
}
