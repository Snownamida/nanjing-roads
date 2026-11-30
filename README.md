# nanjing-roads

南京路名图谱：在南京路网、地铁、明城墙和区划底图上，按命名来源给道路分组着色。

| 分组 | 规律 |
|---|---|
| 1930 首都干路定名 | 城北用省名，城中用大城市名，城南用南京古称；另有中山路、国府路（今长江路）等纪念与机关道路 |
| 河西新城 | 东西向道路用江河名，南北向道路用名山名 |
| 城门与明代遗存 | 以城门命名的道路；明故宫、明孝陵相关地名 |
| 老城南 | 明清坊巷名（来历未逐条核实） |

纯静态页面，无构建步骤。本地预览：

```bash
python3 -m http.server 8000
```

## 数据

- 底图来自 OpenStreetMap（© OpenStreetMap 贡献者，ODbL），2026-11-30 通过 Overpass API 获取。
- `tools/queries/` 是 Overpass 查询，`tools/build.py` 把原始数据投影、简化、分类后生成 `data/nanjing.json`：

```bash
python3 tools/build.py <原始数据目录> data/nanjing.json
```

分类依据见页面底部的来源链接。
