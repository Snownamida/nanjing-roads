/** Road-name categories shown on the map. Membership is decided in tools/build.py (CATS); this file holds the
 *  display side: colour, legend text and grouping. Keep the ids in sync with the build script. */
/** `c` is the colour on the dark screen map; `lc` is the hand-picked colour for printing on white paper. */
export interface Category { id: string; name: string; c: string; lc: string; rule: string; dash?: boolean; pending?: boolean }
export interface CatGroup { group: string; items: Category[] }

export const CATS: CatGroup[] = [
  { group: '民国城北、城中 · 1930 年定名体系', items: [
    { id: 'prov', name: '城北 · 省名', c: '#ff5fd2', lc: '#c2188a', rule: '1930 年国民政府通过《首都干路定名图》，城北道路多以省名命名，含察哈尔、热河、西康等已撤销的民国省份。这里收城北所有以省名命名的路：云南北路、热河南路是后来延伸出的派生名，四川路名字沿用但位置与定名图不同，悬停可看各条注记。今建宁路的前身之一是绥远路，但今名不是省名，不计入。' },
    { id: 'city', name: '城中 · 城市名', c: '#ffb000', lc: '#b86b00', rule: '城中道路以国内大城市命名：上海、天津、广州、汉口、青岛、北平（今北京西路）。汉中路主流说法取自陕西汉中。汉口西路是派生名，北京东路是 1959 年配对改名的。' },
    { id: 'anc',  name: '城南 · 南京古称', c: '#a98bff', lc: '#3949ab', rule: '城南一部分道路以南京古称命名：建康、建邺、白下、秣陵、集庆、昇州。定名图上的金陵、长干、石城等路当年没有建成。' },
    { id: 'south', name: '城南 · 其他定名', c: '#c9a36b', lc: '#8a6a3c', rule: '同一张图上城南的其他干路，名字不是古称：中华、洪武、太平、莫愁、丰富、石鼓、淮海、长乐。所以“城南一律用古称”的说法不准确。' },
    { id: 'memo', name: '主轴与机关道路', c: '#ff3b3b', lc: '#d11a1a', rule: '中央路、中山路系等主轴干道。中山路系原为 1928 年的迎榇大道，1930 年分段定名；中山南路当年叫中正路，长江路叫国府路。黄埔路的“机关道路”之说只见于二手资料。' },
  ]},
  { group: '民国住宅区', items: [
    { id: 'yihe', name: '颐和路 · 名胜名山', c: '#ff9a6b', lc: '#7b1fa2', rule: '1930 年代《首都计划》划定的“第一住宅区”（颐和路公馆区），以宁海路环岛为中心呈放射状，路名全取自全国名山名胜（颐和园、琅琊山、天竺山、普陀山、莫干山、牯岭、匡庐、珞珈山、赤壁、玉泉等），无一使用南京本地地名。' },
    { id: 'city2', name: '城北 · 城市名支路', c: '#ffd98a', lc: '#a88a1e', dash: true, rule: '1929—1937 年城北住宅区的支路，以省会或江苏城市命名，不在 1930 年的干路名单里。年份据《南京地名大全》转引。' },
  ]},
  { group: '当代形胜命名', items: [
    { id: 'panju', name: '龙蟠 · 虎踞', c: '#5eead4', lc: '#37474f', rule: '1980—1990 年代定名的东西两条城市骨架，取“钟山龙蟠，石头虎踞”之意：东侧原环湖路 1986 年拓宽后改名龙蟠路，1997 年合并旧路定名龙蟠中路；西侧虎踞路 1973 年以“城西干道”始建、1981 年建成，路经石头城，取“石城虎踞”命名。' },
  ]},
  { group: '河西 · 江河与名山', items: [
    { id: 'river', name: '横向 · 江河', c: '#2f7bff', lc: '#1a4fbf', rule: '河西新城路网整体偏转约 35°。横向道路以国内江河命名，通名用“街”，实际呈西北—东南走向。据地名专家薛光，起因是 2005 年十运会，想让各地运动员“有家的感觉”。' },
    { id: 'mtn',   name: '纵向 · 名山', c: '#39e58c', lc: '#21883c', rule: '纵向道路以国内名山命名，通名用“路”，实际呈西南—东北走向：庐山、黄山、嵩山、恒山、泰山、燕山、苍山、巴山、乐山、云龙山、华山。' },
    { id: 'river2', name: '江东片 · 江河', c: '#9ec5ff', lc: '#3d9ad9', rule: '河西北部江东一带是正南北、正东西的方格，同样以江河命名但走向不一：汉江、湘江、闽江、丽江路东西向，漓江、锦江、清江、浦江路南北向。' },
  ]},
  { group: '城门与明代遗存', items: [
    { id: 'gate', name: '以城门命名的道路', c: '#00e5ff', lc: '#00838f', rule: '以明代京城门、外郭门及民国以后新辟城门命名。卡子门是清代关卡、不是城门，不计入。' },
    { id: 'ming', name: '明故宫 · 孝陵', c: '#ffe14d', lc: '#8a6d00', rule: '明故宫与明孝陵相关地名：御道街、北安门街、后宰门街（“厚载门”讹变）、孝陵卫（守陵卫所）。' },
  ]},
  { group: '城中偏东 · 国子监到总统府', items: [
    { id: 'gzj', name: '明国子监', c: '#7dd3fc', lc: '#0277bd', rule: '明洪武十五年（1382 年）国子学改为国子监，监前大街取监生“成贤”之意为成贤街，周围立有牌坊，俗称四牌楼。' },
    { id: 'fu', name: '王府 · 督署 · 总统府', c: '#d58cff', lc: '#6d4c41', rule: '从明初汉王府、清两江总督署（箭道、照壁），到太平天国天王府和民国国民政府，这一片一直是城中的政治中心，路名取自府署附属设施或府前旧街名。梅园新村是 1930 年代的民国新村。' },
    { id: 'bridge', name: '桥名', c: '#c6f36b', lc: '#689f38', rule: '杨吴城濠（明代作皇城西侧护城河）、珍珠河及明故宫北侧水道上的桥，桥名后来成了街名：珍珠桥取河名，文昌桥、佛心桥（明故宫北，通往香林寺）取自信仰，玄津桥正对西安门，逸仙桥是 1929 年纪念孙中山所建。' },
    { id: 'drill', name: '小营 · 演武', c: '#c8a27a', lc: '#7e57c2', dash: true, rule: '明代在宫城西北、太平门内设小教场，俗呼“小营”，原是六朝乐游苑故地；清代这里有演武厅，也是武举考场。' },
    { id: 'scenic', name: '山水古迹', c: '#a3c76b', lc: '#2e7d32', rule: '明故宫东北一带取自更古老的山水与古迹：东吴青溪、王安石的半山园、钟山西延的九华山和富贵山，以及香林寺。' },
    { id: 'lane', name: '城中老街巷', c: '#f2a7c3', lc: '#b0476f', dash: true, rule: '天王府、两江督署周边的明清街巷，名字记录了碑亭、作坊、菜园、孝行和科举考生寓所。' },
  ]},
  { group: '老城南', items: [
    { id: 'craft', name: '作坊与市集', c: '#ff8a5c', lc: '#d1541c', dash: true, rule: '明清手工业作坊和行市留下的街巷名，有的是讹变：评事街原是皮市街，棉鞋营原是棉甲营，糖坊廊旧名篾街。' },
    { id: 'office', name: '官署与府第', c: '#ff6f91', lc: '#7b1e3a', dash: true, rule: '官署、官库和名人府第：贡院街、钞库街、府西街、南捕厅；常府街（常遇春）、马府街（郑和）、尚书巷、程阁老巷。' },
    { id: 'camp', name: '营房', c: '#b9c2c6', lc: '#6d6d6d', dash: true, rule: '明初修筑城墙时安置兵夫的营房：边营、中营、三条营。' },
  ]},
];

export const CAT: Record<string, Category> = Object.fromEntries(CATS.flatMap(g => g.items).map(c => [c.id, c]));
