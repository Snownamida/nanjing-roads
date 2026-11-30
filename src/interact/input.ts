import { dirty, state } from '../core/state';
import { view, viewport, zoomAt } from '../core/view';
import { canvas } from '../render/canvas';
import { clearPick, pick } from './pick';

/** Mouse, touch and trackpad. Pinch arrives as wheel+ctrlKey (Chrome/Firefox) or gesture events (Safari) → zoom
 *  around the fingers; a two-finger swipe arrives as plain pixel wheel deltas → pan; a notched mouse wheel zooms. */
export function initInput(): void {
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.H : 1, dx = e.deltaX * k, dy = e.deltaY * k;
    if (e.ctrlKey) { zoomAt(Math.exp(-dy * 0.01), e.clientX, e.clientY); return; }
    const mouseWheel = e.deltaMode !== 0 || (dx === 0 && Number.isInteger(dy) && Math.abs(dy) >= 50);
    if (mouseWheel) zoomAt(Math.exp(-dy * 0.002), e.clientX, e.clientY);
    else { view.x -= dx; view.y -= dy; dirty(); }
  }, { passive: false });

  // Safari trackpad gestures (non-standard events)
  let gScale = 1;
  type GestureEvent = UIEvent & { scale: number; clientX: number; clientY: number };
  canvas.addEventListener('gesturestart', e => { e.preventDefault(); gScale = 1; });
  canvas.addEventListener('gesturechange', ev => { const e = ev as GestureEvent; e.preventDefault(); zoomAt(e.scale / gScale, e.clientX, e.clientY); gScale = e.scale; });
  canvas.addEventListener('gestureend', e => e.preventDefault());

  const ptrs = new Map<number, [number, number]>();
  let pinch: number | null = null, moved = 0;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; canvas.classList.add('drag');
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  canvas.addEventListener('pointermove', e => {
    state.mouse = [e.clientX, e.clientY];
    const prev = ptrs.get(e.pointerId);
    if (prev) {
      if (ptrs.size === 1) { view.x += e.clientX - prev[0]; view.y += e.clientY - prev[1]; moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]); }
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pinch = d; moved += 10;
      }
      dirty();
    } else if (e.pointerType === 'mouse') { pick(e.clientX, e.clientY); dirty(); }
  });
  const up = (e: PointerEvent): void => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) canvas.classList.remove('drag');
    if (moved < 5 && e.type === 'pointerup') { pick(e.clientX, e.clientY); dirty(); }   // tap = pick on touch screens
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { state.mouse = null; if (!ptrs.size) clearPick(); });
  canvas.addEventListener('dblclick', e => zoomAt(2, e.clientX, e.clientY));
}
