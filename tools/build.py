import json,re,math,sys,collections
RAW,OUT=sys.argv[1],sys.argv[2]
L0,B0=118.78,32.04; KX=111320*math.cos(math.radians(B0)); KY=110574
def P(p): return [round((p['lon']-L0)*KX), round(-(p['lat']-B0)*KY)]
def rdp(pts,eps):
  if len(pts)<3: return pts
  if pts[0]==pts[-1] and len(pts)>4:
    h=len(pts)//2; return rdp(pts[:h+1],eps)[:-1]+rdp(pts[h:],eps)
  a,b=pts[0],pts[-1]; dx,dy=b[0]-a[0],b[1]-a[1]; n=math.hypot(dx,dy) or 1
  dm,i=0,0
  for k in range(1,len(pts)-1):
    d=abs(dy*(pts[k][0]-a[0])-dx*(pts[k][1]-a[1]))/n
    if d>dm: dm,i=d,k
  if dm>eps: return rdp(pts[:i+1],eps)[:-1]+rdp(pts[i:],eps)
  return [a,b]
def flat(pts): return [c for p in pts for c in p]
J=lambda f: json.load(open(f'{RAW}/{f}'))['elements']

# districts
dist=[]
for r in J('admin.json'):
  segs=[[P(p) for p in m['geometry']] for m in r['members'] if m['type']=='way' and m.get('role') in ('outer','') and m.get('geometry')]
  rings=[]
  while segs:
    ring=segs.pop(0)
    changed=True
    while changed and ring[0]!=ring[-1]:
      changed=False
      for i,s in enumerate(segs):
        if s[0]==ring[-1]: ring+=s[1:]
        elif s[-1]==ring[-1]: ring+=s[::-1][1:]
        elif s[-1]==ring[0]: ring=s+ring[1:]
        elif s[0]==ring[0]: ring=s[::-1]+ring[1:]
        else: continue
        segs.pop(i); changed=True; break
    rings.append(flat(rdp(ring,25)))
  lab=next((m for m in r['members'] if m['type']=='node' and m.get('role') in ('label','admin_centre')),None)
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
  L=lines.setdefault(ref,{'ref':ref,'name':re.sub(r'[:：].*','',t.get('name','')).replace('南京地铁','').replace('南京','').strip(),'colour':t.get('colour'),'kind':t['route'],'paths':[]})
  for m in e['members']:
    if m['type']=='way' and m.get('role','')=='' and m.get('geometry') and (ref,m['ref']) not in seen:
      seen.add((ref,m['ref'])); L['paths'].append(flat(rdp([P(p) for p in m['geometry']],4)))
stations={}
for e in J('metro.json'):
  if e['type']=='node' and e.get('tags',{}).get('name'):
    n=e['tags']['name']; stations.setdefault(n,P(e))
stations=[{'n':k,'p':v} for k,v in stations.items()]

# roads
roads=J('roads.json')+[e for e in J('old.json') if e['tags'].get('highway')]
PROV='江苏|浙江|安徽|福建|江西|山东|河南|河北|湖北|湖南|广东|广西|云南|贵州|四川|西康|山西|陕西|甘肃|宁夏|青海|新疆|西藏|察哈尔|热河|绥远|辽宁|吉林|黑龙江'
CITY='上海|广州|汉口|北京|天津|青岛|汉中|南昌|扬州|苏州|镇江'
ANC='白下|建康|建邺|秣陵|昇州|集庆|江宁'
RIV='嘉陵江|富春江|新安江|松花江|楠溪江|牡丹江|白龙江|金沙江|丽江|汉江|湘江|漓江|闽江|锦江|清江|浦江|川江'
MTN='乐山|云龙山|华山|嵩山|巴山|庐山|恒山|泰山|燕山|苍山|黄山'
OLD='弓箭坊|颜料坊|绫庄巷|箍桶巷|剪子巷|评事街|糖坊廊|大油坊巷|木匠营|打钉巷|船板巷|抄纸巷|棉鞋营|明瓦廊|火瓦巷|羊皮巷|绣花巷|锦绣坊|木屐巷|钞库街|户部街|贡院街|尚书巷|军师巷'
def inb(c,x0,y0,x1,y1): return x0<=c[0]<=x1 and y0<=c[1]<=y1
def classify(n,lon,lat):
  if re.match(rf'^({PROV})(东|西|南|北|中)?路$',n) and inb((lon,lat),118.72,32.055,118.80,32.11): return 'prov'
  if re.match(rf'^({CITY})(东|西|南|北|中)?路$',n) and inb((lon,lat),118.74,32.04,118.80,32.09): return 'city'
  if re.match(rf'^({ANC})(东|西|南|北|中)?路$',n) and inb((lon,lat),118.76,32.014,118.81,32.045): return 'anc'
  if re.match(r'^中山(东|南|北)?路$',n) and inb((lon,lat),118.70,32.0,118.86,32.12): return 'memo'
  if n in('长江路','黄埔路') and inb((lon,lat),118.77,32.035,118.82,32.06): return 'memo'
  if re.match(r'^(御道街|明故宫路|北安门街|后宰门街|孝陵卫.*|卫岗.*|午朝门.*)$',n) and not n.endswith('隧道'): return 'ming'
  if re.match(r'^.+门(东|西|南|北)?(大街|街|路|大道)$',n) and n not in('东门街','西门街') and inb((lon,lat),118.66,31.96,118.96,32.16): return 'gate'
  if re.match(rf'^({RIV})(东|西)?(街|路|大街)$',n) and inb((lon,lat),118.68,31.97,118.75,32.07):
    return 'river' if lat < 32.035 else 'river2'   # 河西新城 grid vs. 江东片 (mixed directions)
  if re.match(rf'^({MTN})(东|西|南|北)?路$',n) and inb((lon,lat),118.68,31.955,118.75,32.04): return 'mtn'
  if re.search(rf'({OLD})',n) and inb((lon,lat),118.76,32.005,118.81,32.045): return 'old'
  return None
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
    nm='糖坊廊' if '糖坊廊' in n else n
    cats[c][nm].append(pts)
  base['major' if hw in MAJOR else 'mid' if hw in MID else 'minor'].append(pts)
out={'origin':[L0,B0],'k':[KX,KY],'districts':dist,'wall':wall,'metro':list(lines.values()),'stations':stations,'base':base,
 'cats':{c:[{'n':n,'paths':v} for n,v in sorted(d.items())] for c,d in cats.items()}}
json.dump(out,open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
for c,d in cats.items(): print(c,len(d),' '.join(sorted(d)))
print({k:len(v) for k,v in base.items()}, len(wall), len(lines), len(stations))
