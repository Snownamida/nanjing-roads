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
# Road categories, from the 2026-11-30 audit (see README "分类依据"). Names are today's OSM names.
CITY_BOX=(118.70,31.97,118.86,32.12)            # main city: keeps homonyms elsewhere (e.g. 江北的长江路) out
HEXI_BOX=(118.68,31.955,118.76,32.08)
OLD_BOX=(118.76,32.005,118.81,32.045)
EAST_BOX=(118.784,32.035,118.84,32.066)          # 北京东路—中山东路一片及大行宫、科巷
YIHE_BOX=(118.755,32.052,118.782,32.073)          # 颐和路公馆区
CATS={
 'prov':  (CITY_BOX,'云南路 云南北路 宁夏路 察哈尔路 山西路 广东路 江苏路 湖北路 湖南路 热河路 热河南路 福建路 西康路 黑龙江路 江西路 四川路'),
 'city':  (CITY_BOX,'上海路 天津路 广州路 汉口路 汉口西路 青岛路 北京西路 北京东路 汉中路'),
 'anc':   (CITY_BOX,'建康路 建邺路 白下路 秣陵路 集庆路 升州路'),
 'south': (CITY_BOX,'中华路 洪武路 太平南路 莫愁路 丰富路 石鼓路 淮海路 长乐路'),
 'memo':  (CITY_BOX,'中山北路 中山路 中山东路 中山南路 长江路 中央路 黄埔路'),
 'city2': (CITY_BOX,'南昌路 扬州路 苏州路 镇江路 南通路'),
 'yihe':  (YIHE_BOX,'颐和路 琅琊路 天竺路 普陀路 莫干路 牯岭路 匡庐路 昆仑路 天山路 珞珈路 赤壁路 玉泉路'),
 'panju': (CITY_BOX,'龙蟠路 龙蟠中路 虎踞路 虎踞北路'),
 'river': (HEXI_BOX,'嘉陵江东街 富春江东街 富春江西街 新安江街 松花江东街 松花江西街 楠溪江东街 楠溪江西街 牡丹江街 白龙江东街 白龙江西街 金沙江东街 金沙江西街'),
 'mtn':   (HEXI_BOX,'乐山路 云龙山路 华山路 嵩山路 巴山路 庐山路 恒山路 泰山路 燕山路 苍山路 黄山路'),
 'river2':(HEXI_BOX,'丽江路 川江街 汉江路 浦江路 清江路 清江南路 湘江路 漓江路 锦江路 闽江路 湛江路'),
 'gate':  ((118.66,31.96,118.96,32.16),'中山门大街 太平门西街 太平门路 夹岗门路 安德门大街 定淮门大街 水西门大街 汉中门大街 汉西门大街 江东门北街 沧波门北街 沧波门南街 清凉门大街 玄武门路 草场门大街 观音门街 集庆门大街 麒麟门大道 金川门外街 新民门'),
 'ming':  (CITY_BOX,'北安门街 后宰门街 孝陵卫 御道街 明故宫路'),
 'craft': (OLD_BOX,'弓箭坊 打钉巷 木匠营 箍桶巷 大油坊巷 火瓦巷 小火瓦巷 明瓦廊 木屐巷 抄纸巷 棉鞋营 扇骨营路 糖坊廊 评事街 羊皮巷 绫庄巷'),
 'office':(OLD_BOX,'贡院街 钞库街 户部街 剪子巷 府西街 南捕厅 常府街 马府街 程阁老巷 尚书巷 张府园 信府河 千章巷'),
 'camp':  (OLD_BOX,'边营 中营 三条营 水佐营'),
 'gzj':   (EAST_BOX,'成贤街 四牌楼'),
 'fu':    (EAST_BOX,'汉府街 东箭道 东大影壁 西大影壁 长江东街 长江后街 梅园新村'),
 'bridge':(EAST_BOX,'珍珠桥 文昌桥 玄津桥 逸仙桥 佛心桥'),
 'drill': (EAST_BOX,'小营北路 演武新村 兰园'),
 'scenic':(EAST_BOX,'清溪路 半山园路 九华山路 富贵山路 香林寺路'),
 'lane':  (EAST_BOX,'碑亭巷 大纱帽巷 西白菜园 仁孝里 科巷'),
}
NAME2CAT={n:(c,box) for c,(box,names) in CATS.items() for n in names.split()}
# per-road notes shown in the tooltip (sources in README / research notes)
NOTES={
 '云南北路':'云南路向北延伸的派生名，不在 1930 年定名图上','热河南路':'热河路向南延伸的派生名，不在 1930 年定名图上',
 '四川路':'定名图上规划的四川路没有建成；今天这条在许府巷一带，可能是名字沿用、位置改了，命名年份未核实',
 '汉口西路':'汉口路的派生名，不在 1930 年定名图上','北京东路':'原为保泰街，曾称黄河路，1959 年与北京西路配对改今名',
 '成贤街':'明国子监前大街，取监生“成为贤人”之意，明《南畿志》已载','四牌楼':'明国子监周边牌坊得名；另说清初府学前四座碑亭',
 '汉府街':'明汉王府府前街，陈理、朱高煦先后居此','东箭道':'清两江总督署东侧箭道，与西箭道相对','东大影壁':'清督标中营都司署门前照壁“大影壁”东段','西大影壁':'清督标中营都司署门前照壁“大影壁”西段',
 '长江东街':'原国府东街，1949 年后随长江路改今名','长江后街':'总统府北侧后街，随长江路得名（旧名未核实）','梅园新村':'1930 年代民国新村住宅区；1946 年中共代表团驻此',
 '珍珠桥':'跨珍珠河得名；河名相传出自陈后主“满河珍珠”','文昌桥':'因东靠跨珍珠河的文昌桥得名','玄津桥':'明初建，正对皇城西安门；清避玄烨讳曾改元津桥','逸仙桥':'1929 年修中山东路时建，以孙中山的号“逸仙”命名','佛心桥':'旧有木桥通往香林寺，取“佛在我心”得名',
 '小营北路':'明代小教场俗呼“小营”，六朝乐游苑故地','演武新村':'近清代演武厅（将军、都统演武，武举考场）得名','兰园':'相传为明初蓝玉府址；清为阅武官吏休憩之处',
 '清溪路':'以东吴所凿青溪得名','半山园路':'取自王安石晚年居所半山园','九华山路':'以九华山（古覆舟山）得名','富贵山路':'以钟山西延的富贵山（又名龙广山）得名','香林寺路':'以香林寺得名（梁创，明迁至故宫北侧）',
 '碑亭巷':'清初市民为豫亲王立碑建亭得名（另有他说）','大纱帽巷':'相传为纱帽作坊聚集处，同治志作“纱帽巷”','西白菜园':'清代种白菜的园地，后成东西两巷','仁孝里':'清代赵氏三代孝行，乡人表其里曰“仁孝”','科巷':'相传明代武举考生聚居，“科举之巷”简称',
 '昆仑路':'1934 年筑路，以昆仑山命名；在北极阁一带，不在颐和路公馆区核心',
 '天山路':'以新疆天山命名；在北极阁一带，不在颐和路公馆区核心',
 '湖南路':'1930 年定名图上即为湖南路；此前曾称中央党部路','江西路':'1930 年 11 月按省名定名；今路与定名图规划的位置不同',
 '建宁路':'前身之一为绥远路（命名年份有 1930、1938 两说）；1968—1970 年间拓建合并，取“建设南京”之意为建宁路','北京西路':'1930 年代称北平路',
 '汉中路':'主流说法取自陕西汉中；另说取汉西门、中正路各一字。汉中门是因修此路才开的',
 '白下路':'1931 年前称中正街','升州路':'1930 年写作昇州路','中山南路':'1930 年称中正路（新街口至白下路一段）',
 '长江路':'1930 年称国府路','中山路':'1928 年初名迎榇大道，1929 年定名中山大道，1930 年分为中山路、中山北路、中山东路三段',
 '中山北路':'1928 年初名迎榇大道，1930 年分段定名','中山东路':'1928 年初名迎榇大道，1930 年分段定名',
 '中央路':'定名图上即标“中央路”；另有初名子午线路、1945 年改名之说，未见出处','黄埔路':'1929 年修建，因北段的中央陆军军官学校（黄埔军校迁宁）得名；早期地图多作“黄浦路”，1949 年曾改称解放路，1968 年复名',
 '太平南路':'定名图上为太平路、朱雀路两段','南通路':'城北住宅区支路，以江苏城市命名',
 '湛江路':'湛江为城市名，夹在这组江河名道路之间','清江南路':'清江路向南的延伸',
 '汉中门大街':'汉中门 1931—1933 年间开辟，先有汉中路，后有门名','集庆门大街':'集庆门 1992 年新辟',
 '夹岗门路':'夹岗门为明外郭城门','安德门大街':'安德门为明外郭城门','江东门北街':'江东门为明外郭城门',
 '沧波门北街':'沧波门为明外郭城门','沧波门南街':'沧波门为明外郭城门','观音门街':'观音门为明外郭城门','麒麟门大道':'麒麟门为明外郭城门',
 '金川门外街':'金川门外的街；金川门 1957 年拆除','新民门':'路名即城门名（1934 年辟）','汉西门大街':'汉西门即明石城门',
 '后宰门街':'后宰门由“厚载门”讹变；一说指宫城北门，一说指皇城北门北安门','孝陵卫':'得名于守卫孝陵的孝陵卫','御道街':'明故宫中轴御道',
 '评事街':'“皮市街”的讹称，元末明初为皮市','棉鞋营':'原名棉甲营，明初为军队制作棉衣棉鞋','糖坊廊':'旧名篾街，竹器作坊区',
 '扇骨营路':'制扇骨作坊','剪子巷':'原名箭子巷，相传为明初兵器库','户部街':'清初户部迁此（明代户部在明故宫六部区）',
 '尚书巷':'明吏部尚书倪岳居此，旧名崇礼街','常府街':'明开国功臣常遇春府第','马府街':'郑和（本姓马）府第','程阁老巷':'明末阁老程国祥宅第',
 '府西街':'明应天府署西侧','南捕厅':'清江宁府南捕通判厅','边营':'明初修城墙时安置兵夫的营房','中营':'明初修城墙时安置兵夫的营房','三条营':'明初修城墙时安置兵夫的营房',
 '张府园':'《同治上江两县志》称“疑旧属靖逆侯府”（清初张勇），属推测；另有明代张姓统领花园的传说','信府河':'明信国公汤和府第临此河湾（《同治上江两县志》“信国公久居于此，故名”），古名桐树湾','千章巷':'古称银仓巷（官府藏金之地），后取杜诗雅化改名“千章”','水佐营':'相传明代水师营地；城西另有“水佐岗”（据《应天府城图》为“水军左卫”讹称）',
 '颐和路':'取自北京颐和园（1931 年命名，另说 1933 年），《首都计划》第一住宅区主轴','琅琊路':'取自安徽滁州琅琊山（欧阳修《醉翁亭记》）','天竺路':'取自杭州西湖天竺山','普陀路':'取自浙江普陀山','莫干路':'取自浙江莫干山','牯岭路':'取自江西庐山牯岭','匡庐路':'“匡庐”为江西庐山别称（周代匡俗兄弟结庐于此）','珞珈路':'取自武汉珞珈山','赤壁路':'取自湖北赤壁古战场名胜','玉泉路':'取自名胜玉泉（北京玉泉山或杭州玉泉）',
 '龙蟠路':'1928 年筑环湖路，1968 年改称韶山路，1986 年拓宽后因东近钟山改名龙蟠路','龙蟠中路':'1996 年由小营路、西华巷、公园路、通济门大街等合并拓建，1997 年定名','虎踞路':'1973 年以“城西干道”始建，1981 年建成，取“石城虎踞”命名；与 1930 年定名图上西藏路的关系仅见维基模板，未核实','虎踞北路':'虎踞路向北的延伸段，命名年份未核实',
}
def inb(c,x0,y0,x1,y1): return x0<=c[0]<=x1 and y0<=c[1]<=y1
def classify(n,lon,lat):
  key='糖坊廊' if '糖坊廊' in n else n
  hit=NAME2CAT.get(key)
  return hit[0] if hit and inb((lon,lat),*hit[1]) else None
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
    cats[c]['糖坊廊' if '糖坊廊' in n else n].append(pts)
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
