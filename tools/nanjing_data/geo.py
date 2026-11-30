"""Projection and geometry helpers shared by the build scripts.

World coordinates are metres on a local equirectangular projection centred on 新街口 (118.78°E, 32.04°N);
y grows southwards so that it matches canvas coordinates in the page.
"""
import math

ORIGIN = (118.78, 32.04)
K = (111320 * math.cos(math.radians(ORIGIN[1])), 110574)


def project(p, origin=ORIGIN, k=K):
    """OSM {'lat','lon'} → integer world metres (x, y)."""
    return (round((p['lon'] - origin[0]) * k[0]), round(-(p['lat'] - origin[1]) * k[1]))


def rdp(pts, eps):
    """Ramer–Douglas–Peucker simplification. Closed rings are split in two first so they keep their area."""
    if len(pts) < 3:
        return pts
    if pts[0] == pts[-1] and len(pts) > 4:
        h = len(pts) // 2
        return rdp(pts[:h + 1], eps)[:-1] + rdp(pts[h:], eps)
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    dm, i = 0, 0
    for k in range(1, len(pts) - 1):
        d = abs(dy * (pts[k][0] - a[0]) - dx * (pts[k][1] - a[1])) / n
        if d > dm:
            dm, i = d, k
    if dm > eps:
        return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [a, b]


def flatten(pts):
    """[(x, y), …] → [x, y, x, y, …] as used in the JSON files."""
    return [c for p in pts for c in p]


def assemble_rings(ways):
    """Join way segments end-to-end into rings (segments may need reversing). Unclosable chains are returned open."""
    segs = [list(w) for w in ways]
    out = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[::-1][1:]
                elif s[-1] == ring[0]:
                    ring = s + ring[1:]
                elif s[0] == ring[0]:
                    ring = s[::-1] + ring[1:]
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        out.append(ring)
    return out


def area_centroid(ring):
    """Signed area and centroid (A, cx, cy) of a ring of (x, y) points; (0, 0, 0) if degenerate."""
    a = cx = cy = 0
    for i in range(len(ring)):
        (x0, y0), (x1, y1) = ring[i], ring[(i + 1) % len(ring)]
        c = x0 * y1 - x1 * y0
        a += c
        cx += (x0 + x1) * c
        cy += (y0 + y1) * c
    return (a / 2, cx / (3 * a), cy / (3 * a)) if a else (0, 0, 0)


def point_in_ring(pt, ring):
    """Even–odd point-in-polygon test."""
    x, y = pt
    inside = False
    for i in range(len(ring)):
        (x0, y0), (x1, y1) = ring[i - 1], ring[i]
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            inside = not inside
    return inside
