/** Hedge words that mark a note as uncertain (feeds the 存疑清单). */
export const DOUBT_RE = /未核实|另说|另有|相传|存疑|推测|一说|传说|未见|仅见|转引|有冲突|两说/;
export const isDoubtful = (t: string | undefined): t is string => !!t && DOUBT_RE.test(t);
