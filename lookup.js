// Where company figures come from. The website reads SEC figures collected ahead of time in data/.
// The Mac app can also ask the SEC live, and fill in the price if the reader has added their own Finnhub key.
import { fromSec, usable } from './sec/company.js';
import { latest } from './sec/edgar.js';
import { statementPages, readStatement } from './sec/statements.js';
import { native } from './native.js';

let index = null;
const json = async url => { const r = await fetch(url); if (!r.ok) throw new Error('missing'); return r.json(); };
export async function startLookup() { if (location.protocol === 'file:') return null; try { index = await json('data/index.json'); } catch { index = null; } return index; }
export const companyList = () => index?.list || [];
export const rate = E => index?.market || { rf: E.RF, on: '2026-12-18' };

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
export async function findCompany(t) {
  const can = await native.status(); let why = null;
  if (can.sec) { try { return await live(t); } catch (e) { why = e; } }
  if (companyList().some(c => c.t === t)) return { ...await json(`data/c/${encodeURIComponent(t)}.json`), how: 'saved', why: why?.message || '' };
  throw why || new Error(`${t} isn’t in the free SEC set. Type its numbers instead.`);
}
export async function findPrice(t) { if (!(await native.status()).finnhub) return null; try { const q = await native.quote(t); return q.price > 0 ? q : null; } catch { return null; } }
