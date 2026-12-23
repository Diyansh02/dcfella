// Recalculates every formula in the Excel export from its blue inputs and compares it with the engine.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { buildWorkbook, toXlsx } from '../xlsx.js';
import { cloneCases, runCases, setChance } from '../cases.js';
import { DEFAULT_MAKE_INPUTS } from '../make.js';

export function recalc(sheets) {
  const by = Object.fromEntries(sheets.map(s => [s.name, s.cells])), memo = {};
  const NAe = new Error('#N/A');
  const get = (sh, ref) => { const k = sh + '!' + ref; if (k in memo) { if (memo[k] instanceof Error) throw memo[k]; return memo[k]; } const c = by[sh][ref]; if (!c || c.v == null && !c.f) return 0; try { return memo[k] = c.f ? run(sh, c.f) : c.v; } catch (e) { memo[k] = e; throw e; } };
  const rng = (sh, a, b) => { const p = r => /([A-Z]+)(\d+)/.exec(r), [, ca, ra] = p(a), [, cb, rb] = p(b), out = []; for (let r = +ra; r <= +rb; r++) for (let c = ca.charCodeAt(0); c <= cb.charCodeAt(0); c++) out.push(get(sh, String.fromCharCode(c) + r)); return out; };
  const num = a => a.flat().filter(v => typeof v === 'number');
  const fn = { NPV: (w, v) => v.reduce((s, x, t) => s + x / (1 + w) ** (t + 1), 0), SUM: (...a) => num(a).reduce((s, x) => s + x, 0), MIN: (...a) => Math.min(...num(a)), MAX: (...a) => Math.max(...num(a)), ROUND: (v, d) => Math.round(v * 10 ** d) / 10 ** d, AND: (...a) => a.every(Boolean), SUMPRODUCT: (a, b) => a.reduce((s, x, t) => s + x * b[t], 0), NA: () => { throw NAe; } };
  const fin = v => { if (typeof v === 'number' && !isFinite(v)) throw new Error('#DIV/0!'); return v; };
  function run(sh, f) {
    let js = f.replace(/\$/g, '').replace(/"[^"]*"|(?:(\w+)!)?([A-Z]{1,2}\d+)(?::([A-Z]{1,2}\d+))?/g, (m, s, a, b) => m[0] === '"' ? m : b ? `rng('${s || sh}','${a}','${b}')` : `get('${s || sh}','${a}')`);
    js = js.replace(/\^/g, '**').replace(/([^<>=])=([^=])/g, '$1==$2').replace(/\bIFERROR\(/g, 'IFE(()=>').replace(/\bIF\(/g, 'IFF(()=>');
    return fin(new Function('get', 'rng', 'IFE', 'IFF', ...Object.keys(fn), 'return ' + lazy(js))(get, rng, (a, b) => { try { return fin(a()); } catch { return b(); } }, (c, a, b) => c() ? a() : b(), ...Object.values(fn)));
  }
  // makes the later arguments of IF and IFERROR lazy, so a guarded division is never run
  function lazy(js) { let out = '', st = []; for (let i = 0; i < js.length; i++) { const c = js[i]; if (c === '"') { const j = js.indexOf('"', i + 1); out += js.slice(i, j + 1); i = j; continue; } if (c === '(') st.push(/IFE$|IFF$/.test(js.slice(0, i))); else if (c === ')') st.pop(); out += c; if (c === ',' && st.at(-1)) out += '()=>'; } return out; }
  return Object.fromEntries(sheets.map(s => [s.name, Object.fromEntries(Object.keys(s.cells).map(r => { try { return [r, get(s.name, r)]; } catch (e) { return [r, e.message]; } }))]));
}

const same = (a, b) => typeof b === 'string' ? a === b : !isFinite(b) ? typeof a === 'string' : Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b));
let count = 0;
function check(i, tag) {
  const wb = buildWorkbook(i, E), got = recalc(wb);
  for (const s of wb) for (const [ref, c] of Object.entries(s.cells)) if (c.f) { count++; assert.ok(same(got[s.name][ref], c.v), `${tag} ${s.name}!${ref} = ${c.f}: formula gives ${got[s.name][ref]}, engine gives ${c.v}`); }
  assert.ok(toXlsx(wb).length > 4000);
  return [wb, got];
}
const C = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data/companies.json'), 'utf8')), base = { ...DEFAULT_MAKE_INPUTS };
check(base, 'sample'); check({ ...base, useExit: true }, 'exit');
const list = [base, ...Object.values(C).map(o => { const c = { ...o, price: o.float.v / o.shares }, d = E.defaults(c), l = c.h.at(-1); return { ...base, companyName: c.name, rev: l.rev, g: d.g1, ebitda: (l.ebit + (l.da || 0)) / l.rev, da: (l.da || 0) / l.rev, capex: (l.capex || 0) / l.rev, tax: c.tax, beta: d.detail.beta, kd: d.detail.kd, dw: d.detail.wd, g_tv: d.gT, mult: d.exitMult, debt: c.debt, cash: c.cash, shares: c.shares, price: c.price }; })];
for (const i of list) for (const useExit of [false, true]) check({ ...i, useExit, cases: cloneCases(i) }, i.companyName);
// awkward inputs: growth above the discount rate, no shares, no price
check({ ...base, g_tv: 0.079, beta: 0.2, cases: cloneCases({ ...base, g_tv: 0.079, beta: 0.2 }) }, 'g above WACC'); check({ ...base, price: 0, cases: cloneCases(base) }, 'no price');

// changing one blue input in the workbook must give what the engine gives
{ const wb = buildWorkbook(base, E), g = Object.entries(wb[0].cells).find(([, c]) => c.v === base.g && !c.f); g[1].v = 0.12; const got = recalc(wb), ref = Object.entries(wb[0].cells).find(([, c]) => c.v === 'Implied Share Price')[0].replace('A', 'B'); assert.ok(same(got.DCF[ref], E.template({ ...base, g: 0.12 }).ps), 'the workbook does not follow its inputs'); }

// chances always add up to 100%, and the target is the weighted average
for (const p of [[0.25, 0.5, 0.25], [0, 1, 0], [0.6, 0.1, 0.3]]) for (const n of [0, 1, 2]) for (const v of [0, 0.1, 0.33, 0.8, 1]) { const q = setChance(p, n, v); assert.ok(Math.abs(q[0] + q[1] + q[2] - 1) < 1e-9 && q.every(x => x >= 0), `chances: ${p} ${n} ${v} -> ${q}`); assert.equal(q[n], v); }
const cs = runCases({ ...base, cases: cloneCases(base) }, E), ps = cs.list.map(c => c.r.ps);
assert.ok(ps[0] < ps[1] && ps[1] < ps[2]); assert.ok(Math.abs(cs.target - (0.25 * ps[0] + 0.5 * ps[1] + 0.25 * ps[2])) < 1e-9);
console.log(`Excel export: PASS (${count} formulas recalculated and matched the engine). Sample cases: ${ps.map(v => v.toFixed(2)).join(' / ')}, target ${cs.target.toFixed(2)}`);
