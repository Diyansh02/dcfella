// Checks the collected SEC data before it can be used: complete, sourced, price-free, sane, and in line with the original 53 companies.
import fs from 'node:fs';
import path from 'node:path';
import * as E from '../engine.js';
import { usable } from '../sec/company.js';

const dir = path.resolve(import.meta.dirname, '../data'), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), bad = [], say = (t, m) => bad.push(`${t}: ${m}`);
const ix = read('index.json'), old = read('companies.json'), files = fs.readdirSync(path.join(dir, 'c')), near = (a, b, p = 0.01) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * p);
if (!(ix.market.rf > 0 && ix.market.rf < 0.2) || !/^\d{4}-\d\d-\d\d$/.test(ix.market.on)) say('market', 'no Treasury rate');
if (files.length !== ix.list.length) say('index', `${ix.list.length} listed, ${files.length} files`);
let matched = 0, checked = 0;
for (const { t } of ix.list) {
  if (!/^[A-Z0-9.\-]{1,10}$/.test(t)) { say(t, 'odd ticker'); continue; }
  const raw = fs.readFileSync(path.join(dir, 'c', `${t}.json`), 'utf8'), c = JSON.parse(raw), l = c.ltm, y = c.h.at(-1);
  if (/[<>]|javascript:/i.test(raw)) say(t, 'markup in the data'); if (/"price"/.test(raw)) say(t, 'has a share price');
  for (const [, u] of raw.matchAll(/"url":"([^"]*)"/g)) if (!u.startsWith('https://www.sec.gov/Archives/')) say(t, 'link not to the SEC');
  if (!usable(c)) { say(t, 'missing a line'); continue; } if (c.asof > ix.made || c.filed > ix.made) say(t, 'date in the future');
  if (l.ebit > l.rev || l.da < 0 || l.capex < 0 || c.debt < 0 || c.cash < 0) say(t, 'impossible line'); if (y.end > c.asof) say(t, 'year newer than the last report'); if (y.end === c.asof && !near(l.rev, y.rev)) say(t, `same dates, two sales figures: ${l.rev} and ${y.rev}`);
  const d = E.defaults({ ...c, bu: 1, tax: c.tax ?? 0.21, price: c.float.v / c.shares }, ix.market.rf); if (![d.g1, d.gT, d.exitMult, d.detail.beta, d.detail.kd, d.detail.wd].every(Number.isFinite)) say(t, 'the model cannot start from it');
  for (const o of old[t]?.h || []) { const n = c.h.find(x => x.end === o.end); if (!n) continue; checked++; if (near(n.rev, o.rev, 0.02) && (n.ebit == null || o.ebit == null || near(n.ebit, o.ebit, 0.05))) matched++; else if (process.argv[2] === '-v') console.log(`differs ${t} ${o.end}: sales ${o.rev} now ${n.rev}, profit ${o.ebit} now ${n.ebit}`); }
}
// the sourced guesses, the numbers people copy from other sites, and which day a price belongs to
{
  const { parseCell } = await import('../make.js'), { session } = await import('../prices.js'), ind = read('industry.json'), same = (raw, f, want) => { const v = parseCell(raw, f); if (!(Object.is(v, want) || Math.abs(v - want) < 1e-6)) say('typing', `${raw} read as ${v}, not ${want}`); };
  same('478.83B', 'm', 478830); same('80,111,000K', 'm', 80111); same('=171.49B/478.83B', 'p', 171.49 / 478.83); same('=(171.49B-158.06B)/478.83B', 'p', 13.43 / 478.83); same('=94.48B/(94.48B+4.78T)', 'p', 94480 / 4874480); same('=27,062/159,237', 'p', 27062 / 159237); same('8', 'p', 0.08); same('8%', 'p', 0.08); same('=5.02+0.55', 'p2', 0.0557); same('=1/2*100', 'p', 0.5); same('35.81', 'p', 0.3581); same('−5', 'p', -0.05); same('341.54', 'd', 341.54); same('341B', 'd', NaN); same('1.07', 'x', 1.07);
  if (ind.groups.length !== ind.beta.length || !ind.beta.every(b => b === null || (b > 0 && b < 3)) || !(ind.market > 0.5 && ind.market < 1.5) || ind.wc?.length !== ind.groups.length || !ind.wc.every(w => w === null || Math.abs(w) <= 1) || !(ind.wcMarket > 0)) say('industry', 'betas out of shape'); const known = ix.list.filter(c => ind.of[c.t] != null).length; if (known < ix.list.length * 0.9) say('industry', `only ${known} companies placed`);
  if (ix.market.erp != null && !(ix.market.erp > 0.02 && ix.market.erp < 0.1 && /^\d{4}-\d\d-\d\d$/.test(ix.market.erpOn))) say('market', 'stock premium out of shape');
  const a = E.atPrice({ price: 100, shares: 10, debt: 250, cash: 50, ebitda: 100, bu: 1, tax: 0.2 }); if (Math.abs(a.beta - 1.2) > 1e-9 || Math.abs(a.wd - 0.2) > 1e-9 || a.exitMult !== 10.2) say('price', `starting guesses are off: ${JSON.stringify(a)}`);
  if (session(new Date('2026-12-25T18:00:00Z')) !== '2026-12-24') say('calendar', 'Christmas is not a trading day');
}
// companies from outside the US, turned into dollars
const W = read('world.json'), { setRates, inDollars, readMoney } = await import('../world.js'); setRates(W.fx); if (fs.readdirSync(path.join(dir, 'w')).length !== W.list.length || W.list.length < 150) say('world', 'files and list differ, or too few');
if (!(W.fx.usd.EUR > 0.7 && W.fx.usd.EUR < 1.7) || W.risk?.Germany !== 0 || !(W.risk.Brazil > 0.005)) say('world', 'rates or country risk out of shape');
for (const { t, w, cik } of W.list) {
  const raw = fs.readFileSync(path.join(dir, 'w', `${t}.json`), 'utf8'), own = JSON.parse(raw); if (/[<>]|javascript:/i.test(raw) || /"price"/.test(raw)) say(t, 'markup or a price in the data'); if (!w || ix.list.some(c => c.t === t || c.cik === cik)) say(t, 'no country, or listed twice'); if (!/^https:\/\/(www\.sec\.gov\/Archives|filings\.xbrl\.org)\//.test(own.url)) say(t, 'link not to an official report');
  if (!usable(own)) { say(t, 'missing a line'); continue; } const c = inDollars(own), y = c.h.at(-1), whole = 12 * Math.max(1, c.ltm.ebit + c.ltm.da); if (Math.abs(c.ltm.ebit / c.ltm.rev - own.ltm.ebit / own.ltm.rev) > 1e-9) say(t, 'margin changed with the currency'); if (y.end === c.asof && !near(c.ltm.rev, y.rev)) say(t, 'same dates, two sales figures');
  const d = E.defaults({ ...c, bu: 1, tax: c.tax ?? 0.21, price: whole / c.shares }, ix.market.rf); if (![d.g1, d.gT, d.exitMult, d.detail.beta, d.detail.kd, d.detail.wd].every(Number.isFinite)) say(t, 'the model cannot start from it');
}
if (Math.abs(readMoney('€10').rate - W.fx.usd.EUR) > 1e-9 || readMoney('€1+£1') !== null) say('typing', 'currencies');
console.log(`Company data: ${bad.length ? 'FAIL' : 'PASS'} (${ix.list.length} US companies and ${W.list.length} from elsewhere, collected ${ix.made}, 10-year rate ${(ix.market.rf * 100).toFixed(2)}% on ${ix.market.on}; ${matched} of ${checked} company-years agree with the original set)`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
