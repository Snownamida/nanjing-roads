import { dirty } from '../core/state';
import { viewport } from '../core/view';

export const canvas = document.getElementById('map') as HTMLCanvasElement;
export const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
/** Resolved once; reading computed style every frame slowed zooming. */
export const font = { body: '' };

export function resize(): void {
  viewport.DPR = Math.min(window.devicePixelRatio || 1, 2);
  viewport.W = innerWidth; viewport.H = innerHeight;
  canvas.width = viewport.W * viewport.DPR; canvas.height = viewport.H * viewport.DPR;
  dirty();
}

export function initCanvas(): void {
  font.body = getComputedStyle(document.body).getPropertyValue('--f-body');
  addEventListener('resize', resize);
  resize();
}

/** Screen-space transform (CSS px). */
export const screenSpace = (): void => ctx.setTransform(viewport.DPR, 0, 0, viewport.DPR, 0, 0);

/** Draw a halo'd text label. */
export function haloText(text: string, x: number, y: number, fill: string, halo = '#000'): void {
  ctx.lineWidth = 3; ctx.strokeStyle = halo; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
