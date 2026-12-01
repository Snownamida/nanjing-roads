import type { GateStatus } from '../data/types';

/** Every colour the canvas renderer uses. `dark` is the screen look; `light` is for printing on white paper. */
export interface Theme {
  name: 'dark' | 'light';
  bg: string;
  grid: [major: string, minor: string];
  district: { stroke: string; label: string; histStroke: string; histLabel: string; fillAlpha: number };
  water: { fill: string; stroke: string; line: string };
  hill: { fill: string; stroke: string; peakLabel: string };
  runway: { body: string; dash: string };
  base: { minor: (zoomFade: number) => string; mid: string; major: string };
  wall: { body: string; core: string };
  casing: string;          // dark outline under hovered roads and rings
  halo: string;            // text halo
  station: { ring: string; fill: string; label: string };
  tunnel: { line: string; label: string };
  gate: Record<GateStatus, { fill: string | null; stroke: string; label: string }>;
  gateSubLabel: string;
  outerLoop: string;
  outerLabel: string;
  markerFill: string;
  /** Category colours are designed for black; the light theme darkens them. */
  catColour: (hex: string) => string;
}

export const DARK: Theme = {
  name: 'dark',
  bg: '#000',
  grid: ['rgba(40,90,105,.28)', 'rgba(40,90,105,.12)'],
  district: { stroke: 'rgba(64, 150, 170, 0.55)', label: 'rgba(120, 200, 215, 0.55)', histStroke: 'rgba(110, 190, 205, 0.75)', histLabel: 'rgba(150, 215, 228, 0.85)', fillAlpha: 0.14 },
  water: { fill: 'rgba(20, 78, 118, 0.34)', stroke: 'rgba(56, 152, 204, 0.35)', line: 'rgba(56, 168, 224, 0.48)' },
  hill: { fill: 'rgba(42, 110, 74, 0.16)', stroke: 'rgba(72, 168, 112, 0.35)', peakLabel: 'rgba(130, 220, 165, 0.85)' },
  runway: { body: 'rgba(255, 196, 80, 0.65)', dash: '#000' },
  base: { minor: z => `rgba(70, 120, 135, ${0.10 + 0.25 * z})`, mid: 'rgba(80, 140, 158, 0.42)', major: 'rgba(110, 170, 188, 0.55)' },
  wall: { body: 'rgba(255, 228, 185, 0.95)', core: '#000' },
  casing: 'rgba(0,0,0,0.85)',
  halo: '#000',
  station: { ring: 'rgba(230,245,250,.85)', fill: '#000', label: 'rgba(220,235,240,.85)' },
  tunnel: { line: 'rgba(255, 120, 60, 0.9)', label: '#ff9d66' },
  gate: {
    orig: { fill: '#ffd27a', stroke: '#ffd27a', label: '#ffd27a' },
    standing: { fill: '#dfe9ec', stroke: '#dfe9ec', label: '#e8f1f3' },
    rebuilt: { fill: null, stroke: '#dfe9ec', label: '#e8f1f3' },
    gone: { fill: null, stroke: '#7d949b', label: '#9fb3b9' },
  },
  gateSubLabel: '#8fa9b0',
  outerLoop: 'rgba(77, 208, 225, 0.55)',
  outerLabel: '#80deea',
  markerFill: '#000',
  catColour: c => c,
};

/** Hex → same hue, lightness capped so thin lines and small text stay readable on white. */
export function darkenForPaper(hex: string, maxL = 0.42, minS = 0.55): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const L = Math.min(l, maxL), S = d ? Math.max(s, minS) : 0;
  return `hsl(${Math.round(h)}, ${Math.round(S * 100)}%, ${Math.round(L * 100)}%)`;
}

export const LIGHT: Theme = {
  name: 'light',
  bg: '#ffffff',
  grid: ['rgba(60,110,125,.16)', 'rgba(60,110,125,.07)'],
  district: { stroke: 'rgba(70, 110, 125, 0.55)', label: 'rgba(50, 90, 105, 0.6)', histStroke: 'rgba(70, 110, 125, 0.6)', histLabel: 'rgba(40, 80, 95, 0.75)', fillAlpha: 0.08 },
  water: { fill: 'rgba(120, 175, 215, 0.35)', stroke: 'rgba(70, 140, 190, 0.45)', line: 'rgba(60, 130, 185, 0.6)' },
  hill: { fill: 'rgba(110, 170, 120, 0.18)', stroke: 'rgba(80, 140, 95, 0.4)', peakLabel: 'rgba(40, 110, 60, 0.9)' },
  runway: { body: 'rgba(190, 130, 20, 0.7)', dash: '#ffffff' },
  base: { minor: z => `rgba(120, 135, 140, ${0.18 + 0.25 * z})`, mid: 'rgba(110, 125, 130, 0.45)', major: 'rgba(90, 105, 110, 0.6)' },
  wall: { body: 'rgba(150, 105, 45, 0.95)', core: '#ffffff' },
  casing: 'rgba(255,255,255,0.9)',
  halo: '#ffffff',
  station: { ring: 'rgba(40,55,60,.85)', fill: '#ffffff', label: 'rgba(30,45,50,.85)' },
  tunnel: { line: 'rgba(210, 90, 30, 0.9)', label: '#c0541c' },
  gate: {
    orig: { fill: '#c98a00', stroke: '#8a5f00', label: '#8a5f00' },
    standing: { fill: '#3c4a50', stroke: '#3c4a50', label: '#26343a' },
    rebuilt: { fill: null, stroke: '#3c4a50', label: '#26343a' },
    gone: { fill: null, stroke: '#7d8d93', label: '#5f6f75' },
  },
  gateSubLabel: '#5f6f75',
  outerLoop: 'rgba(20, 130, 150, 0.6)',
  outerLabel: '#0f6f80',
  markerFill: '#ffffff',
  catColour: c => darkenForPaper(c),
};

/** Current theme; the screen app keeps DARK, the print page may switch. */
export let theme: Theme = DARK;
export function setTheme(t: Theme): void { theme = t; }
