"""Rebuild the ring-road layer (data/nanjing.json → rings) from OSM.

RAW/ring2.json: Overpass `relation["name"="南京快速内环"]` + motorways with refs G42/G36/G25 (out geom).
Inner ring  = members of the OSM relation 南京快速内环.
绕城公路     = 沪蓉高速 (G42) from 刘村枢纽 east to 马群枢纽 + 宁洛高速 (G36) from 马群 north to 东杨坊;
              the 江北 pieces already in the file (二桥/江北大道/五桥 approaches) are kept.
Outer ring (G2503) is left as is.
"""
import json, math, sys
RAW, OUT = sys.argv[1], sys.argv[2]
d = json.load(open(OUT))
L0, B0 = d['origin']; KX, KY = d['k']
P = lambda p: [round((p['lon']-L0)*KX), round(-(p['lat']-B0)*KY)]
def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dy = b[0]-a[0], b[1]-a[1]; n = math.hypot(dx, dy) or 1
    dm, i = 0, 0
    for k in range(1, len(pts)-1):
        dd = abs(dy*(pts[k][0]-a[0]) - dx*(pts[k][1]-a[1])) / n
        if dd > dm: dm, i = dd, k
    return rdp(pts[:i+1], eps)[:-1] + rdp(pts[i:], eps) if dm > eps else [a, b]
flat = lambda g: [c for p in rdp([P(x) for x in g], 4) for c in p]
els = json.load(open(f'{RAW}/ring2.json'))['elements']
rel = next(e for e in els if e['type'] == 'relation' and e['tags'].get('name') == '南京快速内环')
inner = [flat(m['geometry']) for m in rel['members'] if m['type'] == 'way' and m.get('geometry')]
mid = []
for e in els:
    if e['type'] != 'way': continue
    n, g = e['tags'].get('name', ''), e['geometry']
    lat = sum(p['lat'] for p in g)/len(g); lon = sum(p['lon'] for p in g)/len(g)
    if n.startswith('沪蓉高速') and 118.662 <= lon <= 118.896 and 31.93 <= lat <= 32.07: mid.append(flat(g))
    elif n.startswith('宁洛高速') and 32.05 <= lat <= 32.17 and 118.84 <= lon <= 118.92: mid.append(flat(g))
for r in d['rings']:
    if r['id'] == 'inner': r['paths'] = inner
    if r['id'] == 'middle':
        if 'jiangbei' not in r: r['jiangbei'] = r['paths']   # 江北 pieces (二桥、江北大道、五桥) as first drawn
        r['paths'] = mid                                     # page draws jiangbei + paths
    print(r['id'], len(r['paths']))
json.dump(d, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
