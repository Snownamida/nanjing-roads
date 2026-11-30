// Data text (road/station names from OSM, notes) is interpolated into innerHTML in several places.
// Neutralise markup once at load: HTML-special ASCII characters become their full-width forms
// (canvas text looks the same), and every colour must be a plain hex value before it reaches a style attribute.
const SAFE_CHARS: Record<string, string> = { '<': '＜', '>': '＞', '&': '＆', '"': '＂', "'": '＇', '`': '｀' };
const HEX = /^#[0-9a-fA-F]{3,8}$/;
const COLOUR_KEYS = /^(c|colour|color)$/;
export const FALLBACK_COLOUR = '#888888';

export function sanitize<T>(v: T, key?: string): T {
  if (typeof v === 'string') {
    const out = key && COLOUR_KEYS.test(key) ? (HEX.test(v) ? v : FALLBACK_COLOUR) : v.replace(/[<>&"'`]/g, ch => SAFE_CHARS[ch]);
    return out as T;
  }
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) v[i] = sanitize(v[i]);
    return v;
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const k of Object.keys(o)) o[k] = sanitize(o[k], k);
    return v;
  }
  return v;
}
