/** Share links. One hash format for every addressable view:
 *  #road=名 #gate=名 #hub=名 #station=名 #cat=a,b #tour=名 #era=e2002 — plus the legacy #e2002 / #history. */
export type Route =
  | { kind: 'road' | 'gate' | 'hub' | 'station' | 'tour'; value: string }
  | { kind: 'cat'; value: string[] }
  | { kind: 'era'; value: string | null }
  | { kind: 'none' };

export function parseHash(hash: string): Route {
  let h = hash.replace(/^#/, '');
  try { h = decodeURIComponent(h); } catch { /* keep raw */ }
  if (!h) return { kind: 'none' };
  if (h === 'history') return { kind: 'era', value: null };
  if (/^e\d{4}$/.test(h)) return { kind: 'era', value: h };
  const eq = h.indexOf('=');
  if (eq < 0) return { kind: 'none' };
  const key = h.slice(0, eq), value = h.slice(eq + 1);
  switch (key) {
    case 'era': return /^e\d{4}$/.test(value) ? { kind: 'era', value } : { kind: 'none' };
    case 'cat': return { kind: 'cat', value: value.split(',').filter(Boolean) };
    case 'road': case 'gate': case 'hub': case 'station': case 'tour': return value ? { kind: key, value } : { kind: 'none' };
    default: return { kind: 'none' };
  }
}

export function formatRoute(r: Route): string {
  switch (r.kind) {
    case 'none': return '';
    case 'cat': return r.value.length ? 'cat=' + r.value.join(',') : '';
    case 'era': return r.value ? 'era=' + r.value : 'history';
    default: return `${r.kind}=${encodeURIComponent(r.value)}`;
  }
}

/** Update the address bar without a navigation (replaceState does not fire hashchange). */
export function setRoute(r: Route): void {
  const h = formatRoute(r);
  history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
}
