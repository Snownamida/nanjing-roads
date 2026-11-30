"""Build public/data/nanjing.json from raw OSM extracts: road network, categorised roads, metro, wall, districts."""
import json,re,math,sys,collections,os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RAW,OUT=sys.argv[1],sys.argv[2]
from nanjing_data.geo import ORIGIN, K, project as P, rdp, flatten as flat, assemble_rings  # noqa: E402
L0,B0=ORIGIN; KX,KY=K
J=lambda f: json.load(open(f'{RAW}/{f}'))['elements']

# districts
dist=[]
for r in J('admin.json'):
  segs=[[P(p) for p in m['geometry']] for m in r['members'] if m['type']=='way' and m.get('role') in ('outer','') and m.get('geometry')]
  rings=[flat(rdp(ring,25)) for ring in assemble_rings(segs)]
  # area-weighted centroid of largest ring as label
  best=None
  for rg in rings:
    xs=rg[0::2]; ys=rg[1::2]; A=cx=cy=0
    for i in range(len(xs)):
      j=(i+1)%len(xs); c=xs[i]*ys[j]-xs[j]*ys[i]; A+=c; cx+=(xs[i]+xs[j])*c; cy+=(ys[i]+ys[j])*c
    if A and (best is None or abs(A)>abs(best[0])): best=(A,cx/(3*A),cy/(3*A))
  cx,cy=best[1],best[2]
  print(r['tags']['name'],len(rings),[len(x)//2 for x in rings],round(abs(best[0])/2e6),'km2')
  dist.append({'name':r['tags']['name'],'rings':rings,'label':[round(cx),round(cy)]})

# wall
wall=[flat(rdp([P(p) for p in e['geometry']],2)) for e in J('wall.json') if e['type']=='way' and e['tags'].get('barrier')=='city_wall']

# metro
lines={}; seen=set()
for e in J('metro.json'):
  if e['type']!='relation': continue
  t=e['tags']; ref=t.get('ref')
  if ref in ('S1-S7 Exp',): continue
  if not re.fullmatch(r'#[0-9a-fA-F]{3,8}',t.get('colour','')): t=dict(t,colour='#888888')   # only plain hex colours reach the page
  L=lines.setdefault(ref,{'ref':ref,'name':re.sub(r'[:：].*','',t.get('name','')).replace('南京地铁','').replace('南京','').strip(),'colour':t.get('colour'),'kind':t['route'],'paths':[]})
  for m in e['members']:
    if m['type']=='way' and m.get('role','')=='' and m.get('geometry') and (ref,m['ref']) not in seen:
      seen.add((ref,m['ref'])); L['paths'].append(flat(rdp([P(p) for p in m['geometry']],4)))
stations={}
for e in J('metro.json'):
  if e['type']=='node' and e.get('tags',{}).get('name'):
    n=e['tags']['name']; stations.setdefault(n,P(e))
# lines per station: each route's stop positions (role=stop) matched to the nearest station node within 300 m
st_lines={k:set() for k in stations}
for e in J('metro.json'):
  if e['type']!='relation': continue
  ref=e['tags'].get('ref')
  if ref in ('S1-S7 Exp',): continue
  for m in e['members']:
    if m['type']!='node' or not m.get('role','').startswith('stop') or 'lat' not in m: continue
    q=P(m); best=min(stations.items(),key=lambda kv:(kv[1][0]-q[0])**2+(kv[1][1]-q[1])**2)
    if math.hypot(best[1][0]-q[0],best[1][1]-q[1])<300: st_lines[best[0]].add(ref)
order=lambda r:(0,int(r)) if r.isdigit() else (1,r)
stations=[{'n':k,'p':v,'l':sorted(st_lines[k],key=order)} for k,v in stations.items()]
print('stations with lines',sum(1 for x in stations if x['l']),'/',len(stations),'transfer',sum(1 for x in stations if len(x['l'])>1))

# roads
roads=J('roads.json')+[e for e in J('old.json') if e['tags'].get('highway')]
from nanjing_data.categories import NOTES, canonical, classify  # noqa: E402
MAJOR={'motorway','trunk','primary'}; MID={'secondary','tertiary'}
base={'major':[],'mid':[],'minor':[]}; cats=collections.defaultdict(lambda: collections.defaultdict(list))
seen=set()
for e in roads:
  if e['id'] in seen: continue
  seen.add(e['id'])
  g=e['geometry']; n=e['tags']['name']; hw=e['tags']['highway']
  lon=sum(p['lon'] for p in g)/len(g); lat=sum(p['lat'] for p in g)/len(g)
  pts=flat(rdp([P(p) for p in g],3))
  c=classify(n,lon,lat)
  if c:
    cats[c][canonical(n)].append(pts)
  base['major' if hw in MAJOR else 'mid' if hw in MID else 'minor'].append(pts)
out={'origin':[L0,B0],'k':[KX,KY],'districts':dist,'wall':wall,'metro':list(lines.values()),'stations':stations,'base':base,
 'cats':{c:[dict({'n':n,'paths':v},**({'note':NOTES[n]} if n in NOTES else {})) for n,v in sorted(d.items())] for c,d in cats.items()}}
# keep layers this script does not generate (water, terrain, tunnels, rings, hubs … added by hand or other tools)
import os
if os.path.exists(OUT):
  for k,v in json.load(open(OUT)).items():
    if k not in out: out[k]=v
json.dump(out,open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
for c,d in cats.items(): print(c,len(d),' '.join(sorted(d)))
print({k:len(v) for k,v in base.items()}, len(wall), len(lines), len(stations))
