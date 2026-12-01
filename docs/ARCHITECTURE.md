# 架构

```
nanjing-roads/
├── index.html              页面骨架（面板、HUD、提示框的静态标记）
├── print.html              打印版页面（A4/A3，浅色/深色）
├── src/                    前端（TypeScript，Vite 构建）
│   ├── main.ts             启动：加载数据 → 准备几何 → 搭面板 → 按地址锚点打开视图
│   ├── config/             纯配置：道路分类、图层、导览、城门样式、配色
│   ├── data/               类型定义、加载（并行请求 + 版本号防缓存）、清洗（防注入）、几何预处理
│   ├── core/               共享状态与重绘调度、视口与投影、分享链接路由、几何与线路工具、存疑判定
│   ├── render/             Canvas 绘制：主流程、城门、立交与山峰、区划年代、标注避让
│   ├── interact/           输入（鼠标、触控、触控板）、命中判定、悬停卡片
│   ├── ui/                 面板、搜索、图例、存疑清单、区划年代、导航与图层切换
│   ├── print/              打印版：A3/A4 手工版面、路名排布（labels.ts）、地图与放大图绘制（render.ts）
│   └── styles/main.css
├── public/data/            页面读取的数据（构建时原样复制）
├── scripts/make-pdfs.mjs   用无头 Chrome（DevTools 协议）把打印版导出成 PDF
├── tests/                  前端单元测试（Vitest）
├── tools/                  数据生成（Python）
│   ├── fetch_raw.sh        下载 OSM/OHM 原始数据
│   ├── build_all.sh        依次运行三个生成脚本
│   ├── build.py            路网、道路分类、地铁、城墙、现行区划
│   ├── build_rings.py      快速内环、绕城公路江南段
│   ├── build_history.py    各年代区县边界
│   ├── nanjing_data/       共享模块：投影与几何（geo）、道路分类与注记（categories）
│   ├── queries/            Overpass 查询
│   └── tests/              数据工具测试（pytest）
├── docs/research/          逐条考证笔记
└── .github/workflows/ci.yml
```

## 数据流

1. `tools/fetch_raw.sh` 从 Overpass 下载原始数据到 `raw/`（不入库）。
2. `tools/build_all.sh` 把原始数据投影到以新街口为原点的平面米制坐标（y 轴朝南，与画布一致），简化后写入 `public/data/`。生成脚本会保留它不负责的字段（水系、山体、过江通道等手工数据），可以反复运行；同一份原始数据重跑，结果逐字节一致。
3. 页面同时请求三个 JSON。加载时统一清洗：文本里的 HTML 特殊字符换成全角，颜色只放行十六进制，之后各处才可以放心插入页面。
4. `data/prepare.ts` 把坐标数组一次性转成 `Path2D`，之后每帧只做描边。

## 运行时

- **状态**：`core/state.ts` 里只有一个可变对象 `state`（数据、图层开关、选中分类、悬停对象、当前年代）。改了状态就调用 `dirty()`，它把重绘合并到下一个动画帧。
- **视口**：`core/view.ts` 保存世界坐标到屏幕的变换（`screen = world · s + (x, y)`），提供缩放、框选、居中。
- **配色**：`render/theme.ts` 有深色（屏幕）和浅色（白纸打印）两套主题，渲染代码只读主题里的颜色；浅色版把分类颜色按色相压暗。
- **绘制**：`render/draw.ts` 按固定顺序画所有图层，然后在屏幕坐标里画标注和标记；所有标注共用一个避让器（`render/labels.ts`），先画的先占位，城门标注排在道路标注前面。
- **交互**：`interact/pick.ts` 按从具体到笼统的顺序判定指针下的对象（城门 → 立交 → 地铁站 → 道路 → 环线 → 水系与山体），再交给 `interact/tooltip.ts` 显示卡片。
- **分享链接**：`core/router.ts` 只负责地址锚点和路由对象之间的转换（纯函数，有测试）；`ui/nav.ts` 负责把路由对象落实成视图变化。

## 约定

- 分类编号在 `tools/nanjing_data/categories.py` 和 `src/config/categories.ts` 两处出现，`tools/tests/test_categories.py` 检查两边一致。
- 改了 `public/data/` 的内容，就把 `src/data/load.ts` 的 `DATA_V` 加 1。
- 注记里凡是没有可靠出处的说法，要写明「未核实」「另说」「相传」等，页面会自动收进存疑清单。
