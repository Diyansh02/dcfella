// Collects current SEC figures and the Treasury rate into data/. Run: SEC_CONTACT=you@example.com npm run data -- 600
// Sources: SEC EDGAR and the US Treasury, both free to republish, and NYU Stern's stock premium and industry betas, free to use. No share prices.
import fs from 'node:fs';
import path from 'node:path';
import { fromSec, usable } from '../sec/company.js';
import { latest } from '../sec/edgar.js';
import { statementPages, readStatement } from '../sec/statements.js';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'data'), want = Number(process.argv[2]) || 600, who = process.env.SEC_CONTACT;
if (!/\S+@\S+\.\S+/.test(who || '')) throw new Error('Set SEC_CONTACT to your email. SEC asks every program for one.');
let next = 0; const lane = async () => { const now = Date.now(), at = Math.max(now, next); next = at + 125; if (at > now) await new Promise(r => setTimeout(r, at - now)); }; // 8 a second; SEC allows 10
async function sec(url, as = 'json') { for (let n = 0; ; n++) { await lane(); try { const r = await fetch(url, { headers: { 'User-Agent': `DCFella ${who}` }, redirect: 'error', signal: AbortSignal.timeout(30000) }); if (r.ok) return await r[as](); if (r.status === 404 || n > 2) throw Object.assign(new Error(`SEC answered ${r.status}`), { final: true }); } catch (e) { if (e.final || n > 2) throw e; } await new Promise(r => setTimeout(r, 2000 * (n + 1))); } }

async function rate() { // newest 10-year yield; early in January the new year's file can still be empty
  for (const y of [new Date().getUTCFullYear(), new Date().getUTCFullYear() - 1]) {
    const csv = await (await fetch(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${y}&page&_format=csv`)).text();
    const [head, row] = csv.trim().split('\n').map(l => l.replace(/"/g, '').split(',')); if (!row) continue; const v = Number(row[head.indexOf('10 Yr')]), d = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(row[0]);
    if (d && v > 0 && v < 20) return { rf: Math.round(v * 100) / 1e4, on: `${d[3]}-${d[1]}-${d[2]}` };
  }
  throw new Error('The Treasury file was not in the shape I expected.');
}
// The extra return people want for owning stocks, worked out monthly by Aswath Damodaran at NYU Stern, who lets anyone use it. If the page can't be read, the last one stays, with its own date.
const words = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' '), nyu = async p => { const r = await fetch(`https://pages.stern.nyu.edu/~adamodar/New_Home_Page/${p}`, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`NYU answered ${r.status}`); return r.text(); };
async function premium(old) {
  try { const m = /Implied ERP on ([A-Z][a-z]+ \d{1,2}, \d{4})\s*=\s*(\d+(?:\.\d+)?)\s*%/.exec(words(await nyu('home.htm'))), v = Number(m?.[2]), d = m && new Date(`${m[1]} UTC`); if (!(v > 2 && v < 10) || !(d <= new Date())) throw new Error('that line has changed shape'); return { erp: Math.round(v * 100) / 1e4, erpOn: d.toISOString().slice(0, 10) }; }
  catch (e) { console.log(`Stock premium kept from ${old?.erpOn}: ${e.message}`); return { erp: old.erp, erpOn: old.erpOn }; }
}
async function industries() { // yearly averages of how bumpy each industry is before debt, and of sales tied up in stock and unpaid bills
  const f = path.join(out, 'industry.json'), o = JSON.parse(fs.readFileSync(f, 'utf8')), key = s => s.toLowerCase().replace('heathcare', 'healthcare').replace(/[^a-z]/g, '');
  try {
    const table = h => (h.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(r => (r.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(c => words(c).trim())), h = await nyu('datafile/Betas.html'), got = new Map(table(h).filter(c => /^\d+\.\d+$/.test(c[7])).map(c => [key(c[0]), Number(c[7])])), market = got.get(key('Total Market (without financials)')), asof = /as of ([A-Z][a-z]+ \d{4})/.exec(words(h))?.[1];
    const w = await nyu('datafile/wcdata.html'), tied = table(w), at = tied.find(c => c[0] === 'Industry Name')?.indexOf('Non-cash WC/ Sales'), stuck = new Map(tied.filter(c => /^-?\d+\.\d+%$/.test(c[at])).map(c => [key(c[0]), Math.round(parseFloat(c[at]) * 100) / 1e4])), wcMarket = stuck.get(key('Total Market (without financials)')), money = g => /Bank|Brokerage|Insurance|Investments/.test(g);
    const all = o.groups.map(g => money(g) ? 0 : stuck.get(key(g))), wc = all.map((v, n) => money(o.groups[n]) || Math.abs(v) > 1 ? null : v); if (!(wcMarket > 0 && wcMarket < 0.5) || all.some(v => v == null)) throw new Error('the working capital table has changed shape'); // null means use the average outside finance: lenders, and land developers whose stock is 2.5 times their sales
    const beta = o.groups.map(g => money(g) ? null : got.get(key(g))); if (!asof || !beta.every((b, n) => money(o.groups[n]) || (b > 0 && b < 4))) throw new Error('the table has changed shape'); fs.writeFileSync(f, JSON.stringify({ ...o, asof, market, wcMarket, beta, wc })); console.log(`Industry betas: ${asof}`);
  } catch (e) { console.log(`Industry betas kept from ${o.asof}: ${e.message}`); }
}
const calm = s => /[a-z]/.test(s) ? s : s.replace(/[A-Z][A-Z’']*/g, w => /^(INC|CORP|CO|LTD|AND|OF|THE|NEW|FOR)$/.test(w) || w.length > 3 ? w[0] + w.slice(1).toLowerCase() : w).replace(/ (And|Of|The|For)(?= )/g, x => x.toLowerCase());
const known = JSON.parse(fs.readFileSync(path.join(out, 'companies.json'), 'utf8')), before = fs.existsSync(path.join(out, 'index.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).market : null, market = { ...await rate(), ...await premium(before?.erp ? before : { erp: 0.0462, erpOn: '2026-12-01' }) }; await industries();
const all = Object.values(await sec('https://www.sec.gov/files/company_tickers.json')), seen = new Set(), queue = [];
for (const t of Object.keys(known)) { seen.add(known[t].cik); queue.push({ t, cik: known[t].cik, name: known[t].name, must: 1 }); }
for (const c of all) if (!seen.has(c.cik_str)) { seen.add(c.cik_str); queue.push({ t: c.ticker, cik: c.cik_str, name: calm(c.title.replace(/\s*\/[A-Z]{2,3}\/?\s*$/, '').trim()) }); }
const done = []; let i = 0, failed = 0, skipped = []; const whys = {};
async function worker() {
  while (i < queue.length && done.length < want) {
    const q = queue[i++], rank = i;
    try {
      const facts = await sec(`https://data.sec.gov/api/xbrl/companyfacts/CIK${String(q.cik).padStart(10, '0')}.json`), l = latest(facts);
      const quick = fromSec(facts); if (!quick || quick.h.length < 3 || (Date.now() - Date.parse(quick.asof)) / 864e5 > 230) { if (q.must) skipped.push(q.t); continue; }
      const base = a => `https://www.sec.gov/Archives/edgar/data/${q.cik}/${a.replace(/-/g, '')}/`, one = async (a, kinds) => { const at = statementPages(await sec(base(a) + 'FilingSummary.xml', 'text')); return Promise.all(kinds.map(async k => at[k] ? { ...readStatement(await sec(base(a) + at[k], 'text')), url: base(a) + at[k] } : null)); };
      const [now, year] = await Promise.all([one(l.accn, ['cash', 'balance']).catch(() => []), l.year ? one(l.year, ['cash']).catch(() => []) : []]);
      if (now[0]) Object.assign(now[0], { form: l.form, filed: l.filed }); if (year[0]) year[0].form = '10-K';
      const c = fromSec(facts, { cash: now[0], balance: now[1], year: year[0] }); if (!usable(c)) { if (q.must) skipped.push(q.t); continue; }
      done.push({ rank, c: { t: q.t, name: q.name, cik: q.cik, ...c } }); if (done.length % 50 === 0) console.log(`${done.length} of ${want}`);
    } catch (e) { failed++; whys[e.message] = (whys[e.message] || 0) + 1; if (q.must) skipped.push(q.t); if (failed > 200) throw new Error('Too many failures. Nothing was written.'); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
if (done.length < want * 0.9) throw new Error(`Only ${done.length} companies. Nothing was written.`);
done.sort((a, b) => a.rank - b.rank); const dir = path.join(out, 'c'); fs.mkdirSync(dir, { recursive: true });
const keep = new Set(done.map(d => d.c.t + '.json')); for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.unlinkSync(path.join(dir, f));
for (const { c } of done) fs.writeFileSync(path.join(dir, `${c.t}.json`), JSON.stringify(c));
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ made: new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), market, list: done.map(({ c }) => ({ t: c.t, name: c.name, cik: c.cik })) }));
console.log(`Wrote ${done.length} companies, 10-year rate ${market.rf} on ${market.on}. ${failed} failed ${JSON.stringify(whys)}. Of the first 53, left out: ${skipped.join(', ') || 'none'}.`); process.exit(0);
