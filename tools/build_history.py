"""Build data/history.json: Nanjing county-level divisions for each era since 2000.

Inputs (in RAW dir): admin.json (OSM admin_level=6), sub.json (OSM admin_level=8
街道/镇), ohm_geom.json (OpenHistoricalMap 浦口区/江浦县 before 2002).
Old 下关区 / 白下区 / 大厂区 have no historical geometry; they are approximated
as the union of today's 街道 that the sources list as theirs.
"""
import json, math, sys, collections
RAW, OUT = sys.argv[1], sys.argv[2]
L0, B0 = 118.78, 32.04
KX = 111320 * math.cos(math.radians(B0)); KY = 110574
P = lambda p: (round((p['lon'] - L0) * KX), round(-(p['lat'] - B0) * KY))
J = lambda f: json.load(open(f'{RAW}/{f}'))['elements']

def rdp(pts, eps):
    if len(pts) < 3: return pts
    if pts[0] == pts[-1] and len(pts) > 4:
        h = len(pts) // 2; return rdp(pts[:h+1], eps)[:-1] + rdp(pts[h:], eps)
    a, b = pts[0], pts[-1]; dx, dy = b[0]-a[0], b[1]-a[1]; n = math.hypot(dx, dy) or 1
    dm, i = 0, 0
    for k in range(1, len(pts)-1):
        d = abs(dy*(pts[k][0]-a[0]) - dx*(pts[k][1]-a[1])) / n
        if d > dm: dm, i = d, k
    return rdp(pts[:i+1], eps)[:-1] + rdp(pts[i:], eps) if dm > eps else [a, b]

def ways_of(rel):
    return {m['ref']: [P(p) for p in m['geometry']] for m in rel['members']
            if m['type'] == 'way' and m.get('role') in ('outer', '') and m.get('geometry')}

def rings(ways):
    segs = [list(w) for w in ways]; out = []
    while segs:
        r = segs.pop(0); ch = True
        while ch and r[0] != r[-1]:
            ch = False
            for i, s in enumerate(segs):
                if s[0] == r[-1]: r += s[1:]
                elif s[-1] == r[-1]: r += s[::-1][1:]
                elif s[-1] == r[0]: r = s + r[1:]
                elif s[0] == r[0]: r = s[::-1] + r[1:]
                else: continue
                segs.pop(i); ch = True; break
        out.append(r)
    return out

def area_c(r):
    A = cx = cy = 0
    for i in range(len(r)):
        (x0, y0), (x1, y1) = r[i], r[(i+1) % len(r)]
        c = x0*y1 - x1*y0; A += c; cx += (x0+x1)*c; cy += (y0+y1)*c
    return (A/2, cx/(3*A), cy/(3*A)) if A else (0, 0, 0)

def inside(pt, r):
    x, y = pt; c = False
    for i in range(len(r)):
        (x0, y0), (x1, y1) = r[i-1], r[i]
        if (y0 > y) != (y1 > y) and x < (x1-x0)*(y-y0)/(y1-y0) + x0: c = not c
    return c

dist = {r['tags']['name']: ways_of(r) for r in J('admin.json')}
dist_rings = {n: rings(w.values()) for n, w in dist.items()}
subs = {}
for r in J('sub.json'):
    w = ways_of(r); rg = rings(w.values())
    big = max((area_c(x) for x in rg), key=lambda t: abs(t[0]))
    owner = next((n for n, rs in dist_rings.items() if any(inside(big[1:], x) for x in rs)), None)
    subs[r['tags']['name']] = {'ways': w, 'rings': rg, 'area': abs(big[0]), 'c': big[1:], 'district': owner}
ohm = {(r['tags']['name'], r['tags'].get('end_date')): ways_of(r) for r in J('ohm_geom.json')}

flat = lambda rs: [[c for p in rdp(x, 20) for c in p] for x in rs if x[0] == x[-1]]

def unit_from_ways(ways, eps=20):
    """closed rings serve as both outline and fill; label = largest-ring centroid"""
    rg = rings(ways.values())
    big = max((area_c(x) for x in rg), key=lambda t: abs(t[0]))
    return [[c for p in rdp(x, eps) for c in p] for x in rg], [round(big[1]), round(big[2])], flat(rg)

def unit_from_subs(names):
    cnt = collections.Counter(); geo = {}
    for n in names:
        for wid, g in subs[n]['ways'].items(): cnt[wid] += 1; geo[wid] = g
    outer = {w: geo[w] for w, k in cnt.items() if k == 1}
    paths = [[c for p in rdp(g, 20) for c in p] for g in outer.values()]
    A = sum(subs[n]['area'] for n in names)
    lab = [round(sum(subs[n]['c'][i]*subs[n]['area'] for n in names)/A) for i in (0, 1)]
    return paths, lab, flat([x for n in names for x in subs[n]['rings']])

def unit_dist(name):
    paths = [[c for p in rdp(g, 20) for c in p] for g in dist[name].values()]
    _, lab, fill = unit_from_ways(dist[name]); return paths, lab, fill

XIAGUAN = ['建宁路街道', '宝塔桥街道', '小市街道', '热河南路街道', '幕府山街道', '下关街道']
BAIXIA = ['五老村街道', '洪武路街道', '大光路街道', '瑞金路街道', '月牙湖街道', '光华路街道', '朝天宫街道']
DACHANG = ['大厂街道', '葛塘街道', '长芦街道']
in_d = lambda d: [n for n, s in subs.items() if s['district'] == d]
for n in XIAGUAN + BAIXIA + DACHANG: assert n in subs, n

def U(name, kind, geo, approx=False, changed=False):
    paths, lab, fill = geo
    return {'n': name, 'kind': kind, 'paths': paths, 'fill': fill, 'label': lab, 'approx': approx, 'changed': changed}

STABLE = ['玄武区', '建邺区', '栖霞区', '雨花台区']
def base(era):
    out = [U(n, '区', unit_dist(n)) for n in STABLE]
    return out

old_gulou = U('鼓楼区', '区', unit_from_subs([n for n in in_d('鼓楼区') if n not in XIAGUAN]), approx=True)
xiaguan = U('下关区', '区', unit_from_subs(XIAGUAN), approx=True)
old_qinhuai = U('秦淮区', '区', unit_from_subs([n for n in in_d('秦淮区') if n not in BAIXIA]), approx=True)
baixia = U('白下区', '区', unit_from_subs(BAIXIA), approx=True)
dachang = U('大厂区', '区', unit_from_subs(DACHANG), approx=True)
old_liuhe = U('六合县', '县', unit_from_subs([n for n in in_d('六合区') if n not in DACHANG]), approx=True)
ohm_u = lambda key, name, kind: U(name, kind, unit_from_ways(ohm[key]))
old_pukou = ohm_u(('浦口区', '2002-04-03'), '浦口区', '区')
jiangpu = ohm_u(('江浦县', '2002-04-03'), '江浦县', '县')
pre2013_city = [old_gulou, xiaguan, old_qinhuai, baixia]

def mark(units, names):
    return [dict(u, changed=u['n'] in names) for u in units]

eras = [
  {'id': 'e1995', 'span': '2000 年前', 'title': '10 区 5 县', 'note': '2000 年前：江宁、江浦、六合、溧水、高淳为县。',
   'units': base(0) + pre2013_city + [old_pukou, dachang, U('江宁县', '县', unit_dist('江宁区')), jiangpu, old_liuhe,
             U('溧水县', '县', unit_dist('溧水区')), U('高淳县', '县', unit_dist('高淳区'))]},
  {'id': 'e2000', 'span': '2000 – 2002', 'title': '11 区 4 县', 'note': '2000 年 12 月 21 日国务院批复（国函〔2000〕131号），撤销江宁县设立江宁区，2001 年 1 月 22 日实施。辖区不变。',
   'changed': ['江宁区'],
   'units': base(1) + pre2013_city + [old_pukou, dachang, U('江宁区', '区', unit_dist('江宁区')), jiangpu, old_liuhe,
             U('溧水县', '县', unit_dist('溧水区')), U('高淳县', '县', unit_dist('高淳区'))]},
  {'id': 'e2002', 'span': '2002 – 2013', 'title': '11 区 2 县', 'note': '2002 年 4 月 3 日国务院批复（国函〔2002〕23号）：浦口区与江浦县合并为新浦口区，大厂区与六合县合并为六合区。',
   'changed': ['浦口区', '六合区'],
   'units': base(2) + pre2013_city + [U('浦口区', '区', unit_dist('浦口区')), U('六合区', '区', unit_dist('六合区')), U('江宁区', '区', unit_dist('江宁区')),
             U('溧水县', '县', unit_dist('溧水区')), U('高淳县', '县', unit_dist('高淳区'))]},
  {'id': 'e2013', 'span': '2013 – 今', 'title': '11 区', 'note': '2013 年 2 月国务院批复（国函〔2013〕24号）：秦淮区与白下区合并为新秦淮区，鼓楼区与下关区合并为新鼓楼区，溧水、高淳撤县设区。',
   'changed': ['秦淮区', '鼓楼区', '溧水区', '高淳区'],
   'units': base(3) + [U(n, '区', unit_dist(n)) for n in ['鼓楼区', '秦淮区', '浦口区', '六合区', '江宁区', '溧水区', '高淳区']]},
]
for e in eras:
    e['units'] = mark(e['units'], e.pop('changed', []))
    print(e['span'], e['title'], len(e['units']), [(u['n'], u['kind']) for u in e['units']])
# shared geometry table: the same outline/fill ring appears in several eras, store it once and reference by index
shapes, idx = [], {}
def ref(f):
    k = tuple(f)
    if k not in idx: idx[k] = len(shapes); shapes.append(f)
    return idx[k]
for e in eras:
    for u in e['units']:
        u['paths'] = [ref(f) for f in u['paths']]
        u['fill'] = [ref(f) for f in u['fill']]
json.dump({'shapes': shapes, 'eras': eras}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
