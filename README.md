# nanjing-roads

南京路名图谱：在南京路网、地铁、明城墙和区划底图上，按命名来源给道路分组着色。

| 分组 | 规律 |
|---|---|
| 1930 首都干路定名 | 城北用省名，城中用大城市名，城南用南京古称；另有中山路、国府路（今长江路）等纪念与机关道路 |
| 民国住宅区 | 颐和路公馆区用全国名山名胜（颐和、琅琊、天竺、莫干、牯岭等）；城北支路用省会与江苏城市名 |
| 当代形胜命名 | 龙蟠路、虎踞路，取“钟山龙蟠，石头虎踞” |
| 河西新城 | 东西向道路用江河名，南北向道路用名山名 |
| 城门与明代遗存 | 以城门命名的道路；明故宫、明孝陵相关地名 |
| 老城南 | 明清坊巷、作坊市集、官署府第与营房 |

在线访问：https://snownamida.github.io/nanjing-roads/

## 开发

前端是 Vite + TypeScript，数据由 Python 脚本从 OpenStreetMap 生成。需要 Node 24 和 Python 3.10+。

```bash
npm install
npm run dev        # 本地开发服务器
npm run check      # 类型检查 + ESLint + 单元测试
npm run build      # 生成 dist/
```

```bash
pip install pytest ruff
pytest             # 数据工具的测试
ruff check tools
```

推送到 `main` 后，GitHub Actions 会跑全部检查，通过后自动发布到 GitHub Pages。代码结构见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 数据

底图来自 OpenStreetMap（© OpenStreetMap 贡献者，ODbL），2026-11-30 通过 Overpass API 获取；2002 年前的浦口区、江浦县边界来自 OpenHistoricalMap（CC0）。

重新生成数据：

```bash
tools/fetch_raw.sh raw      # 下载全部原始数据到 raw/（不入库）
tools/build_all.sh raw      # 依次运行 build.py、build_rings.py、build_history.py
```

改了数据之后，把 `src/data/load.ts` 里的 `DATA_V` 加 1，浏览器才会取新文件。

### 哪些是脚本生成的，哪些是手工维护的

| 数据 | 来源 | 维护方式 |
|---|---|---|
| `public/data/nanjing.json` 路网、道路分类、地铁与站点线路、明城墙、现行区划 | OSM | `tools/build.py` 生成；分类规则和每条路的注记在 `tools/nanjing_data/categories.py` |
| `public/data/nanjing.json` 快速内环、绕城公路江南段 | OSM（路线关系“南京快速内环”、沪蓉/宁洛高速） | `tools/build_rings.py` 生成 |
| `public/data/nanjing.json` 绕城公路江北段、G2503 外环、立交与过江通道（`hubs`）、水系、山体、跑道、穿城隧道及其说明 | 手工整理 | 直接编辑 JSON；生成脚本会原样保留这些字段 |
| `public/data/history.json` 各年代区县边界 | OSM 街道边界 + OHM | `tools/build_history.py` 生成；下关、白下、大厂按所辖街道拼合，属近似 |
| `public/data/gates.json` 京城城门、外郭十八门 | 手工整理（来源见 `docs/research/C_gates.md`） | 直接编辑 JSON |

### 打印

```bash
npm run pdf        # 生成 prints/ 下四份 PDF：A4、A3 各一份浅色版和深色版
```

打印版页面是 `print.html?paper=a4|a3&theme=light|dark`。A3、A4 两种纸张各自手工排版（`src/print/main.ts` 里的 `SHEETS`）：地图铺满图框，路名按中文地图习惯沿路书写，老城南另有放大图；路上写不下的名字写在一旁，用细线引到路上（实在放不下才退回标数字并列表）；地图按 300 dpi 绘制。脚本用本机的 Chrome 导出（路径不同时设 `CHROME_PATH`）。浅色版适合大量打印，深色版很费墨，建议找打印店用好一点的纸。

### 分享链接

页面地址可以带锚点直达某个视图：`#road=颐和路`、`#gate=中华门`、`#hub=新庄立交`、`#station=新街口`、`#cat=prov,city`、`#tour=河西 35° 旋转网格`、`#era=e2002`（旧写法 `#e2002`、`#history` 仍可用）。点击道路、城门、导览、年代时地址会自动更新，可直接复制分享。

## 分类依据

2026-11-30 按组逐条复核过一遍：每条路是否属于该组、每组是否有遗漏。逐条结论、来源和存疑之处见 `docs/research/`：

- `docs/research/A_1930.md`：1930 年《首都干路定名图》（省名、城市名、古称、主轴道路）
- `docs/research/B_hexi.md`：河西江河与名山道路（含实测走向）
- `docs/research/C_gates.md`：以城门命名的道路、明故宫与孝陵地名、城门图层
- `docs/research/D_oldsouth.md`：老城南作坊、市集、官署、府第、营房地名
- `docs/research/E_east_central.md`：北京东路—中山东路一片（国子监、王府督署总统府、桥名、小营演武、山水古迹、城中老街巷）

分类成员和注记在 `tools/nanjing_data/categories.py`，分类的颜色、名称和说明在 `src/config/categories.ts`，两边的分类编号由测试保证一致。页面悬停显示每条路的考证注记。
