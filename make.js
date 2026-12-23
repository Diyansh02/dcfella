// Make a DCF: a small spreadsheet, opened one sheet at a time, with a picture that moves as you type.
import { esc, pct, big, draw } from './viz.js';
import { cloneCases, runCases, fieldBars, setChance, solve, CASES, CASE_NAMES } from './cases.js';
import { fileBase, loadPdf } from './pdf-export.js';
import { exportXlsx } from './xlsx.js';
import { findCompany, findPrice, companyList, rate, industry, countryRisk } from './lookup.js';
import { readMoney, homeOf, inMonths } from './world.js';
import { prices, session, isFresh, nyTime } from './prices.js';
import { findNumber, askKey, canFind, closeFind } from './find.js';

export const DEFAULT_MAKE_INPUTS = {
  companyName: 'Sample Corp', startYear: 2025, rev: 17738.0, g: 0.08, ebitda: 0.25, da: 0.04, capex: 0.05, nwc: 0.01, tax: 0.21,
  rf: 0.0498, erp: 0.045, beta: 1.05, kd: 0.058, dw: 0.15, g_tv: 0.025, mult: 12.0, debt: 4500.0, pref: 0.0, cash: 2200.0, shares: 500.0, price: 68.0, priceAt: null, useExit: false, cases: null, from: null,
};

const num = (v, d = 1) => !isFinite(v) ? 'N/A' : v < 0 ? `(${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })})` : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd0 = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const brief = v => Math.abs(v) < 20 ? usd(v) : usd0(v); // whole dollars, except where the cents are most of the difference
const usd = v => !isFinite(v) ? 'N/A' : (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const FMT = { m: v => num(v), p: v => isFinite(v) ? (v * 100).toFixed(1) + '%' : 'N/A', p0: v => isFinite(v) ? Math.round(v * 100) + '%' : 'N/A', p2: v => isFinite(v) ? (v * 100).toFixed(2) + '%' : 'N/A', x: v => num(v, 2), t: v => num(v) + '×', y: v => String(v), s: v => v, d: usd, f: v => isFinite(v) ? v.toFixed(3) : 'N/A' };

// kind: in (typed), calc (one result), row (one result per year), pick, toggle. from: the rows a formula reads.
const I = (k, label, f, lo, hi, step, hint) => ({ k, kind: 'in', label, f, lo, hi, step, hint });
const R = (k, label, get, words, from, o = {}) => ({ k, kind: 'row', label, get, words, from, f: 'm', ...o });
const K = (k, label, get, words, from, o = {}) => ({ k, kind: 'calc', label, get, words, from, f: 'm', ...o });
// What a banker calls each line. Shown small under the plain name.
const TERM = { companyName: 'Name or ticker', rev: 'Revenue', g: 'Revenue growth', R: 'Revenue', ebitda: 'EBITDA margin', da: 'D&A, % of sales', tax: 'Tax rate', ebitdaR: 'EBITDA', daR: 'D&A', taxes: 'Taxes', nopat: 'NOPAT', capex: 'CapEx, % of sales', nwc: 'Change in NWC, % of sales', daB: 'D&A', capexR: 'CapEx', nwcR: 'Change in NWC', fcf: 'Unlevered free cash flow', rf: 'Risk-free rate', erp: 'Equity risk premium', beta: 'Beta', kd: 'Cost of debt', dw: 'Debt weight', ke: 'Cost of equity', wacc: 'WACC', useExit: 'Terminal value method', g_tv: 'Terminal growth rate', mult: 'Exit multiple, EV/EBITDA', pv: 'Present value of cash flows', pvtv: 'Present value of terminal value, $M', ev: 'Enterprise value, $M', debt: 'Total debt', pref: 'Preferred equity', cash: 'Cash and equivalents', shares: 'Diluted shares', price: 'Share price', eq: 'Equity value, $M', ps: 'Implied value per share' };
const yr = k => r => r.rows.map(x => x[k]);

export const SHEETS = [
  { id: 'sales', name: 'Sales', rows: [
    { k: 'companyName', kind: 'pick', label: 'Company', f: 's', hint: 'Pick one and its reported numbers fill in.' },
    I('rev', 'Sales last year ($M)', 'm', 0, 5e6, 100, 'The last twelve months, in millions. Type 500 for $500 million.'),
    I('g', 'Growth each year', 'p', -0.5, 1, 0.005, 'How fast sales grow in each of the five years. Type 8 for 8%.'),
    { ...I('startYear', 'First year', 'y', 1990, 2100, 1, 'The first of your five years.'), more: 1 },
    R('R', 'Sales', yr('R'), 'Last year’s sales, grown by the growth rate, again and again.', ['rev', 'g'], { strong: 1 }),
  ],
    head: (i, r) => `Sales reach ${big(r.rows[4].R)} by ${r.rows[4].year}.`,
    pic: (i, r) => ({ type: 'columns', label: 'Sales by year', items: [{ label: 'Last year', v: i.rev, text: big(i.rev), tone: 'soft' }, ...r.rows.map(x => ({ label: String(x.year), v: x.R, text: big(x.R) }))] }),
    walk: [['companyName', 'left', 'Pick a real company, or keep the sample one. We’ll build it together.'], ['rev', 'bottom', 'Everything starts with last year’s sales. Blue numbers are yours to change.'], ['g', 'left', 'How fast could sales grow? Drag the slider and watch the chart.'], ['R', 'right', 'This row fills itself in. Click a black number to see where it came from.']] },
  { id: 'profit', name: 'Profit', rows: [
    I('ebitda', 'Profit margin before wear', 'p', -0.5, 0.95, 0.005, 'What is left from each dollar of sales after running costs.'),
    I('da', 'Wear on machines', 'p', 0, 0.5, 0.0025, 'How much its equipment wears out each year, as a part of sales.'),
    I('tax', 'Tax rate', 'p', 0, 0.6, 0.005, 'The slice of profit that goes to tax.'),
    R('ebitdaR', 'Profit before wear', yr('ebitda'), 'Sales × profit margin.', ['ebitda']),
    R('daR', 'Less wear', r => r.rows.map(x => -x.da), 'Sales × wear.', ['da']),
    R('taxes', 'Less tax', r => r.rows.map(x => -x.taxes), '(Profit before wear − wear) × tax rate.', ['ebitdaR', 'daR', 'tax']),
    R('nopat', 'Profit after tax', yr('nopat'), 'Profit before wear − wear − tax.', ['ebitdaR', 'daR', 'taxes'], { strong: 1 }),
  ],
    head: (i, r) => { const x = r.rows[0]; return `From each $1 of sales, ${Math.round(x.nopat / x.R * 100) || 0} cents is profit after tax.`; },
    pic: (i, r) => { const x = r.rows[0]; return { type: 'slices', label: `Where ${x.year} sales go`, items: [{ label: 'Running costs', v: x.R - x.ebitda, text: pct(1 - x.ebitdaM, 1), tone: 'faint' }, { label: 'Wear', v: x.da, text: pct(x.da / x.R, 1), tone: 'soft' }, { label: 'Tax', v: x.taxes, text: pct(x.taxes / x.R, 1), tone: 'out' }, { label: 'Profit after tax', v: x.nopat, text: pct(x.nopat / x.R, 1), tone: 'main' }] }; },
    walk: [['ebitda', 'left', 'Out of every dollar of sales, how much is left after running costs?'], ['tax', 'bottom', 'Then machines wear out, and tax takes a slice.'], ['nopat', 'right', 'Here’s profit after tax. The bar shows where each dollar went.']] },
  { id: 'cash', name: 'Cash', rows: [
    I('capex', 'New gear', 'p', 0, 0.6, 0.0025, 'Spending on buildings, machines and software, as a part of sales.'),
    I('nwc', 'Extra stock on the shelf', 'p2', -0.2, 0.3, 0.0025, 'Extra money tied up in stock and unpaid bills, as a part of sales.'),
    R('nopat', 'Profit after tax', yr('nopat'), 'Carried over from the Profit sheet.', []),
    R('daB', 'Add back wear', yr('da'), 'No cash left the box for it, so it comes back.', []),
    R('capexR', 'Less new gear', r => r.rows.map(x => -x.capex), 'Sales × new gear.', ['capex']),
    R('nwcR', 'Less extra stock', r => r.rows.map(x => -x.dnwc), 'Sales × extra stock.', ['nwc']),
    R('fcf', 'Free cash flow', yr('fcf'), 'Profit after tax + wear − new gear − extra stock.', ['nopat', 'daB', 'capexR', 'nwcR'], { strong: 1 }),
  ],
    head: (i, r, c) => `In ${r.rows[c].year}, ${big(r.rows[c].fcf)} is free to take home.`,
    pic: (i, r, c) => { const x = r.rows[c]; return { type: 'steps', label: `Free cash flow in ${x.year}`, items: [{ label: 'After tax', v: x.nopat, text: big(x.nopat), total: 1 }, { label: 'Wear', v: x.da, text: big(x.da) }, { label: 'Gear', v: -x.capex, text: big(-x.capex) }, { label: 'Stock', v: -x.dnwc, text: big(-x.dnwc) }, { label: 'Free cash', v: x.fcf, text: big(x.fcf), total: 1, tone: x.fcf < 0 ? 'bad' : 'good' }] }; },
    walk: [['capex', 'left', 'Growing costs money. How much goes into new gear?'], ['nwc', 'bottom', 'And how much gets stuck on the shelf?'], ['fcf', 'right', 'Free cash flow. Click a different year and the chart follows you.']] },
  { id: 'rate', name: 'Rate', rows: [
    I('rf', 'Safe rate', 'p2', 0, 0.2, 0.0005, 'What a US government bond pays.'),
    I('erp', 'Extra for owning stocks', 'p2', 0, 0.2, 0.0005, 'What people want on top of the safe rate.'),
    I('beta', 'How bumpy this stock is', 'x', 0, 4, 0.05, '1 moves with the market. 2 moves twice as much.'),
    I('kd', 'What lenders charge', 'p2', 0, 0.3, 0.0005, 'The interest rate on its debt.'),
    I('dw', 'Part paid for by lenders', 'p', 0, 1, 0.005, 'The rest was paid for by the owners.'),
    K('ke', 'What owners want', r => r.ke, 'Safe rate + bumpiness × extra for stocks.', ['rf', 'erp', 'beta'], { f: 'p2' }),
    K('wacc', 'Discount rate', r => r.wacc, 'Owners’ rate and lenders’ rate (after tax), mixed by size.', ['ke', 'kd', 'dw'], { f: 'p2', strong: 1 }),
  ],
    head: (i, r) => `We shrink future money by ${pct(r.wacc, 2)} a year.`,
    pic: (i, r) => ({ type: 'columns', label: 'What $1 is worth today, by year', items: [1, 2, 3, 4, 5].map(t => ({ label: `In ${t} yr`, v: 1 / (1 + r.wacc) ** t, ghost: 1, text: '$' + (1 / (1 + r.wacc) ** t).toFixed(2) })) }),
    walk: [['rf', 'left', 'How much should we shrink future money? Start with the safest rate there is.'], ['beta', 'bottom', 'Then add for risk. A bumpier company gets a higher rate.'], ['wacc', 'right', 'This is the rate we’ll use. See how a dollar fades with time.']] },
  { id: 'later', name: 'Later', rows: [
    { k: 'useExit', kind: 'toggle', label: 'How to price later years', hint: 'Steady growth is the usual choice. The other way pretends you sell the company in year 5.' },
    I('g_tv', 'Growth forever', 'p', -0.05, 0.08, 0.0025, 'Keep it small: 2% to 3% is common.'),
    I('mult', 'Selling price in year 5', 't', 0, 60, 0.5, 'As a number of times that year’s profit before wear.'),
    R('pv', 'Yearly cash, worth today', r => r.pvs, 'Each year’s free cash flow, shrunk by the discount rate from the middle of the year.', []),
    K('pvtv', 'Every year after, worth today', (r, i) => i.useExit ? r.pvTV_E : r.pvTV_G, 'All the years after the fifth, as one number, shrunk back to today.', ['g_tv', 'mult', 'useExit']),
    K('ev', 'Worth of the whole company', r => r.ev, 'The five years + every year after.', ['pv', 'pvtv'], { strong: 1 }),
  ],
    head: (i, r) => isFinite(r.ev) ? `The whole company is worth ${big(r.ev)}.` : 'Growth forever has to be lower than the discount rate.',
    pic: (i, r) => ({ type: 'slices', label: 'Where the worth comes from', items: [{ label: 'First five years', v: r.sumPv, text: big(r.sumPv), tone: 'soft' }, { label: 'Every year after', v: i.useExit ? r.pvTV_E : r.pvTV_G, text: big(i.useExit ? r.pvTV_E : r.pvTV_G), tone: 'main' }] }),
    walk: [['useExit', 'left', 'The company goes on after year five. Let it grow slowly forever, or pretend you sell it.'], ['pv', 'bottom', 'These are your five years, shrunk to today.'], ['ev', 'right', 'Add both parts and you have the whole company.']] },
  { id: 'worth', name: 'Worth', rows: [
    I('debt', 'Debt ($M)', 'm', 0, 5e6, 100, 'What it owes. Lenders get paid first.'),
    I('cash', 'Cash ($M)', 'm', 0, 5e6, 100, 'Money already in the bank.'),
    I('shares', 'Number of shares (M)', 'm', 0, 1e6, 1, 'In millions.'),
    I('price', 'Price today ($)', 'd', 0, 1e6, 1, 'What one share sells for right now.'),
    { ...I('pref', 'Preferred stock ($M)', 'm', 0, 1e6, 10, 'A special kind of share that is paid before the others. Often zero.'), more: 1 },
    K('eq', 'Owners’ part', r => r.eq, 'Whole company − debt − preferred stock + cash.', ['debt', 'pref', 'cash']),
    K('ps', 'Worth of one share', r => r.ps, 'Owners’ part ÷ number of shares.', ['eq', 'shares'], { f: 'd', strong: 1 }),
  ],
    head: (i, r) => i.shares > 0 && isFinite(r.ps) ? (i.price > 0 ? `One share is worth ${usd(r.ps)}, which is ${Math.abs(r.up * 100).toFixed(1)}% ${r.up >= 0 ? 'above' : 'below'} its price.` : `One share is worth ${usd(r.ps)}.`) : 'Add the number of shares to see what one is worth.',
    pic: (i, r) => ({ type: 'steps', label: 'From the whole company to the owners’ part', items: [{ label: 'Company', v: r.ev, text: big(r.ev), total: 1 }, { label: i.pref ? 'Debt, pref.' : 'Debt', v: -i.debt - i.pref, text: big(-i.debt - i.pref) }, { label: 'Cash', v: i.cash, text: big(i.cash) }, { label: 'Owners', v: r.eq, text: big(r.eq), total: 1, tone: r.eq < 0 ? 'bad' : 'good' }] }),
    walk: [['debt', 'left', 'Pay back what’s owed, then count the cash.'], ['shares', 'bottom', 'Cut what’s left into shares.'], ['ps', 'right', 'There’s your answer. Now let’s find out how much to trust it.']] },
  { id: 'whatif', name: 'What if', rows: [],
    pic: (i, r, c, s) => ({ type: 'columns', label: 'One share at each discount rate. For learning, not investment advice.', items: s.rows.map((w, n) => ({ label: pct(w, 1), v: s.grid[n][2], text: isFinite(s.grid[n][2]) ? brief(s.grid[n][2]) : 'N/A', tone: n === 2 ? 'good' : '' })) }),
    head: (i, r, c, s) => { const v = s.grid.flat().filter(isFinite); return v.length ? `One share could be worth ${usd(Math.min(...v))} to ${usd(Math.max(...v))}.` : 'Check the Later and Worth sheets first.'; },
    walk: [[null, 'left', 'Every guess can miss, so here are 25 answers. Yours is in the middle.'], [null, 'right', 'Shaded boxes beat today’s price. That’s a whole DCF. Take it with you?']] },
  { id: 'cases', name: 'Cases', rows: [], head: (i, r, c, s, E) => { const k = runCases(i, E); return !k ? 'One model, three futures: a bad one, a fair one and a great one.' : isFinite(k.target) ? `Weighing all three, one share is worth ${usd(k.target)}${isFinite(k.up) ? `, ${Math.abs(k.up * 100).toFixed(1)}% ${k.up >= 0 ? 'above' : 'below'} its price` : ''}.` : 'One case has no answer yet. Check its growth forever and the number of shares.'; },
    pic: (i, r, c, s, E) => { const k = runCases(i, E), t = k && isFinite(k.target) ? [{ v: k.target, label: `Weighted ${usd(k.target)}`, low: 1 }] : []; return { type: 'range', label: 'How wide the answer gets. For learning, not investment advice.', items: fieldBars(i, E).map(b => ({ ...b, text: `${brief(b.lo)} to ${brief(b.hi)}`, main: b.id === 'cases' })), lines: [...(i.price > 0 ? [{ v: i.price, label: `Today ${usd(i.price)}` }] : []), ...t] }; },
    walk: [['c_g', 'left', 'Three copies of your model. Blue numbers in Bear and Bull are yours to push around.'], ['chance', 'left', 'How likely is each one? The three always add up to 100%.'], ['target', 'right', 'Each answer times its chance gives one price. The bars show how sure we are.']] },
];

// The guesses that differ from case to case. Everything else is shared with the other sheets.
const from = (k, label) => { const q = SHEETS.flatMap(s => s.rows).find(x => x.k === k); return { ...q, k: 'c_' + k, key: k, kind: 'case', label: label || q.label }; };
const caseRows = i => [from('g'), from('ebitda'), from('beta'), i.useExit ? from('mult', 'Selling price in year 5') : from('g_tv'),
  { k: 'chance', kind: 'chance', label: 'Chance it happens', f: 'p0', lo: 0, hi: 1, step: 0.05, hint: 'Change one and the others move, so they always add up to 100%.' },
  { k: 'c_ps', kind: 'caseout', label: 'Worth of one share', f: 'd', words: 'The whole model, run again with the numbers in this column.', from: ['c_g', 'c_ebitda', 'c_beta', 'c_g_tv', 'c_mult'] },
  { k: 'target', kind: 'target', label: 'Weighted price', f: 'd', words: 'Each worth × its chance, added up. Analysts call it a price target.', from: ['c_ps', 'chance'], strong: 1 }];

// Accepts 1,200  $45  8%  (300)  and small sums such as =17000*1.08. Amounts in millions also take 478.83B, 900M, 4.78T and 1,200K.
// In a percent cell, a division such as =171.49B/478.83B is already the share it means.
const SCALE = { k: 1e-3, m: 1, b: 1e3, t: 1e6 };
export function parseCell(raw, f) {
  const scaled = f === 'm' || f[0] === 'p'; let t = String(raw).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u2212\u2013]/g, '-').trim().replace(/^=/, '').replace(/[$,\s×]/g, ''); if (!t) return NaN;
  const neg = /^\(([\d.]+[kmbt]?)\)$/i.exec(t); if (neg) t = '-' + neg[1];
  let i = 0;
  const expr = () => { let v = term(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + term() : v - term(); return v; };
  const term = () => { let v = unit(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * unit() : v / unit(); return v; };
  const unit = () => { if (t[i] === '-') { i++; return -unit(); } if (t[i] === '(') { i++; const v = expr(); if (t[i++] !== ')') return NaN; return v; } const m = /^\d*\.?\d+|^\d+\.?/.exec(t.slice(i)); if (!m) return NaN; i += m[0].length; let v = Number(m[0]); const u = scaled && /^[kmbt]/i.exec(t.slice(i)); if (u) { i++; v *= SCALE[u[0].toLowerCase()]; } if (t[i] === '%') { i++; } return v; };
  const v = expr(); if (i !== t.length) return NaN;
  return f[0] !== 'p' || (t.includes('/') && !/%|\*100\b/.test(t) && Math.abs(v) <= 1.5) ? v : v / 100;
}

let sheet = 0;
export function renderMake(view, ctx) {
  ctx.cleanup();
  const { S, E, guide, store, toast, exportTemplatePdf, getMake, saveMake } = ctx;
  const seen = new Set(store.get('makeSeen', [0])); let sel = null, col = 0, editing = false, walk = 0; const undo = [], opened = new Set();
  const sh = () => SHEETS[sheet], three = () => sh().id === 'cases', rowsNow = () => three() ? caseRows(getMake()) : sh().rows, rowOf = k => rowsNow().find(r => r.k === k);
  view.innerHTML = `<div class="make" data-guide-frame>
    <header class="top"><h1 class="title" tabindex="-1">Make a DCF</h1><p class="reads" id="reads" role="status"></p>
      <div class="takes"><button type="button" class="btn" data-out="pdf">Export PDF</button><button type="button" class="btn quiet" data-out="xlsx">Export Excel</button></div></header>
    <div class="bench">
      <div class="left"><section class="book calm" aria-label="Spreadsheet"><div class="sheets" role="tablist" aria-label="Sheets">${SHEETS.map((s, i) => `<button type="button" role="tab" id="sheet-${i}" data-s="${i}">${s.name}</button>`).join('')}</div>
        <div class="fx"><p id="fx"></p><button type="button" class="okay soft" id="find" hidden>Show me where</button><input type="range" id="nudge" aria-label="Change this number" hidden></div><div class="gridwrap" id="grid"></div></section>
        <div class="src from" id="from" hidden></div></div>
      <figure class="pic" data-guide-side><div id="pic"></div><figcaption id="cap"></figcaption></figure>
    </div></div>`;
  const $ = id => view.querySelector('#' + id), grid = $('grid'), fx = $('fx'), nudge = $('nudge');
  const calc = () => { const i = getMake(); return [i, solve(i, E), E.templateSensitivity(i)]; };
  // one cell, one number: which one it reads, and what changes when it is typed over
  const valOf = (w, c, i) => w.kind === 'case' ? (c === 1 ? i : i.cases[CASES[c]])[w.key] : w.kind === 'chance' ? i.cases.p[c] : i[w.k];
  // A new price also moves the starting guesses that were worked out from the old one, unless the reader has changed them.
  const near = (v, n) => Math.round(v * 10 ** n) / 10 ** n;
  const tame = b => near(Math.min(2.5, Math.max(0.3, b)), 2), wild = b => b > 2.5 || b < 0.3; // some debts (a car maker's loans to buyers) make the estimate useless, so it is held in a sensible range and says so
  const priced = (i, price, how, beta) => {
    const a = i.from?.auto, at = price > 0 ? { day: how.day, by: how.by, at: how.at || null, site: how.site || '' } : null, base = { price, priceAt: at }; if (!a || !(price > 0) || !(i.shares > 0)) return base;
    const d = E.atPrice({ price, shares: i.shares, debt: i.debt, cash: i.cash, ebitda: a.ebitda, bu: a.bu, tax: i.tax }), own = beta || a.own || null, next = { beta: own || tame(d.beta), dw: near(d.wd, 3), mult: near(d.exitMult, 1) };
    return { ...base, ...Object.fromEntries(Object.keys(next).filter(k => i[k] === a[k]).map(k => [k, next[k]])), from: { ...i.from, auto: { ...a, ...next, own, wild: !own && wild(d.beta) } } };
  };
  const patchOf = (w, c, v, i, site) => w.k === 'price' ? priced(i, v, { day: session(), by: 'you', site }) : w.kind === 'case' ? (c === 1 ? { [w.key]: v } : { cases: { ...i.cases, [CASES[c]]: { ...i.cases[CASES[c]], [w.key]: v } } }) : w.kind === 'chance' ? { cases: { ...i.cases, p: setChance(i.cases.p, c, v) } } : { [w.k]: v, ...(w.k === 'companyName' && v !== i.companyName ? { from: null } : {}) }; // a new name means these are no longer that company's filed numbers
  const shape = i => three() ? `${!!i.cases}${i.useExit}` : `${i.useExit}${i.pref > 0}${opened.has(sheet)}${!!i.cases}`;
  // Only the way of pricing later years that is in use, and rarely used numbers only once asked for or not zero.
  const shown = (r, i) => r.k === 'g_tv' ? !i.useExit : r.k === 'mult' ? i.useExit : !r.more || opened.has(sheet) || (r.k === 'pref' && i.pref > 0);

  const old = i => i.price > 0 && i.priceAt && !isFresh(i.priceAt.day);
  async function freshPrice(again) { // the reader's own Finnhub key, for the company on the sheet
    const f = getMake().from; if (!f?.t || homeOf(f.t) || !prices.ready()) return;
    try { const p = await prices.quote(f.t, again), b = await prices.beta(f.t); if (!grid.isConnected || getMake().from?.t !== f.t) return; if (editing) { if (!again) return; finish(true); } commit(priced(getMake(), near(p.price, 2), { day: p.date, by: 'Finnhub', at: p.at }, b), !!again); if (again) guide.react('happy'); }
    catch (e) { if (again && grid.isConnected) toast(e.message); }
  }
  const keyed = () => { if (!grid.isConnected) return; refresh(); if (prices.ready()) { guide.react('excited'); freshPrice(true); } };
  const NAME = { ebitda: 'ebitdaM' }, placeOf = w => { const k = w.key || w.k; return NAME[k] || k; };
  function find(w, c = 0) { // where this number lives on other sites, and a box to put it in
    if (editing) finish(true); const i = getMake(), k = placeOf(w), cell = sel, amount = w.f === 'm' || w.f === 'd'; if (!canFind(k)) return;
    findNumber({ k, t: i.from?.t || '', name: i.from?.name || i.companyName, label: w.label.replace(/ \((\$M|M|\$)\)$/, ''), was: amount ? valOf(w, c, i) : 0, money: w.f === 'm', paid: cash(w), cur: i.from?.cur, ratio: i.from?.ratio, parse: raw => read(w, raw), say: v => w.k === 'shares' ? big(v).replace('$', '') + ' shares' : w.f === 'm' ? big(v) : FMT[w.f](v),
      auto: k === 'price' && i.from?.t && !homeOf(i.from.t) && !prices.ready() ? keyed : null, back: () => { if (grid.isConnected && cell?.isConnected) cell.focus({ preventScroll: true }); }, use: (v, site) => { if (!grid.isConnected) return; commit(patchOf(w, c, v, getMake(), site)); guide.react('happy'); } });
  }

  const cash = w => (w.f === 'm' || w.f === 'd') && w.k !== 'shares'; // a cell that holds an amount of money, so it can be typed in another currency
  function commit(patch, remember = true) { if (remember) { undo.push(getMake()); if (undo.length > 60) undo.shift(); } saveMake({ ...getMake(), ...patch }); refresh(); }

  function build() {
    sel = null; grid.dataset.shape = shape(getMake());
    const s = sh(); seen.add(sheet); store.set('makeSeen', [...seen]);
    view.querySelectorAll('.sheets button').forEach((b, i) => { b.setAttribute('aria-selected', i === sheet); b.tabIndex = i === sheet ? 0 : -1; b.classList.toggle('new', !seen.has(i)); b.hidden = SHEETS[i].id === 'cases' && i !== sheet && !getMake().cases; });
    view.querySelector('.bench').classList.toggle('last', !s.rows.length);
    view.querySelector('.fx').hidden = s.id === 'whatif' || (three() && !getMake().cases);
    if (s.id === 'whatif') { grid.innerHTML = `<div id="sens"></div>${getMake().cases ? '' : '<p class="more"><button type="button" class="link" id="tocases">Add a bad year and a great one</button></p>'}`; if ($('tocases')) $('tocases').onclick = () => open(SHEETS.length - 1); return; }
    if (three()) return buildCases();
    const i = getMake(), rows = s.rows.filter(r => shown(r, i)), some = (...k) => rows.filter(r => k.includes(r.kind)), rest = s.rows.filter(r => !shown(r, i) && r.more), asks = some('in', 'pick', 'toggle'), sums = some('calc'), years = some('row');
    const name = r => `${esc(r.label)}${TERM[r.k] && TERM[r.k] !== r.label ? `<small>${esc(TERM[r.k])}</small>` : ''}`, cell = (r, c, cls, inner = '') => `<td role="gridcell" tabindex="-1" data-k="${r.k}" data-c="${c}" class="${cls}">${inner}</td>`;
    const tile = r => `<tr role="row" data-row="${r.k}" class="${r.strong ? 'strong' : ''}"><th role="rowheader" class="lb">${name(r)}</th>${r.kind === 'pick' ? cell(r, 0, 'in pk', `<input id="co" list="cos" aria-label="Company, by name or ticker" autocomplete="off" spellcheck="false" maxlength="60"><datalist id="cos">${choices().map(c => `<option value="${esc(c.name)} (${esc(c.t)})">${c.w ? esc(c.w) : ''}</option>`).join('')}</datalist>`) : r.kind === 'toggle' ? cell(r, 0, 'in pk', '<select aria-label="How to price later years"><option value="0">Growing forever</option><option value="1">Sold in year 5</option></select>') : cell(r, 0, r.kind === 'calc' ? 'out' : 'in')}</tr>`;
    grid.innerHTML = `<table class="tiles${asks.length === 4 ? ' four4' : ''}" role="grid" aria-label="${s.name}: yours to fill in"><tbody role="rowgroup">${asks.map(tile).join('')}</tbody></table>
      ${rest.length ? `<p class="more"><button type="button" class="link" id="more">More: ${rest.map(r => esc(r.label.replace(/ \(.*/, '').toLowerCase())).join(', ')}</button></p>` : ''}
      ${years.length ? `<div class="scroll"><table class="xl" role="grid" aria-label="${s.name} by year"><thead><tr class="yr"><td class="lb">In $ millions</td>${'<th scope="col" data-y></th>'.repeat(5)}</tr></thead><tbody>${years.map(r => `<tr data-row="${r.k}" class="${r.strong ? 'strong' : ''}"><th scope="row" class="lb">${name(r)}</th>${[1, 2, 3, 4, 5].map(c => cell(r, c, 'out')).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${sums.length ? `<table class="tiles sums" role="grid" aria-label="${s.name}: worked out for you"><tbody role="rowgroup">${sums.map(tile).join('')}</tbody></table>` : ''}`;
    if ($('more')) $('more').onclick = () => { const k = rest[0].k; opened.add(sheet); build(); select(grid.querySelector(`td[data-k="${k}"]`)); };
    const f = rows.find(r => r.kind !== 'pick'); select(grid.querySelector(`td[data-k="${f.k}"]`), false);
  }

  function buildCases() {
    const i = getMake(), rows = caseRows(i), on = !!i.cases;
    const cell = (w, c, cls) => `<td role="gridcell" tabindex="-1" data-k="${w.k}" data-c="${c}" class="${cls}"></td>`;
    const some = on ? rows : rows.filter(w => w.kind === 'case' || w.k === 'c_ps');
    grid.innerHTML = `<table class="xl three" role="grid" aria-label="Cases"><thead><tr class="yr"><td class="lb"></td>${on ? CASE_NAMES.map(c => `<th scope="col">${c}</th>`).join('') : '<th scope="col">Your model</th><td colspan="2"></td>'}</tr></thead>
      <tbody>${some.map((w, n) => `<tr data-row="${w.k}" class="${w.strong ? 'strong' : ''}"><th scope="row" class="lb">${esc(w.label)}</th>${w.kind === 'target' ? `<td role="gridcell" tabindex="-1" colspan="3" data-k="target" data-c="0" class="out"></td>` : on ? [0, 1, 2].map(c => cell(w, c, w.kind === 'caseout' ? 'out' : 'in')).join('') : `<td class="still" data-still="${w.key || 'ps'}"></td>` + (n ? '' : `<td class="clone" colspan="2" rowspan="${some.length}"><button type="button" class="btn" id="clone">Make three cases</button></td>`)}</tr>`).join('')}</tbody></table>`;
    if (on) select(grid.querySelector('td[data-k="c_g"][data-c="0"]'), false); else $('clone').onclick = clone;
  }
  function clone() { commit({ cases: cloneCases(getMake()) }); walk = 0; tour('happy'); }

  function refresh() {
    const [i, r, sens] = calc(), s = sh();
    if (!editing && grid.dataset.shape !== shape(i)) { const k = sel?.dataset.k, on = grid.contains(document.activeElement); build(); const again = k && grid.querySelector(`td[data-k="${k}"]`); if (again && again !== sel) select(again, on); if (!sel) refresh(); return; }
    $('reads').textContent = s.head(i, r, col, sens, E); origin(i.from, i);
    grid.querySelectorAll('[data-y]').forEach((c, n) => { c.textContent = r.rows[n].year; });
    if (three()) grid.querySelectorAll('[data-still]').forEach(t => { const k = t.dataset.still; t.textContent = k === 'ps' ? usd(r.ps) : FMT[rowOf('c_' + k).f](i[k]); });
    const whole = (w, v) => w.f === 'm' && i.rev >= 1000 ? num(v, 0) : FMT[w.f](v); // a big company's millions read easier without decimals
    const k3 = three() && runCases(i, E);
    if (!three() || k3) rowsNow().forEach(w => {
      const tds = grid.querySelectorAll(`td[data-k="${w.k}"]`);
      if (!tds.length) return;
      if (w.kind === 'pick') { const co = $('co'); if (document.activeElement !== co) co.value = i.companyName; }
      else if (w.kind === 'in') { if (!(editing && tds[0] === sel)) tds[0].textContent = w.k === 'price' && !(i.price > 0) ? 'Add it' : FMT[w.f](i[w.k]); tds[0].classList.toggle('gap', w.k === 'price' && !(i.price > 0)); }
      else if (w.kind === 'case' || w.kind === 'chance') tds.forEach((t, c) => { if (!(editing && t === sel)) put(t, FMT[w.f](valOf(w, c, i))); });
      else if (w.kind === 'caseout') tds.forEach((t, c) => put(t, usd(k3.list[c].r.ps)));
      else if (w.kind === 'target') put(tds[0], usd(k3.target));
      else if (w.kind === 'toggle') tds[0].firstElementChild.value = i.useExit ? '1' : '0';
      else if (w.kind === 'calc') put(tds[0], whole(w, w.get(r, i)));
      else if (w.kind === 'row') w.get(r, i).forEach((v, n) => put(tds[n], whole(w, v)));
    });
    const p = s.pic(i, r, col, sens, E); draw($('pic'), p); $('cap').textContent = p.label;
    if (s.id === 'whatif') {
      const cells = sens.grid.map(q => q.map(usd)), up = (a, b) => i.price > 0 && isFinite(sens.grid[a][b]) ? (sens.grid[a][b] >= i.price ? 'up' : 'down') : '';
      draw($('sens'), { type: 'table', label: 'Worth of one share for different guesses', corner: 'Rate', rows: sens.rows.map(v => pct(v, 1)), cols: sens.cols.map(v => pct(v, 1) + ' growth'), cells, at: [2, 2], tone: up });
    }
    bar(); const bad = r.waccError || (!i.useExit && r.tvError); view.querySelector('.make').classList.toggle('bad', !!bad);
  }
  const put = (td, t) => { if (td.textContent !== t) { if (td.textContent) { td.classList.remove('hot'); void td.offsetWidth; td.classList.add('hot'); } td.textContent = t; } };

  function bar() {
    if (!sel) return; const w = rowOf(sel.dataset.k), i = getMake(), c = Number(sel.dataset.c), b = document.createElement('b'); b.textContent = w.label.replace(/ \((\$M|M|\$)\)$/, '');
    const why = w.words ? w.words : (w.k === 'price' && old(i) ? `This price is from ${i.priceAt.day}, and the market has traded since. ` : '') + (w.hint || ''); fx.replaceChildren(b, ' ' + why); $('find').hidden = !(sel.classList.contains('in') && canFind(placeOf(w)));
    nudge.hidden = !(sel.classList.contains('in') && w.step);
    if (!nudge.hidden) { const id = w.k + c, v = valOf(w, c, i), wide = w.hi > 5 && (w.key || w.k) !== 'mult' && w.k !== 'startYear'; const lo = wide ? 0 : w.lo, hi = wide ? Math.max(w.step * 10, nudge.dataset.k === id ? Number(nudge.max) : v * 2 || w.step * 100) : w.hi; nudge.dataset.k = id; nudge.min = lo; nudge.max = hi; nudge.step = wide ? Math.max(w.step / 100, Number((hi / 400).toPrecision(1))) : w.step; nudge.value = v; nudge.style.setProperty('--p', Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)) + '%'); nudge.setAttribute('aria-valuetext', FMT[w.f](v)); nudge.setAttribute('aria-label', w.label); }
  }
  function select(td, focus = true) {
    if (!td) return; if (editing) finish(true);
    grid.querySelectorAll('.sel,.src').forEach(x => x.classList.remove('sel', 'src')); sel = td; td.classList.add('sel');
    grid.querySelectorAll('td[tabindex]').forEach(x => { x.tabIndex = x === td ? 0 : -1; });
    const w = rowOf(td.dataset.k), c = Number(td.dataset.c); if (w.kind === 'row' && c - 1 !== col) { col = c - 1; }
    (w.from || []).forEach(k => grid.querySelectorAll(`td[data-k="${k}"]`).forEach(x => { if (w.kind === 'target' || x.dataset.c === td.dataset.c || (!three() && x.dataset.c === '0')) x.classList.add('src'); }));
    if (focus) (td.querySelector('select,#co') || td).focus({ preventScroll: false }); refresh();
  }
  function edit(start) {
    const w = rowOf(sel.dataset.k); if (!['in', 'case', 'chance'].includes(w.kind) || editing) return; editing = true; const before = getMake(), c = Number(sel.dataset.c), now = valOf(w, c, before);
    const raw = w.f === 's' ? now : w.k === 'price' && !now ? '' : w.f[0] === 'p' ? String(+(now * 100).toFixed(4)) : String(now);
    sel.innerHTML = '<input autocomplete="off" spellcheck="false">'; const inp = sel.firstChild; inp.inputMode = w.f === 's' ? 'text' : 'decimal'; inp.setAttribute('aria-label', w.label);
    inp.value = start ?? raw; inp.focus(); if (start == null) inp.select(); undo.push(before);
    inp.oninput = () => { const v = read(w, inp.value); inp.classList.toggle('no', v === undefined); if (v !== undefined) commit(patchOf(w, c, v, before), false); };
    inp.onblur = () => editing && finish(true); if (start != null) inp.oninput();
    inp._before = before;
  }
  function read(w, raw) { if (w.f === 's') return raw.slice(0, 60); const m = cash(w) ? readMoney(raw) : { text: raw, rate: 1 }, v = m ? parseCell(m.text, w.f) * m.rate : NaN; return isFinite(v) && v >= w.lo - 1e-12 && v <= w.hi + 1e-12 ? (w.k === 'startYear' ? Math.round(v) : v) : undefined; }
  function finish(keep) {
    if (!editing) return; const w = rowOf(sel.dataset.k), inp = sel.querySelector('input'), bad = read(w, inp.value) === undefined, before = inp._before; editing = false;
    if (!keep || bad) saveMake(before);
    if (keep && bad && inp.value.trim()) toast(`${w.label} needs a number from ${FMT[w.f](w.lo)} to ${FMT[w.f](w.hi)}.`);
    if (JSON.stringify(before) === JSON.stringify(getMake())) undo.pop();
    refresh();
  }
  const move = (dr, dc) => {
    const rows = [...grid.querySelectorAll('tbody tr[data-row]')], r = rows.indexOf(sel.parentNode); let c = Number(sel.dataset.c);
    if (dc) { const t = sel.parentNode.querySelector(`td[data-c="${c + dc}"]`); if (t) select(t); if (t || !sel.closest('.tiles')) return; dr = dc; }
    for (let n = r + dr; n >= 0 && n < rows.length; n += dr) { const t = rows[n].querySelector(`td[data-c="${c}"]`) || rows[n].querySelector('td[data-c]'); if (t) { select(t); return; } }
  };
  const nextInput = d => { const all = [...grid.querySelectorAll('td.in')], n = all.indexOf(sel) + d; if (all[n]) { select(all[n]); return true; } return false; };

  grid.addEventListener('pointerdown', e => { const td = e.target.closest('td[data-k]'); if (!td || e.target.closest('input,select')) return; e.preventDefault(); const again = td === sel; select(td); if (again || e.pointerType === 'touch' || td.closest('.tiles')) edit(); });
  grid.addEventListener('focusin', e => { const td = e.target.closest('td[data-k]'); if (td && td !== sel) select(td, false); });
  // The company box always says which company is on the sheets. It empties only while you type, so the whole list shows.
  grid.addEventListener('focusin', e => { if (e.target.id === 'co') { e.target.placeholder = getMake().companyName; e.target.value = ''; } });
  grid.addEventListener('focusout', e => { if (e.target.id === 'co') e.target.value = getMake().companyName; });
  grid.addEventListener('change', e => { if (e.target.id === 'co') { pick(e.target); return; } if (e.target.tagName === 'SELECT') commit({ useExit: e.target.value === '1' }); });
  grid.addEventListener('keydown', e => {
    if (e.target.id === 'co') { if (e.key === 'Enter') { e.preventDefault(); pick(e.target); } else if (e.key === 'Escape') e.stopPropagation(); return; } if (e.target.tagName === 'SELECT') { return; }
    if (editing) { if (e.key === 'Enter') { e.preventDefault(); finish(true); nextInput(e.shiftKey ? -1 : 1) || sel.focus(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); sel.focus(); } else if (e.key === 'Tab') { finish(true); if (nextInput(e.shiftKey ? -1 : 1)) e.preventDefault(); } return; }
    const A = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (A) { e.preventDefault(); move(...A); } else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); edit(); } else if ((e.key === 'Backspace' || e.key === 'Delete') && sel.classList.contains('in')) { e.preventDefault(); edit(''); } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1 && /[\w$€£¥₹₩.(=\-]/.test(e.key) && sel.classList.contains('in')) { e.preventDefault(); edit(e.key); }
  });
  $('find').addEventListener('pointerdown', e => e.preventDefault()); $('find').onclick = () => { if (sel) find(rowOf(sel.dataset.k), Number(sel.dataset.c)); };
  let nudging = false;
  nudge.addEventListener('input', () => { if (!nudging) { nudging = true; undo.push(getMake()); } commit(patchOf(rowOf(sel.dataset.k), Number(sel.dataset.c), Number(Number(nudge.value).toPrecision(8)), getMake()), false); });
  nudge.addEventListener('change', () => { nudging = false; });
  const keys = e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !editing && undo.length) { e.preventDefault(); saveMake(undo.pop()); refresh(); } };
  addEventListener('keydown', keys); ctx.onLeave(() => { if (editing) finish(true); removeEventListener('keydown', keys); closeFind(); });
  const tabs = view.querySelector('.sheets'); tabs.onclick = e => { const b = e.target.closest('[data-s]'); if (b) open(Number(b.dataset.s)); };
  tabs.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && SHEETS[sheet + d] && !$('sheet-' + (sheet + d)).hidden) { open(sheet + d); $('sheet-' + sheet).focus(); } };

  // ---------- starting from a real company ----------
  function choices() { const all = companyList(), has = new Set(all.map(c => c.t)); return [...all, ...Object.values(S.C).filter(c => !has.has(c.t))].map(c => ({ t: c.t, w: c.w, name: S.C[c.t]?.name || c.name })).sort((a, z) => a.name.localeCompare(z.name)); }
  let looking = 0;
  const growthOf = (c, ind, tax, price, mk) => E.defaults({ ...c, bu: ind.bu, tax, price }, mk.rf, mk.erp).g1;
  // What lenders charge comes from how easily profit covers the interest. Some companies don't list their interest, and after a loss the rule gives rates no lender charges.
  function lender(c, rf) {
    const told = c.int > 0, owed = told ? c.int : c.debt * (rf + 0.0111), cover = owed > 0 ? c.ltm.ebit / owed : Infinity;
    return { kd: rf + E.rating(Math.max(1.5, cover)).s, why: cover < 1.5 ? 'low' : !told && c.debt > 0 ? 'none' : '' };
  }
  // Reasons to distrust the answer, read from the numbers on the sheets, so each one goes away once it is dealt with.
  function doubts(i) {
    const ps = E.template(i).ps, m = i.ebitda - i.da, out = [];
    if (i.from?.where && Date.now() - Date.parse(i.from.asof) > 270 * 864e5) out.push(`Its numbers are for the year to ${inMonths(i.from.asof)}. Companies outside the US report in full once a year, so check its website for newer sales and profit.`);
    if (m <= 0) out.push('It made a loss over these twelve months, and this model repeats that every year. Raise the profit margin if you expect it to recover.');
    if (i.capex > 1.5 * i.da && i.capex > 0.02) out.push(`It spends ${i.da > 0 ? `${(i.capex / i.da).toFixed(1)} times as much on new gear as wears out` : 'a lot on new gear'}. This model keeps that up for good, which pulls the answer down. Lower it on the Cash sheet if you expect it to settle.`);
    if (i.ebitda > 0 && i.debt > 8 * i.rev * i.ebitda) out.push('It owes a lot next to its profit. Some of that may belong to a lending business, like a car maker’s loans to buyers, and this kind of DCF doesn’t suit that.');
    if (i.g > 0.2) out.push(`It is set to grow ${(i.g * 100).toFixed(0)}% every year for five years, because it grew fast before. Few companies keep that up.`);
    if (ps < 0) out.push('An answer below zero doesn’t mean the shares are worthless. It means these guesses never pay back the debt.');
    return out;
  }
  const justName = raw => ({ label: 'Use just the name', quiet: 1, fn: () => { commit({ companyName: raw.slice(0, 60), from: null }); guide.say(`${raw.slice(0, 60)} it is. The numbers are still the old ones, so type yours over them.`, { at: 'left' }); } }); // no longer that company's filed numbers
  function pick(box) {
    const done = () => { if (document.activeElement === box) box.closest('td').focus({ preventScroll: true }); box.value = getMake().companyName; };
    const raw = box.value.trim(); if (!raw) return; const low = raw.toLowerCase(), all = choices(), tag = /\(([A-Z0-9.\-]{1,10})\)$/.exec(raw)?.[1];
    const near = all.filter(c => c.name.toLowerCase().startsWith(low)), hit = all.find(c => c.t === tag || c.t === raw.toUpperCase() || c.name.toLowerCase() === low) || (near.length === 1 ? near[0] : null);
    if (!hit && near.length > 1) return guide.say(`${near.length} companies start with “${raw}”. Pick one from the list.`, { at: 'left' });
    if (low === getMake().companyName.toLowerCase()) return done();
    if (!hit && !/^[A-Za-z][A-Za-z0-9.\-]{0,9}$/.test(raw)) { done(); return guide.say(`I couldn’t find “${raw}”. Try its ticker, or use just the name and type its numbers.`, { at: 'left', mood: 'oops', actions: [justName(raw)] }); }
    done(); load(hit ? hit.t : raw.toUpperCase(), raw);
  }
  // Companies from outside the US don't put a market value on their report, so until there is a price: 12 times yearly profit before wear, the model's usual guess, after paying the debt.
  const standIn = c => { const e = c.ltm.ebit + c.ltm.da, whole = e > 0 ? 12 * e : 2 * c.ltm.rev; return Math.max(whole - c.debt + c.cash, whole * 0.2); };
  // With no data folder (the page opened as a file), the yearly figures inside the bundle still work.
  const yearly = t => { const c = S.C[t], l = c?.h.at(-1); return c && { ...c, asof: l.end, form: c.src.form, filed: c.src.filed, url: l.url || c.src.url, notes: [], ltm: { rev: l.rev, ebit: l.ebit, da: l.da || 0, capex: l.capex || 0 }, how: 'saved' }; };
  async function load(t, raw = t) {
    const n = ++looking; guide.say(`Looking up ${S.C[t]?.name || t}.`, { at: 'left', mood: 'think' });
    let c, price, why; try { c = await findCompany(t).catch(e => { const y = yearly(t); if (y) return y; throw e; }); price = await findPrice(t); why = price?.why; if (why) price = null; } catch (e) { if (n === looking && grid.isConnected) { guide.say(prices.ready() ? 'That one didn’t work. Try another company, or type the numbers yourself.' : 'I don’t have that one. Your own free key can fetch any US company, or you can type the numbers yourself.', { at: 'left', mood: 'oops', actions: [...(prices.ready() ? [] : [{ label: 'Use my own key', fn: () => askKey(() => { keyed(); if (prices.ready()) load(t, raw); }) }]), justName(raw)] }); toast(e.message === 'missing' || e instanceof TypeError ? 'That lookup didn’t work. Try again, or type the numbers yourself.' : e.message); } return; }
    if (n !== looking || !grid.isConnected) return; if (editing) finish(true);
    // The market value on the 10-K cover stands in for a price only when setting the starting debt share and multiple.
    const base = rate(E), land = c.where ? countryRisk(c.where) : null, mk = { ...base, erp: base.erp + (land?.v || 0) }, own = S.C[t], ind = industry(c.t) || { bu: own?.bu ?? 0.9, wc: 0.093, name: '', asof: 'January 2026' }, tax = Math.round(E.clamp(c.tax ?? 0.21, 0, 0.45) * 1000) / 1000, at = price ? price.price : c.float ? c.float.v / c.shares : standIn(c) / c.shares, lend = lender(c, mk.rf), g = Math.round(E.clamp(growthOf(c, ind, tax, at, mk), -0.15, 0.45) * 1000) / 1000, d = E.defaults({ ...c, bu: ind.bu, tax, price: at }, mk.rf, mk.erp), m = E.atPrice({ price: at, shares: c.shares, debt: c.debt, cash: c.cash, ebitda: c.ltm.ebit + c.ltm.da, bu: ind.bu, tax }), l = c.ltm, q = (v, n) => Math.round(v * 10 ** n) / 10 ** n, part = (v, hi) => q(E.clamp(v / l.rev, 0, hi), 3), name = own?.name || c.name, auto = { bu: ind.bu, ebitda: q(l.ebit + l.da, 1), own: price?.beta || null, wild: !price?.beta && wild(m.beta), beta: price?.beta || tame(m.beta), dw: q(m.wd, 3), mult: q(m.exitMult, 1), kd: q(lend.kd, 4), lend: lend.why, nwc: q(ind.wc * g / (1 + g), 4), wc: ind.wc, wcOf: ind.wcName || '' };
    commit({ companyName: `${name} (${c.t})`.slice(0, 60), startYear: Number(c.asof.slice(0, 4)) + 1, rev: q(l.rev, 1), g, ebitda: part(l.ebit + l.da, 0.85), da: part(l.da, 0.25), capex: part(l.capex, 0.35), nwc: auto.nwc, tax, rf: mk.rf, erp: q(mk.erp, 5), beta: auto.beta, kd: auto.kd, dw: auto.dw, g_tv: q(d.gT, 3), mult: auto.mult, debt: q(c.debt, 1), pref: 0, cash: q(c.cash, 1), shares: q(c.shares, 1), price: price ? q(price.price, 2) : 0, priceAt: price ? { day: price.date, by: 'Finnhub', at: price.at, site: '' } : null, cases: null,
      from: { t: c.t, name, auto, field: ind.name, fieldOn: ind.asof, erp: mk.erp, erpOn: mk.erpOn, where: c.where || '', cur: c.cur || '', ratio: c.ratio || 1, fx: c.rate || '', land, asof: c.asof, form: c.form, filed: c.filed, url: c.url, live: c.how === 'live', why: String(c.why || '').slice(0, 160), rf: mk.rf, on: mk.on, float: c.float?.filed || '', notes: (c.notes || []).slice(0, 2) } });
    const say = `${name} is loaded: twelve months to ${inMonths(c.asof)}.`;
    const next = { label: 'Next', fn: () => { walk = 1; tour(); } };
    guide.say(price ? `${say} The share price is $${price.price.toFixed(2)}, from ${price.date}. Change anything you disagree with.` : `${say} ${why ? `${why} ` : ''}Only today’s share price is missing.`, { at: 'right', mood: 'happy', actions: price ? [next] : [{ label: 'Add the price', fn: () => find(SHEETS.find(x => x.id === 'worth').rows.find(x => x.k === 'price')) }, next] });
  }
  // Under the sheet: where these numbers came from, and which ones are only starting guesses.
  function origin(f, i) {
    const p = $('from'); p.hidden = !f; if (!f) return; const key = JSON.stringify([f, i.price, i.priceAt, i.beta, i.nwc, i.kd, i.g, i.ebitda, i.da, i.capex, i.debt, i.cash, i.shares, i.rev, i.tax, i.dw, i.g_tv, i.mult, i.useExit, i.rf, i.erp, i.pref, prices.ready(), session()]); if (p.dataset.now === key) return; p.dataset.now = key; const link = document.createElement('a'); link.textContent = f.form === 'yearly report' ? f.form : `SEC ${f.form}`; if (/^https:\/\/(www\.sec\.gov|filings\.xbrl\.org)\//.test(f.url)) link.href = f.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    const a = f.auto, w = i.priceAt, make = (tag, cls, ...kids) => { const x = document.createElement(tag); if (cls) x.className = cls; x.append(...kids); return x; }, late = old(i), was = p.querySelector('details')?.open;
    const tell = make('span', late ? 'old' : '', !(i.price > 0) ? 'Share price: not filled in yet.' : !w ? 'Share price: typed by you, with no date.' : `Share price: ${usd(i.price)}${w.by === 'you' ? `, typed by you${w.site ? ` from ${w.site}` : ''} for ${w.day}` : ` from Finnhub, ${w.at ? nyTime(new Date(w.at)) : w.day}`}.${late ? ' The market has traded since, so check it again.' : ''}`);
    const b = make('button', 'link', prices.ready() ? 'Refresh the price' : 'Fill in prices for me'); b.type = 'button'; b.onclick = () => prices.ready() ? freshPrice(true) : askKey(keyed);
    const beta = !a ? 'Beta: a starting guess.' : i.beta !== a.beta ? 'Beta: yours.' : a.own ? 'Beta: measured by Finnhub.' : `Beta: NYU Stern’s average for ${f.field ? `its industry, ${f.field}` : 'the whole market'}, ${f.fieldOn}, plus the effect of its own debt.${a.wild ? ` Check this one: its debt makes the estimate unreliable, so it is held at ${a.beta}. Click it on the Rate sheet and press “Show me where” to look up the real one.` : ''}`;
    const rows = [`Safe rate: the US Treasury’s 10-year rate, ${(f.rf * 100).toFixed(2)}% in ${inMonths(f.on)}.`, f.erpOn && `Extra for owning stocks: ${(f.erp * 100).toFixed(2)}%, worked out by NYU Stern in ${inMonths(f.erpOn)}${f.land?.v ? `. That includes ${(f.land.v * 100).toFixed(2)}% for the risk of ${f.land.name}, updated ${inMonths(f.land.on)}` : ''}.`, f.where && !f.land?.name && `NYU Stern has no country risk for ${f.where}, so none is added.`, f.fx && `Dollars: it reports in ${f.cur}. Every amount uses one rate, ${inMonths(f.fx).replace(' rate for ', ' rate from ')}, so its growth is its growth in ${f.cur}.`, f.ratio !== 1 && f.ratio && `Shares: one US share stands for ${Number(f.ratio.toFixed(4))} ordinary shares, so the count and the price are both for US shares.`, beta, f.fieldOn && (a?.kd != null && i.kd !== a.kd ? 'What lenders charge: yours.' : `What lenders charge: the safe rate plus NYU Stern’s January 2026 extra for a company that can cover its interest this well.${a?.lend === 'low' ? ' Check this one: its profit barely covers its interest, or doesn’t, so the rule stops working and the rate is held at a B rating.' : a?.lend === 'none' ? ' Its filing doesn’t give interest as one number, so I estimated it from its debt.' : ''}`), `Debt share and selling price: worked out from ${i.price > 0 || (!f.float && !f.where) ? 'the share price' : f.where ? 'a stand-in, 12 times its yearly profit before wear, until you add a price' : `the market value in its yearly report filed in ${inMonths(f.float)}, until you add a price`}.`, a?.wc == null || i.nwc !== a.nwc ? 'Extra stock: yours.' : `Extra stock: ${a.wcOf ? `companies in ${a.wcOf}` : 'companies outside finance'} keep about ${(a.wc * 100).toFixed(1)}% of sales tied up (NYU Stern, ${f.fieldOn}), applied to the sales it adds each year.`, 'Growth: a starting guess from its past. This one is your call.', ...f.notes.map(n => `Check: ${n}`), 'Anything you change is yours, not the SEC’s.'].filter(Boolean);
    const warn = doubts(i), more = make('details', '', make('summary', '', 'Where the other numbers come from'), make('ul', '', ...rows.map(r => make('li', '', r)))); more.open = !!was;
    p.replaceChildren(make('p', '', `${f.name}: twelve months to ${inMonths(f.asof)}, from its `, link, `${f.live ? ', looked up just now' : f.why ? ` (saved copy, because the live lookup failed: ${f.why.replace(/\.$/, '')})` : ''}. `, tell, ' ', ...(f.t && !homeOf(f.t) ? [b] : [])), ...(warn.length ? [make('div', 'doubt', make('p', '', 'Before you trust this answer:'), make('ul', '', ...warn.map(w => make('li', '', w))))] : []), more);
  }
  async function exportNow(kind) {
    if (kind === 'pdf' && !window.jspdf) { try { await loadPdf(); } catch (err) { guide.react('worried'); toast(err.message); return; } if (!grid.isConnected) return; }
    const [i, r, s] = calc(), k = runCases(i, E), more = k && { cases: k.list, target: k.target, up: k.up, bars: fieldBars(i, E) };
    try {
      const f = kind === 'xlsx' ? exportXlsx(i, E, fileBase(i.companyName)) : exportTemplatePdf(i, r, s, more);
      const other = kind === 'xlsx' ? ['Export PDF', 'pdf'] : ['Export Excel', 'xlsx'];
      guide.say(kind === 'xlsx' ? `Saved as ${f}. Change a blue number and it all recalculates.` : k ? `Saved as ${f}. Your three cases are on page two.` : `Saved as ${f}. Want bear and bull on page two?`, { at: 'bottom', mood: 'excited', actions: [k || three() ? { label: other[0], fn: () => exportNow(other[1]) } : { label: 'Show me cases', fn: () => open(SHEETS.length - 1) }, { label: 'Master a DCF', quiet: 1, fn: () => ctx.go('#master') }] });
    } catch (err) { guide.react('worried'); toast(err.message || 'The file did not save. Try again.'); }
  }
  view.querySelector('.takes').onclick = e => { const b = e.target.closest('[data-out]'); if (b) { if (editing) finish(true); exportNow(b.dataset.out); } };
  function reset() { commit({ ...DEFAULT_MAKE_INPUTS }); open(0); toast('Back to the sample company. Press ⌘Z to undo.'); }
  const MOOD = { sales: 'happy', profit: '', cash: 'think', rate: 'think', later: 'wow', worth: 'proud', whatif: 'worried', cases: 'think' };
  function tour(mood) {
    const again = { label: 'Copy the model again', fn: clone }, over = { label: 'Start over', fn: reset }, key = { label: 'Prices for me', fn: () => askKey(keyed) };
    if (three() && !getMake().cases) return guide.say('Want me to copy your model into a bad year, a fair one and a great one?', { at: 'left', mood: 'think', menu: [over], actions: [{ label: 'Make three cases', fn: clone }] });
    const w = sh().walk[walk]; if (!w) return; const lastStep = walk === sh().walk.length - 1, end = lastStep && (three() || (sh().id === 'whatif' && !getMake().cases));
    if (w[0]) select(grid.querySelector(`td[data-k="${w[0]}"]`), false);
    guide.say(w[2], { at: w[1], mood: typeof mood === 'string' ? mood : walk ? '' : MOOD[sh().id], menu: three() ? [again, key, over] : [key, over], actions: end ? [{ label: 'Export PDF', fn: () => exportNow('pdf') }, { label: 'Export Excel', fn: () => exportNow('xlsx') }] : [{ label: lastStep ? `Go to ${SHEETS[sheet + 1].name}` : 'Next', fn: () => { if (lastStep) open(sheet + 1); else { walk++; tour(); } } }] });
  }
  function open(n) { if (editing) finish(true); sheet = n; walk = 0; col = 0; $('pic').innerHTML = ''; $('pic').className = ''; delete $('pic').dataset.t; build(); refresh(); tour(); }
  loadPdf().catch(() => {}); // ready before it is asked for; the export tries again if this fails
  open(sheet); { const i = getMake(); if (i.priceAt?.by === 'Finnhub' && (old(i) || Date.now() - (i.priceAt.at || 0) > 6e5)) freshPrice(); }
}
