import { viewport } from '../core/view';

/** Greedy label placement: a label is drawn only if its box fits on screen and hits no earlier label. */
export type Placer = (x: number, y: number, w: number, h: number) => boolean;

export function createPlacer(): Placer {
  const boxes: [number, number, number, number][] = [];
  return (x, y, w, h) => {
    const b: [number, number, number, number] = [x - w / 2 - 3, y - h / 2 - 2, x + w / 2 + 3, y + h / 2 + 2];
    if (b[0] < 0 || b[1] < 0 || b[2] > viewport.W || b[3] > viewport.H) return false;
    for (const o of boxes) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false;
    boxes.push(b);
    return true;
  };
}
