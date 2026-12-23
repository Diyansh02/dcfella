// One quote at the bottom of the folders page. Each visit shows the next one, and it stays put while the page is open.
const QUOTES = [
  ["\"A stock is worth the present value of all the dividends ever to be paid upon it, no more, no less.\"", "— John Burr Williams, The Theory of Investment Value (1938)"],
  ["\"Intrinsic value can be defined simply: It is the discounted value of the cash that can be taken out of a business during its remaining life.\"", "— Warren Buffett, An Owner's Manual (1996)"],
  ["\"When you think about value from that perspective, all that really matters is the long-term discounted free cash flow. It's just a function of how much cash you should expect the company to be able to pay out to its shareholders over its life, discounted back to the present.\"", "— Richard Lawson, Wizards of Wall Street"],
  ["\"At the end of the day, the intrinsic value, determined by the present value of future cash flows, attracts the price like a magnetic force.\"", "— Michael Mauboussin & Dan Callahan, Everything Is a DCF Model (2021)"],
  ["\"Asset prices should equal expected discounted cashflows.\"", "— John Cochrane, \"Discount Rates,\" AFA Presidential Address (2011)"],
  ["\"The central question for positive financial economics is valuation – what is the value today of a set of future prospective cash flows?\"", "— William Sharpe, lecture at Trinity University (1992)"],
  ["\"We can't compensate what we can't predict with a higher discount rate.\"", "— Peter Bevelin, The Bevelin Letters"],
];
let turn;
try { const n = Number(localStorage.getItem('dcfella.v3.quote')) || 0; turn = Math.abs(Math.trunc(n)) % QUOTES.length; localStorage.setItem('dcfella.v3.quote', String((turn + 1) % QUOTES.length)); }
catch { turn = Math.floor(Math.random() * QUOTES.length); }
export function quoteLine() {
  const box = document.createElement('figure'), said = document.createElement('blockquote'), from = document.createElement('figcaption');
  box.className = 'quote'; [said.textContent, from.textContent] = QUOTES[turn]; box.append(said, from); return box;
}
