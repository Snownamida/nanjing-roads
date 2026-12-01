import { CAT } from '../config/categories';
import { distColor } from '../config/style';
import { catLit, data, paths, state } from '../core/state';
import { onScreen, toScreen, view, viewport, w2ll } from '../core/view';
import { ctx, font, fs, haloText, renderOpts, screenSpace } from './canvas';
import { theme as TH } from './theme';
import { drawGates, drawOuterGates, gateLabels } from './gates';
import { drawHist, histLabels } from './history';
import { createPlacer } from './labels';
import { drawHubs, peakLabels } from './overlays';


/** Redraw everything. Order: districts, water, terrain, base roads, wall, metro, named roads, rings, tunnels, then labels and markers. */
export function draw(): void {
  if (!state.data || !state.paths) return;
  const P = paths(), L = state.layerOn, s = view.s, { W, H, DPR } = viewport;
  screenSpace();
  ctx.fillStyle = TH.bg; ctx.fillRect(0, 0, W, H);
  drawGrid();
  const world = (): void => ctx.setTransform(DPR * s, 0, 0, DPR * s, DPR * view.x, DPR * view.y);
  const px = (v: number): number => v / s;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // districts: the selected era once history.json is in; current OSM boundaries as fallback
  if (L.dist && state.hist) { world(); drawHist(px); }
  else if (L.dist) {
    world();
    ctx.setLineDash([px(6), px(5)]); ctx.strokeStyle = TH.district.stroke; ctx.lineWidth = px(1);
    if (L.fill) for (const d of P.dist) { ctx.fillStyle = distColor(d.name, TH.district.fillAlpha + 0.02); ctx.fill(d.path); }
    for (const d of P.dist) ctx.stroke(d.path);
    ctx.setLineDash([]);
  }
  if (L.water && P.waterPolys.length) {
    world();
    ctx.fillStyle = TH.water.fill; ctx.strokeStyle = TH.water.stroke; ctx.lineWidth = px(1);
    for (const w of P.waterPolys) { ctx.fill(w.path); ctx.stroke(w.path); }
    ctx.strokeStyle = TH.water.line; ctx.lineWidth = px(1.8);
    for (const w of P.waterLines) ctx.stroke(w.path);
  }
  if (L.terrain && (P.hills.length || P.runway.length)) {
    world();
    ctx.fillStyle = TH.hill.fill; ctx.strokeStyle = TH.hill.stroke; ctx.lineWidth = px(1.2);
    for (const h of P.hills) { ctx.fill(h.path); ctx.stroke(h.path); }
    ctx.strokeStyle = TH.runway.body; ctx.lineWidth = px(4.5);
    for (const r of P.runway) ctx.stroke(r);
    ctx.setLineDash([px(6), px(6)]); ctx.strokeStyle = TH.runway.dash; ctx.lineWidth = px(1.2);
    for (const r of P.runway) ctx.stroke(r);
    ctx.setLineDash([]);
  }
  if (L.roads) {
    world();
    const zf = Math.min(1, Math.max(0, (s - 0.03) / 0.12));
    ctx.strokeStyle = TH.base.minor(zf); ctx.lineWidth = px(0.6);
    if (s > 0.04 || renderOpts.print) ctx.stroke(P.base.minor);
    ctx.strokeStyle = TH.base.mid; ctx.lineWidth = px(0.8); ctx.stroke(P.base.mid);
    ctx.strokeStyle = TH.base.major; ctx.lineWidth = px(1.3); ctx.stroke(P.base.major);
  }
  if (L.wall) {
    world();
    ctx.strokeStyle = TH.wall.body; ctx.lineWidth = px(3.2); ctx.stroke(P.wall);
    ctx.strokeStyle = TH.wall.core; ctx.lineWidth = px(1); ctx.stroke(P.wall);
  }
  if (L.metro) drawMetro(world, px);
  if (L.roads) {
    // plain strokes; the hovered or located road is drawn last, thicker, with a dark casing
    world();
    const hot = [];
    for (const r of P.roads) {
      if (r === state.hoverRoad || r === state.flashRoad) { hot.push(r); continue; }
      if (!catLit(r.cat)) continue;
      const c = CAT[r.cat];
      ctx.setLineDash(c.dash ? [px(4), px(3)] : []);
      ctx.strokeStyle = TH.catColour(c.c); ctx.lineWidth = px(2.4); ctx.stroke(r.path);
    }
    ctx.setLineDash([]);
    for (const r of hot) {
      ctx.strokeStyle = TH.casing; ctx.lineWidth = px(7); ctx.stroke(r.path);
      ctx.strokeStyle = TH.catColour(CAT[r.cat].c); ctx.lineWidth = px(4.2); ctx.stroke(r.path);
    }
  }
  if (L.rings && P.rings.length) {
    world();
    for (const rg of P.rings) {
      ctx.strokeStyle = TH.casing; ctx.lineWidth = px(rg.id === 'inner' ? 5.2 : 4.2); ctx.stroke(rg.path);
      ctx.strokeStyle = rg.c; ctx.lineWidth = px(rg.id === 'inner' ? 3 : 2.3); ctx.stroke(rg.path);
    }
  }
  if (L.tunnels && P.tunnels.length) {
    world();
    ctx.setLineDash([px(5), px(4)]); ctx.strokeStyle = TH.tunnel.line; ctx.lineWidth = px(2.6);
    for (const t of P.tunnels) ctx.stroke(t.path);
    ctx.setLineDash([]);
  }

  // ---- labels and markers in screen space, sharing one collision set
  screenSpace();
  const place = createPlacer();
  if (L.dist && state.hist) histLabels(place);
  else if (L.dist) {
    ctx.font = `600 ${fs(13)}px ${font.body}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const d of P.dist) {
      const [x, y] = toScreen(d.label), t = d.name.split('').join(' ');
      if (place(x, y, ctx.measureText(t).width, 16)) { ctx.fillStyle = TH.district.label; ctx.fillText(t, x, y); }
    }
  }
  if (L.gates && state.gates) gateLabels(place);
  if (L.roads && L.labels && (s > 0.07 || renderOpts.print)) {
    ctx.font = `600 ${fs(12)}px ${font.body}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const r of P.roads) {
      if (!catLit(r.cat) && r !== state.hoverRoad) continue;
      if (r.len * s < 60 * font.scale) continue;
      const f = r.longest, mid = Math.floor(f.length / 4) * 2;
      const [x, y] = toScreen([f[mid], f[mid + 1]]);
      if (place(x, y, ctx.measureText(r.n).width, 15)) haloText(r.n, x, y, TH.catColour(CAT[r.cat].c));
    }
  }
  if (L.metro && L.stations && s > 0.12) {
    ctx.font = `400 ${fs(11)}px ${font.body}`; ctx.textAlign = 'left';
    for (const st of data().stations) {
      const [sx, y] = toScreen(st.p), x = sx + 6, w = ctx.measureText(st.n).width;
      if (place(x + w / 2, y, w, 13)) haloText(st.n, x, y, TH.station.label);
    }
    ctx.textAlign = 'center';
  }
  if (L.gates && state.gates) drawGates();
  if (L.outer && state.gates) drawOuterGates();
  if (L.hubs) drawHubs(place);
  if (L.terrain && (s > 0.03 || renderOpts.print)) peakLabels(place);
  if (L.tunnels && s > 0.04) {
    ctx.font = `600 ${fs(11)}px ${font.body}`; ctx.textAlign = 'center';
    for (const t of P.tunnels) {
      if (!t.p || t.p.length < 2) continue;
      const mid = Math.floor(t.p.length / 4) * 2, [x, y] = toScreen([t.p[mid], t.p[mid + 1]]);
      if (place(x, y, ctx.measureText(t.n).width, 14)) haloText(t.n, x, y, TH.tunnel.label);
    }
  }
  if (!renderOpts.print) hud();
}

/** Metro under the named roads: official colours, thin and muted; full strength when the road layer is off. */
function drawMetro(world: () => void, px: (v: number) => number): void {
  const P = paths(), s = view.s;
  world();
  const focus = !state.layerOn.roads, a = focus ? 0.95 : state.selected.size ? 0.22 : 0.42;
  for (const m of P.metro) {
    ctx.strokeStyle = m.colour;
    if (focus) { ctx.globalAlpha = 0.3; ctx.lineWidth = px(7); ctx.stroke(m.path); }
    ctx.globalAlpha = a; ctx.lineWidth = px(m.kind === 'light_rail' ? 1.2 : focus ? 2.6 : 1.8);
    ctx.setLineDash(m.kind === 'light_rail' ? [px(3), px(3)] : []); ctx.stroke(m.path); ctx.setLineDash([]);
  }
  ctx.globalAlpha = 1;
  if (s > 0.09) {
    screenSpace();
    ctx.strokeStyle = TH.station.ring; ctx.fillStyle = TH.station.fill; ctx.lineWidth = 1.2;
    for (const st of data().stations) {
      const p = toScreen(st.p); if (!onScreen(p, 10)) continue;
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.6, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
}

/** 1 km survey grid (5 km when zoomed out); every 5 km line brighter. */
function drawGrid(): void {
  const { W, H } = viewport, step = view.s > 0.06 ? 1000 : 5000;
  const x0 = Math.floor(-view.x / view.s / step) * step, x1 = (W - view.x) / view.s;
  const y0 = Math.floor(-view.y / view.s / step) * step, y1 = (H - view.y) / view.s;
  const col = (v: number): string => (Math.round(v / step) * step) % 5000 === 0 ? TH.grid[0] : TH.grid[1];
  ctx.lineWidth = 1;
  for (let x = x0; x <= x1; x += step) { const X = Math.round(x * view.s + view.x) + 0.5; ctx.strokeStyle = col(x); ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, H); ctx.stroke(); }
  for (let y = y0; y <= y1; y += step) { const Y = Math.round(y * view.s + view.y) + 0.5; ctx.strokeStyle = col(y); ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(W, Y); ctx.stroke(); }
}

const NICE_SCALES = [100, 200, 500, 1000, 2000, 5000, 10000];
/** Scale bar, pointer coordinates, zoom and the active filter. */
function hud(): void {
  const m = NICE_SCALES.find(v => v * view.s >= 70) ?? 10000;
  const lbl = m >= 1000 ? `${m / 1000} km` : `${m} m`;
  let coord = '';
  if (state.mouse) { const [lon, lat] = w2ll((state.mouse[0] - view.x) / view.s, (state.mouse[1] - view.y) / view.s); coord = `${lat.toFixed(4)}°N ${lon.toFixed(4)}°E<br>`; }
  (document.getElementById('hudBr') as HTMLElement).innerHTML = `${coord}<span class="scalebar" style="width:${Math.round(m * view.s)}px"></span><br>${lbl}`;
  const lit = state.selected.size ? [...state.selected].map(c => CAT[c].name).join(' / ') : '全部分类';
  (document.getElementById('hudTr') as HTMLElement).innerHTML = `ZOOM ${(view.s * 1000).toFixed(0)} px/km<br>${lit}`;
}
