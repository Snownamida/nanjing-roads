/** One muted hue per district, stable across eras (江宁县 → 江宁区 share a hue). */
const DIST_HUE: Record<string, number> = {
  玄武: 200, 秦淮: 15, 白下: 330, 建邺: 165, 鼓楼: 265, 下关: 45, 浦口: 120, 江浦: 75,
  栖霞: 290, 雨花台: 95, 江宁: 230, 六合: 180, 大厂: 350, 溧水: 30, 高淳: 145,
};

export function distColor(name: string, alpha: number): string {
  const h = DIST_HUE[name.replace(/[区县]$/, '')] ?? 210;
  return `hsla(${h}, 70%, 55%, ${alpha})`;
}

export const HUB_STYLE = {
  hub: { colour: '#ff6b6b', label: '内环立交枢纽', search: '内环立交' },
  bridge: { colour: '#ffd166', label: '跨江大桥', search: '跨江大桥' },
  tunnel: { colour: '#38bdf8', label: '过江隧道', search: '过江隧道' },
} as const;
