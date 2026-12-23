// One company, ready for the model: yearly history plus the last twelve months, all read from its SEC filings.
// Pure: no network. Anything that can't be read stays null. Nothing is estimated here.
import { reader, fromFacts, latest, filingUrl } from './edgar.js';

const M = 1e6, days = e => (Date.parse(e.end) - Date.parse(e.start)) / 864e5 + 1;
const TAGS = {
  rev: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'SalesRevenueNet'],
  ebit: ['OperatingIncomeLoss'],
  da: ['DepreciationDepletionAndAmortization', 'DepreciationAmortizationAndAccretionNet', 'DepreciationAndAmortization', 'DepreciationAmortizationAndOther'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets', 'PaymentsToAcquireOtherPropertyPlantAndEquipment'],
  ocf: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  pre: ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments'],
  taxes: ['IncomeTaxExpenseBenefit'],
  int: ['InterestExpense', 'InterestExpenseNonoperating', 'InterestExpenseDebt'],
};
const NAME = { sales: 'Sales', ebitda: 'EBITDA', ebit: 'EBIT', shares: 'Shares', netDebt: 'Net debt' };
const big1 = v => v == null ? null : Math.round(v * 10) / 10;

export function fromSec(facts, pages = {}, today) { // pages.foreign: a company from outside the US, whose yearly report is a 20-F or 40-F
  const R = reader(facts), last = latest(facts); if (!last) return null;
  const years = tag => R.list(tag).filter(e => e.start && days(e) >= 340 && days(e) <= 385 && (pages.foreign ? /^(20-F|40-F)/ : /^10-K/).test(e.form));
  // sales: the largest of the totals a filing gives for that year. Other lines: the first tag that has that year.
  const at = (k, end) => { const got = TAGS[k].map(t => years(t).find(e => e.end === end)).filter(Boolean); if (!got.length) return null; return k === 'rev' ? got.reduce((a, b) => b.val > a.val ? b : a) : got[0]; };
  const ends = [...new Set(TAGS.rev.flatMap(t => years(t).map(e => e.end)))].sort().slice(-6);
  // no operating profit line: pre-tax profit plus interest, the same rule the last twelve months use
  const h = ends.map(end => { const g = Object.fromEntries(Object.keys(TAGS).map(k => [k, at(k, end)])), v = k => g[k] ? g[k].val / M : null; return { fy: end.slice(0, 4), end, rev: v('rev'), ebit: v('ebit') ?? (v('pre') != null && v('int') != null ? v('pre') + v('int') : null), da: v('da'), capex: v('capex'), ocf: v('ocf'), pre: v('pre'), taxes: v('taxes'), int: v('int'), url: g.rev && filingUrl(facts.cik, g.rev.accn) }; });
  const now = fromFacts(facts, today, pages), v = now.v, bridge = now.src.netDebt?.bridge || [];
  const capex = R.first(TAGS.capex, t => R.ltm(t, now.ref)), split = s => bridge.filter(b => b[1] * s > 0).reduce((a, b) => a + Math.abs(b[1]), 0);
  // tax actually booked over the last three profitable years, kept between 12% and 30% so one odd year can't bend the model
  const paid = h.slice(-3).filter(y => y.pre > 0 && y.taxes != null), rate = paid.length ? paid.reduce((a, y) => a + y.taxes, 0) / paid.reduce((a, y) => a + y.pre, 0) : null;
  const float = Object.values(facts.facts.dei?.EntityPublicFloat?.units || {}).flat().filter(x => !pages.foreign && /^10-K/.test(x.form) && x.val > 0).sort((a, b) => a.filed < b.filed ? -1 : 1).at(-1);
  const notes = ['sales', 'ebitda', 'ebit', 'shares', 'netDebt'].filter(k => now.src[k]?.flag === 'check').map(k => `${NAME[k]}: ${now.src[k].note}`);
  return {
    asof: now.ref, form: last.form, filed: last.filed, url: filingUrl(facts.cik, last.accn), notes,
    ltm: { rev: big1(v.sales), ebit: big1(v.ebit), da: v.ebitda != null && v.ebit != null ? big1(v.ebitda - v.ebit) : null, capex: big1(capex?.v ?? null) },
    debt: v.netDebt == null ? null : big1(split(1)), cash: v.netDebt == null ? null : big1(split(-1)), shares: v.shares == null ? null : Math.round(v.shares * 100) / 100,
    tax: rate == null ? null : Math.round(Math.min(0.3, Math.max(0.12, rate)) * 1000) / 1000, int: big1(h.at(-1)?.int ?? null),
    float: float ? { v: Math.round(float.val / M), on: float.end, filed: float.filed } : null,
    h: h.map(({ pre, taxes, int, ...y }) => Object.fromEntries(Object.entries(y).map(([k, x]) => [k, typeof x === 'number' ? big1(x) : x]))),
  };
}
// The model needs all of these. Banks and insurers have no operating profit line, so they fall out here, which is right: a DCF of this kind doesn't suit them.
// A company from outside the US has `cur`, its currency, and no market value on its cover.
// The cover's market value only counts if it gives a believable price per share: some filings get its units wrong too.
const sane = c => c.ltm.ebit <= c.ltm.rev && c.ltm.da >= 0 && c.ltm.capex >= 0 && c.debt >= 0 && c.cash >= 0 && (c.cur ? true : c.float.v / c.shares > 0.3 && c.float.v / c.shares < 10000);
export const usable = c => !!c && [c.ltm.rev, c.ltm.ebit, c.ltm.da, c.ltm.capex, c.debt, c.cash, c.shares, c.cur || c.float?.v].every(x => x != null) && c.ltm.rev > 0 && c.shares > 0 && c.h.length >= (c.cur ? 2 : 3) && c.h.at(-1).ebit != null && c.h.at(0).rev > 0 && sane(c);
