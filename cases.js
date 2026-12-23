// Bear, base and bull. Base is always the live model; bear and bull are copies with their own few guesses.
export const CASES = ['bear', 'base', 'bull'];
export const CASE_NAMES = ['Bear', 'Base', 'Bull'];
const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), r3 = v => Math.round(v * 1000) / 1000;

// One click: copy the model, then lean each copy one way. Same leans as the engine's own presets.
export function cloneCases(i) {
  return {
    bear: { g: r3(lim(i.g > 0 ? i.g * 0.5 - 0.015 : i.g - 0.03, -0.5, 1)), ebitda: r3(lim(i.ebitda - 0.03, -0.5, 0.95)), beta: r3(lim(i.beta + 0.2, 0, 4)), g_tv: r3(lim(i.g_tv - 0.005, -0.05, 0.08)), mult: r3(lim(i.mult - 2, 0, 60)) },
    bull: { g: r3(lim(i.g > 0 ? i.g * 1.3 + 0.02 : i.g + 0.03, -0.5, 1)), ebitda: r3(lim(i.ebitda + 0.03, -0.5, 0.95)), beta: r3(lim(i.beta - 0.1, 0, 4)), g_tv: r3(lim(i.g_tv + 0.005, -0.05, 0.08)), mult: r3(lim(i.mult + 2, 0, 60)) },
    p: [0.25, 0.5, 0.25],
  };
}
// The engine reports $0.00 when there is no answer (growth forever above the discount rate). Say so instead.
export const solve = (i, E) => { const r = E.template(i); return isFinite(r.ev) ? r : { ...r, ps: NaN, up: NaN }; };
export const caseInputs = (i, n) => n === 1 || !i.cases ? { ...i } : { ...i, ...i.cases[CASES[n]] };

// The three chances always add up to 100%. Base gives way first; changing base moves the other two together.
export function setChance(p, n, v) {
  const q = [...p], r2 = x => Math.round(x * 100) / 100;
  if (n === 1) { const s = p[0] + p[2]; q[1] = r2(lim(v, 0, 1)); q[0] = r2((1 - q[1]) * (s > 0 ? p[0] / s : 0.5)); q[2] = r2(1 - q[1] - q[0]); }
  else { q[n] = r2(lim(v, 0, 1)); const o = 2 - n; q[o] = r2(Math.min(q[o], 1 - q[n])); q[1] = r2(1 - q[n] - q[o]); }
  return q;
}

export function runCases(i, E) {
  if (!i.cases) return null;
  const list = CASES.map((c, n) => { const x = caseInputs(i, n); return { id: c, name: CASE_NAMES[n], p: i.cases.p[n], i: x, r: solve(x, E) }; });
  const ok = c => i.shares > 0 && isFinite(c.r.ps), target = list.every(c => c.p === 0 || ok(c)) ? list.reduce((a, c) => a + (c.p ? c.p * c.r.ps : 0), 0) : NaN;
  return { list, target, up: i.price > 0 && isFinite(target) ? target / i.price - 1 : NaN };
}

// The football field: how wide the answer gets under each way of guessing.
export function fieldBars(i, E) {
  const bars = [], add = (id, label, long, vals, mid) => { const v = vals.filter(isFinite); if (i.shares > 0 && v.length && isFinite(mid)) bars.push({ id, label, long, lo: Math.min(...v), hi: Math.max(...v), mid }); };
  const c = runCases(i, E); if (c) add('cases', 'Three cases', 'Scenarios (bear to bull)', c.list.map(x => x.r.ps), c.list[1].r.ps);
  add('grid', 'Growth forever, ±1%', 'Gordon growth (WACC and g, +/- 1%)', E.templateSensitivity(i).grid.flat(), solve({ ...i, useExit: false }, E).ps);
  const ex = m => solve({ ...i, useExit: true, mult: Math.max(0, m) }, E).ps; add('exit', 'Selling price, ±2×', 'Exit multiple (+/- 2.0x)', [ex(i.mult - 2), ex(i.mult + 2)], ex(i.mult));
  return bars;
}
