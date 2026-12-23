// Adds each company's public float (the market value printed on the cover of its yearly report) to data/companies.json.
// It gives the model a free, dated starting point for the debt share and the exit multiple. No share prices are stored.
// Run: SEC_CONTACT=you@example.com node scripts/fetch-float.mjs
import fs from 'node:fs';
import path from 'node:path';

const file = path.join(path.resolve(import.meta.dirname, '..'), 'data/companies.json'), C = JSON.parse(fs.readFileSync(file, 'utf8'));
const who = process.env.SEC_CONTACT; if (!/\S+@\S+\.\S+/.test(who || '')) throw new Error('Set SEC_CONTACT to your email. SEC asks every program for one.');
for (const c of Object.values(C)) {
  const r = await fetch(`https://data.sec.gov/api/xbrl/companyconcept/CIK${String(c.cik).padStart(10, '0')}/dei/EntityPublicFloat.json`, { headers: { 'User-Agent': `DCFella ${who}` }, redirect: 'error' });
  delete c.price; delete c.float;
  if (r.ok) { const l = Object.values((await r.json()).units).flat().filter(x => /^10-K/.test(x.form) && x.val > 0).sort((a, b) => a.filed < b.filed ? -1 : a.filed > b.filed ? 1 : a.end < b.end ? -1 : 1).at(-1); if (l) c.float = { v: Math.round(l.val / 1e6), on: l.end, filed: l.filed }; }
  if (!c.float) console.log(`${c.t}: no public float (${r.status})`);
  await new Promise(f => setTimeout(f, 130));
}
fs.writeFileSync(file, JSON.stringify(C)); console.log(`Done: ${Object.values(C).filter(c => c.float).length} of ${Object.keys(C).length}.`);
