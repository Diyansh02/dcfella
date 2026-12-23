// Where company figures come from. The website reads SEC figures collected ahead of time in data/.
// The Mac app can also ask the SEC live. Prices come from the reader's own Finnhub key, in either place.
import { fromSec, usable } from './sec/company.js';
import { latest } from './sec/edgar.js';
import { statementPages, readStatement } from './sec/statements.js';
import { native } from './native.js';
import { prices } from './prices.js';
import { SAY } from './filings.js';
import { setRates, inDollars, homeOf } from './world.js';

let index = null, fields = null, world = null;
const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error('missing'); return r.json(); };
export async function startLookup() { await prices.start(); if (location.protocol === 'file:') return null; [index, fields, world] = await Promise.all(['data/index.json', 'data/industry.json', 'data/world.json'].map(f => json(f).catch(() => null)));
  if (index && world) { setRates(world.fx); const have = new Set(index.list.flatMap(c => [c.t, c.cik])); index = { ...index, list: [...index.list, ...world.list.filter(c => !have.has(c.t) && !have.has(c.cik))] }; } return index; }
// The extra return people want for the risk of a country, from NYU Stern. Zero for the safest ones, and for a country the table doesn't have, name is ''.
export const countryRisk = where => { const v = world?.risk?.[where]; return { v: v || 0, name: v == null ? '' : where, on: world?.riskOn || '' }; };
export const companyList = () => index?.list || [];
export const rate = E => ({ rf: E.RF, on: '2026-12-18', erp: E.ERP, erpOn: '2026-12-01', ...index?.market });
// How bumpy its industry is before debt, and how much of its sales sit in stock and unpaid bills: NYU Stern's yearly averages. Companies it doesn't list, and lenders and insurers, get the average outside finance.
export const industry = t => { if (!fields) return null; const g = fields.of[t] ?? companyList().find(c => c.t === t)?.g; const bu = fields.beta[g] ?? null, wc = fields.wc[g] ?? null; return { bu: bu ?? fields.market, wc: wc ?? fields.wcMarket, name: bu == null ? '' : fields.groups[g], wcName: wc == null ? '' : fields.groups[g], asof: fields.asof }; };

async function live(t) {
  let hit = companyList().find(c => c.t === t);
  if (!hit) { const all = Object.values(JSON.parse(await native.sec('https://www.sec.gov/files/company_tickers.json'))), c = all.find(x => x.ticker === t); if (!c) throw new Error(`The SEC list has no company with the ticker ${t}.`); hit = { t, name: c.title, cik: c.cik_str }; }
  const facts = JSON.parse(await native.sec(`https://data.sec.gov/api/xbrl/companyfacts/CIK${String(hit.cik).padStart(10, '0')}.json`)), l = latest(facts); if (!l) throw new Error('The SEC has no US figures for this company.');
  const base = a => `https://www.sec.gov/Archives/edgar/data/${hit.cik}/${a.replace(/-/g, '')}/`;
  const one = async (a, kinds) => { const at = statementPages(await native.sec(base(a) + 'FilingSummary.xml')); return Promise.all(kinds.map(async k => at[k] ? { ...readStatement(await native.sec(base(a) + at[k])), url: base(a) + at[k] } : null)); };
  const [now, year] = await Promise.all([one(l.accn, ['cash', 'balance']).catch(() => []), l.year ? one(l.year, ['cash']).catch(() => []) : []]);
  if (now[0]) Object.assign(now[0], { form: l.form, filed: l.filed }); if (year[0]) year[0].form = '10-K';
  const c = fromSec(facts, { cash: now[0], balance: now[1], year: year[0] }); if (!usable(c)) throw new Error('Its reports are missing a line this model needs. Type the numbers instead.');
  return { t, name: hit.name, cik: hit.cik, ...c, how: 'live' };
}
// The reader's own key can fetch any US company's reports. The saved copy wins unless the key has a newer report.
async function keyed(t) {
  const x = await prices.filed(t), c = fromSec(x.facts, x.pages); if (!c || (Date.now() - Date.parse(c.asof)) / 864e5 > 200) throw new Error(`Finnhub’s newest report for ${t} is too old to use. Type its numbers instead.`);
  if (x.oddDebt || !usable(c)) throw new Error('Its reports are missing a line this model needs. Type the numbers instead.');
  c.notes = [x.sold && `Sales and profit: ${SAY.sold}`, `Shares: ${SAY.shares(x.rough)}`, ...c.notes.filter(n => !/^Shares:/.test(n))].filter(Boolean); return { t, name: companyList().find(c => c.t === t)?.name || x.name || t, cik: x.cik, ...c, how: 'key', why: '' };
}
export async function findCompany(t) {
  if (companyList().find(c => c.t === t)?.w) return { ...inDollars(await json(`data/w/${encodeURIComponent(t)}.json`)), how: 'saved', why: '' }; // the live lookup can't read these yearly reports
  if (prices.filings()) { const kept = companyList().some(c => c.t === t) ? await json(`data/c/${encodeURIComponent(t)}.json`).catch(() => null) : null; if (!kept || (Date.now() - Date.parse(kept.asof)) / 864e5 > 100) { try { const got = await keyed(t); if (!kept || got.asof > kept.asof) return got; } catch (e) { if (!kept) throw e; } } if (kept) return { ...kept, how: 'saved', why: '' }; }
  const can = await native.status(); let why = null;
  if (can.sec) { try { return await live(t); } catch (e) { why = e; } }
  if (companyList().some(c => c.t === t)) return { ...await json(`data/c/${encodeURIComponent(t)}.json`), how: 'saved', why: why?.message || '' };
  throw why || new Error(`${t} isn’t in the built-in set. Add your own free key and I can fetch any US company, or type its numbers.`);
}
export async function findPrice(t) { if (homeOf(t)) return { why: `It trades in ${homeOf(t).city}, which the free price service doesn’t cover.` }; if (!prices.ready()) return null; try { const [q, beta] = await Promise.all([prices.quote(t), prices.beta(t)]); return { ...q, beta }; } catch (e) { return { why: e.message }; } }
