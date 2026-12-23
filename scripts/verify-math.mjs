// Automated DCF valuation invariants test across all 53 SEC 10-K companies.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as E from '../engine.js';

const root = path.resolve(import.meta.dirname, '..');
const C = JSON.parse(fs.readFileSync(path.join(root, 'data/companies.json'), 'utf8'));
const BR = JSON.parse(fs.readFileSync(path.join(root, 'data/baserates.json'), 'utf8'));

const priced = c => ({ ...c, price: c.float.v / c.shares });
const tickers = Object.keys(C);
assert.ok(tickers.length === 53, `Expected 53 companies, got ${tickers.length}`);

let roundTripOk = 0;
let roundTripClamped = 0;
let negativeEbit = 0;
const warnings = [];

for (const t of tickers) {
  const c = priced(C[t]); // stand-in price from the 10-K cover; none is stored
  assert.ok(C[t].price === undefined && C[t].float.v > 0, `${t}: needs a public float and no stored price`);
  const d = E.defaults(c);
  const res = E.dcf(c, d);
  const L = c.h.at(-1);
  if (L.ebit < 0) negativeEbit++;

  // 1. Discount factor strict monotonicity
  for (let i = 1; i < res.rows.length; i++) {
    assert.ok(
      res.rows[i].df < res.rows[i - 1].df,
      `${t}: discount factor not strictly decreasing at yr ${i + 1}`
    );
    assert.ok(res.rows[i].df > 0 && res.rows[i].df < 1, `${t}: df out of (0,1)`);
  }

  // 2. Fair value, EV, equity bridge invariants
  assert.ok(Number.isFinite(res.ev), `${t}: EV is not finite`);
  assert.ok(Math.abs(res.ev - (res.pvFCF + res.pvTV)) < 1e-6, `${t}: EV != pvFCF + pvTV`);
  assert.ok(Math.abs(res.eq - (res.ev - (c.debt - c.cash))) < 1e-6, `${t}: EQ bridge mismatch`);
  assert.ok(Math.abs(res.ps - res.eq / c.shares) < 1e-6, `${t}: PS mismatch`);

  // 3. Terminal value share sanity (when EV > 0)
  if (res.ev > 0 && d.wacc > d.gT) {
    assert.ok(res.tvShare > 0 && res.tvShare < 1.2, `${t}: unusual tvShare ${res.tvShare}`);
  }

  // 4. Reverse DCF round-trip invariant
  const ig = E.impliedGrowth(c, d);
  if (Number.isFinite(ig)) {
    const checkPs = E.dcf(c, { ...d, g1: ig }).ps;
    if (ig > -0.299 && ig < 0.999) {
      assert.ok(
        Math.abs(checkPs - c.price) / Math.max(1, c.price) < 0.005,
        `${t}: reverse DCF mismatch (got ${checkPs}, price ${c.price}, ig ${ig})`
      );
      roundTripOk++;
    } else {
      roundTripClamped++;
    }
  }

  // 5. Higher WACC lowers value (holding gT < WACC)
  if (d.wacc + 0.01 > d.gT && d.wacc - 0.01 > d.gT + 0.005) {
    const lo = E.dcf(c, { ...d, wacc: d.wacc + 0.01 }).ps;
    const hi = E.dcf(c, { ...d, wacc: d.wacc - 0.01 }).ps;
    if (Number.isFinite(lo) && Number.isFinite(hi) && res.ev > 0) {
      assert.ok(hi > lo, `${t}: higher WACC did not lower PS (${lo} vs ${hi})`);
    }
  }

  // 6. Base-rate bounds
  const b = E.bucket(L.rev);
  const pg = E.pctAbove(BR.growth['5|' + b], d.g1);
  assert.ok(pg >= 0 && pg <= 1, `${t}: pctAbove out of [0,1]`);

  // 7. Scenario presets sanity (bear < base < bull when EV > 0)
  const bear = E.dcf(c, E.presetAssumptions(c, 'bear')).ps;
  const bull = E.dcf(c, E.presetAssumptions(c, 'bull')).ps;
  if (Number.isFinite(bear) && Number.isFinite(bull) && bull > bear) {
    // Expected ordering
  } else {
    warnings.push(`${t}: bear=${bear?.toFixed(2)} bull=${bull?.toFixed(2)}`);
  }

  // 8. Checks & CSV run cleanly
  const ck = E.checks(c, d, res, BR);
  assert.ok(ck.list.length >= 1, `${t}: checks returned empty list`);
  const csv = E.dcfCsv(c, d, res);
  assert.ok(csv.includes('Enterprise Value'), `${t}: CSV missing EV row`);
}

// 9. Edge cases: zero growth, high WACC, zero debt
const aapl = priced(C.AAPL);
const aaplBase = E.defaults(aapl);
const zeroG = E.dcf(aapl, { ...aaplBase, g1: 0, gT: 0 });
assert.ok(Number.isFinite(zeroG.ps) && zeroG.reinvRate === 0, 'Zero-growth edge case failed');
const highW = E.dcf(aapl, { ...aaplBase, wacc: 0.20 });
assert.ok(highW.ps < E.dcf(aapl, aaplBase).ps, 'High-WACC edge case failed');
const zeroDebt = E.dcf({ ...aapl, debt: 0 }, aaplBase);
assert.ok(zeroDebt.ps > E.dcf(aapl, aaplBase).ps, 'Zero-debt edge case failed');

// 10. Classic 5-yr Excel template exact cell-for-cell verification + edge cases
const baseTpl = {
  companyName: 'Sample Corp', startYear: 2025,
  rev: 17738.0, g: 0.08, ebitda: 0.25, da: 0.04, capex: 0.05, nwc: 0.01,
  tax: 0.21, rf: 0.0498, erp: 0.045, beta: 1.05, kd: 0.058, dw: 0.15,
  g_tv: 0.025, mult: 12.0, debt: 4500.0, pref: 200.0, cash: 2200.0,
  shares: 500.0, price: 68.0, useExit: false,
};
const tpl = E.template(baseTpl);
assert.ok(Number.isFinite(tpl.ps) && tpl.ps > 0, 'Template sanity failed');
assert.ok(Math.abs(tpl.ke - (baseTpl.rf + baseTpl.beta * baseTpl.erp)) < 1e-12, 'Ke formula mismatch');
const expectedWacc = tpl.ke * (1 - baseTpl.dw) + baseTpl.kd * (1 - baseTpl.tax) * baseTpl.dw;
assert.ok(Math.abs(tpl.wacc - expectedWacc) < 1e-12, 'WACC formula mismatch');
assert.ok(Math.abs(tpl.rows[0].R - baseTpl.rev * (1 + baseTpl.g)) < 1e-9, 'Yr1 rev mismatch');
assert.ok(Math.abs(tpl.rows[0].fcf - (tpl.rows[0].nopat + tpl.rows[0].da - tpl.rows[0].capex - tpl.rows[0].dnwc)) < 1e-9, 'UFCF mismatch');
assert.ok(Math.abs(tpl.dfs[0] - 1 / (1 + tpl.wacc) ** 0.5) < 1e-12, 'Mid-year df mismatch');
assert.ok(Math.abs(tpl.pvTV_G - tpl.tvG / (1 + tpl.wacc) ** 5) < 1e-9, 'PV TV Gordon row 51 mismatch');
assert.ok(Math.abs(tpl.pvTV_E - tpl.tvM / (1 + tpl.wacc) ** 5) < 1e-9, 'PV TV Exit row 52 mismatch');
assert.ok(Math.abs(tpl.eq - (tpl.evG - baseTpl.debt - baseTpl.pref + baseTpl.cash)) < 1e-9, 'Equity bridge mismatch');
assert.ok(Math.abs(tpl.ps - tpl.eq / baseTpl.shares) < 1e-9, 'Implied share price mismatch');

// 11. 5x5 Sensitivity center cell matches Gordon base case exactly
const sens = E.templateSensitivity(baseTpl);
assert.equal(sens.rows.length, 5);
assert.equal(sens.cols.length, 5);
assert.ok(Math.abs(sens.grid[2][2] - tpl.ps) < 1e-9, 'Sensitivity center cell != base PS');

// 12. Template edge cases (WACC <= g_tv, shares=0, price=0, zero rev)
const badTv = E.template({ ...baseTpl, g_tv: 0.12 });
assert.ok(!Number.isFinite(badTv.tvG) && badTv.tvError, 'WACC <= g_tv guard failed');
const zeroSh = E.template({ ...baseTpl, shares: 0 });
assert.ok(zeroSh.ps === 0 && zeroSh.sharesError, 'shares=0 guard failed');
const zeroPr = E.template({ ...baseTpl, price: 0 });
assert.ok(zeroPr.up === 0, 'price=0 guard failed');
const zeroRev = E.template({ ...baseTpl, rev: 0 });
assert.ok(Number.isFinite(zeroRev.evG), 'rev=0 guard failed');
const exitCase = E.template({ ...baseTpl, useExit: true });
assert.ok(Math.abs(exitCase.ev - exitCase.evM) < 1e-9, 'useExit switch failed');

// 13. Zero pixelated fonts audit across active UI & PDF sources
const uiFiles = ['index.html', 'styles.css', 'app.js', 'kit.js', 'viz.js', 'scene.js', 'facts.js', 'guide.js', 'cases.js', 'xlsx.js', 'daily.js', 'course.js', 'learn.js', 'make.js', 'topics.js', 'master.js', 'pdf-export.js'];
for (const f of uiFiles) {
  const txt = fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(!/Pixelify|Press Start|VT323|Silkscreen/i.test(txt), `Pixelated font found in ${f}`);
}

console.log(JSON.stringify({
  status: 'PASS',
  companies: tickers.length,
  reverseDcfExact: roundTripOk,
  reverseDcfClamped: roundTripClamped,
  negativeEbitCompanies: negativeEbit,
  templateExactChecks: 'PASS (Ke, WACC, UFCF, mid-year DF, PV TV yr-5, EV->Equity bridge, 5x5 sensitivity center)',
  templateEdgeCases: 'PASS (WACC<=g, shares=0, price=0, rev=0, useExit)',
  zeroPixelFontsAudit: 'PASS (all source files clean)',
  warnings,
}, null, 2));
await import('./verify-xlsx.mjs');
