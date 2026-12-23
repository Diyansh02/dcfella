// Short, true things the buddy likes to share. The company ones are worked out from the filings in data/companies.json.
const FACTS = [
  ['The first spreadsheet for personal computers was VisiCalc, in 1979. People bought an Apple II just to run it.', 'wow'],
  ['Double a penny every day. On day 30 you have $5,368,709.12.', 'excited'],
  ['Money growing 8% a year doubles in about 9 years. Divide 72 by the rate and you get the years.', 'proud'],
  ['John Burr Williams wrote down the idea behind the DCF in 1938. No calculator, just patience.', 'think'],
  ['The word “company” comes from Latin for sharing bread together. I approve.', 'happy'],
  ['At a 10% rate, a dollar you get 50 years from now is worth less than one cent today.', 'wow'],
  ['Investors traded shares of the Dutch East India Company in Amsterdam in the early 1600s.', 'think'],
  ['Excel came out in 1985, on the Mac. Windows had to wait two years.', 'wink'],
  ['Luca Pacioli described double-entry bookkeeping in 1494. He was a friar who taught Leonardo da Vinci maths.', 'proud'],
  ['A stock with a beta of zero doesn’t care what the market does. I have a beta of zero before breakfast.', 'wink'],
  ['Every US public company’s yearly report is free to read on the SEC’s website.', 'happy'],
  ['Changing the discount rate by one point can move a DCF by 20% or more. Handle it gently.', 'worried'],
  ['EBITDA sounds like a sneeze. Bless you.', 'wink'],
  ['My favourite number is free cash flow. It never pretends.', 'love'],
];
let bag = [];
export function nextFact(C = {}) {
  const own = Object.values(C).filter(c => c.h?.length);
  if (own.length && Math.random() < 0.4) {
    const c = own[Math.floor(Math.random() * own.length)], l = c.h.at(-1), cents = Math.round(l.ebit / l.rev * 100), a = c.h.at(-4);
    if (Math.random() < 0.5 && a && a.rev > 0) { const x = l.rev / a.rev; return x >= 1.5 ? [`${c.name}’s sales are ${x.toFixed(1)} times what they were in ${a.fy}.`, 'wow'] : [`${c.name} sold $${(l.rev / 1000).toFixed(1)} billion in its ${l.fy} year. In ${a.fy} it was $${(a.rev / 1000).toFixed(1)} billion.`, 'think']; }
    return cents > 0 ? [`Out of every $1 of sales, ${c.name} kept ${cents} cents as operating profit in its ${l.fy} year.`, cents > 25 ? 'wow' : 'think'] : [`${c.name} lost money on its operations in its ${l.fy} year. Big names have hard years too.`, 'worried'];
  }
  if (!bag.length) bag = FACTS.map(f => [f, Math.random()]).sort((a, b) => a[1] - b[1]).map(f => f[0]);
  return bag.pop();
}
