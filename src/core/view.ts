import type { Pt } from '../data/types';
import { data, dirty } from './state';

/** Canvas size in CSS px, device-pixel ratio, and the world→screen transform: screen = world · s + (x, y). */
export const viewport = { W: 0, H: 0, DPR: 1 };
export const view = { s: 0.05, x: 0, y: 0 };

export const MIN_SCALE = 0.006, MAX_SCALE = 2;
export const isMobile = (): boolean => viewport.W <= 720;
/** Width covered by the side panel on wide screens (`layout.inset` overrides it, e.g. 0 on the print page). */
export const layout = { inset: null as number | null };
export const panelInset = (): number => layout.inset ?? (viewport.W >= 1000 ? 380 : 16);

export function ll2w(lon: number, lat: number): Pt {
  const d = data();
  return [(lon - d.origin[0]) * d.k[0], -(lat - d.origin[1]) * d.k[1]];
}
export function w2ll(x: number, y: number): Pt {
  const d = data();
  return [d.origin[0] + x / d.k[0], d.origin[1] - y / d.k[1]];
}
export const toScreen = (p: Pt): Pt => [p[0] * view.s + view.x, p[1] * view.s + view.y];
export const toWorld = (sx: number, sy: number): Pt => [(sx - view.x) / view.s, (sy - view.y) / view.s];
export const onScreen = ([x, y]: Pt, pad = 20): boolean => x > -pad && y > -pad && x < viewport.W + pad && y < viewport.H + pad;

/** Frame a lon/lat box [w, s, e, n] in the free part of the screen. */
export function fitBox(b: [number, number, number, number], opts: { minScale?: number; padTop?: number; padBottom?: number } = {}): void {
  const { W, H } = viewport;
  const [x0, y0] = ll2w(b[0], b[3]), [x1, y1] = ll2w(b[2], b[1]);
  const padL = panelInset(), padT = opts.padTop ?? 24, padB = opts.padBottom ?? (isMobile() ? H * 0.2 : 24);
  const s = Math.max(opts.minScale ?? MIN_SCALE, Math.min((W - padL - 24) / (x1 - x0), (H - padB - padT - 16) / (y1 - y0)));
  view.s = s;
  view.x = padL + (W - padL - 24 - (x1 - x0) * s) / 2 - x0 * s;
  view.y = padT + (H - padB - padT - 16 - (y1 - y0) * s) / 2 - y0 * s;
  dirty();
}
/** Main city. */
export const fitHome = (): void => fitBox([118.685, 31.955, 118.90, 32.135]);
/** Whole municipality (used by the era view). */
export const fitAll = (): void => fitBox([118.35, 31.22, 119.25, 32.62], { minScale: 0.004, padTop: isMobile() ? 200 : 24, padBottom: isMobile() ? 80 : 190 });

/** Centre a world point at scale s, right of the panel. */
export function centreOn(p: Pt, s: number): void {
  const { W, H } = viewport, padL = viewport.W >= 1000 ? 380 : 20;
  view.s = s; view.x = padL + (W - padL) / 2 - p[0] * s; view.y = H / 2 - p[1] * s;
  dirty();
}

export function zoomAt(f: number, cx: number, cy: number): void {
  const ns = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.s * f));
  const k = ns / view.s;
  view.x = cx - (cx - view.x) * k; view.y = cy - (cy - view.y) * k; view.s = ns;
  dirty();
}
