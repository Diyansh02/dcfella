// Collects the largest companies from outside the US that report to the SEC. Run after `npm run data`: SEC_CONTACT=you@example.com npm run world -- 720
import path from 'node:path';
import { fromSec, usable } from '../sec/company.js';
import { makeWorld } from './foreign.mjs';

function turn(c) {
  if (c.thinDebt || (c.depositary && !c.ratio)) return null; const f = fromSec(c.facts, c.pages); if (!f || (Date.now() - Date.parse(f.asof)) / 864e5 > 480) return null;
  const file = { ...f, notes: [...f.notes, ...Object.entries(c.hints).map(([k, say]) => `${{ sales: 'Sales', shares: 'Shares', capex: 'New gear', ebitda: 'Profit before wear' }[k]}: ${say}`)], url: c.url, cur: c.cur, where: c.where, sic: c.sic, ratio: c.ratio, shares: f.shares == null ? null : Math.round(f.shares / c.ratio * 100) / 100 }; if (c.europe) { file.form = 'yearly report'; file.h.forEach(y => { y.url = c.url; }); } return usable(file) ? file : null;
}
// The extra return people want for the risk of each country, from the same NYU Stern professor. If the page can't be read, the last one stays, with its own date.
async function countries(fx, was) {
  try {
    const r = await fetch('https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/ctryprem.html', { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`NYU answered ${r.status}`); const h = await r.text(), plain = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    const rows = (h.match(/<tr[\s\S]*?<\/tr>/gi) || []).map(x => (x.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(plain)), risk = Object.fromEntries(rows.filter(c => c.length > 4 && /^-?\d+\.\d+%$/.test(c[3])).map(c => [c[0], Math.round(parseFloat(c[3]) * 100) / 1e4])), on = /(?:updated|as of)[^.]{0,40}?((?:January|July|April|October)[a-z]* (?:\d{1,2}, )?\d{4})/i.exec(plain(h))?.[1];
    if (Object.keys(risk).length < 100 || risk.Germany !== 0 || !(risk.Brazil > 0.005 && risk.Brazil < 0.15)) throw new Error('the table has changed shape');
    for (const [ours, theirs] of [['South Korea', 'Korea'], ['Türkiye', 'Turkey'], ['Guernsey', 'Guernsey (States of)'], ['Jersey', 'Jersey (States of)'], ['Macao', 'Macao'], ['Czechia', 'Czech Republic']]) risk[ours] ??= risk[theirs] ?? risk[Object.keys(risk).find(k => k.startsWith(theirs))]; return { risk, riskOn: on || was.riskOn || 'January 2026' };
  } catch (e) { console.log(`Country risk kept from ${was.riskOn}: ${e.message}`); return { risk: was.risk || {}, riskOn: was.riskOn || '' }; }
}
await makeWorld({ app: 'DCFella', root: path.resolve(import.meta.dirname, '..'), turn, more: countries, want: Number(process.argv[2]) || 720 }); process.exit(0);
