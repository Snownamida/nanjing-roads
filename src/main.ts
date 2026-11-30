import './styles/main.css';
import { parseHash } from './core/router';
import { setDrawer, state } from './core/state';
import { fitHome } from './core/view';
import { loadAll } from './data/load';
import { prepare } from './data/prepare';
import { initInput } from './interact/input';
import { draw } from './render/draw';
import { initCanvas } from './render/canvas';
import { buildDoubts } from './ui/doubts';
import { initEras } from './ui/era';
import { buildGateLegend, buildLayerKey } from './ui/legend';
import { applyRoute } from './ui/nav';
import { initPanel } from './ui/panel';
import { initSearch } from './ui/search';

setDrawer(draw);
initCanvas();
initInput();

const { map, gates, hist } = loadAll();
initEras(hist);
Promise.all([map, gates]).then(([d, g]) => {
  state.data = d; state.paths = prepare(d); state.gates = g;
  initPanel(); initSearch(); buildGateLegend(); buildLayerKey(); buildDoubts();
  fitHome();
  applyRoute(parseHash(location.hash));
  addEventListener('hashchange', () => applyRoute(parseHash(location.hash)));
}).catch((err: Error) => {
  (document.getElementById('hudTr') as HTMLElement).textContent = '地图数据加载失败：' + err.message;
});
