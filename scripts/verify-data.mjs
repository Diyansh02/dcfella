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
console.log(`Company data: ${bad.length ? 'FAIL' : 'PASS'} (${ix.list.length} companies, collected ${ix.made}, 10-year rate ${(ix.market.rf * 100).toFixed(2)}% on ${ix.market.on}; ${matched} of ${checked} company-years agree with the original set)`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
