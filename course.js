// Twenty slow lessons. One small business, Pip's popcorn cart, is valued from zero, and every number is worked out below.
import { money, pct } from './viz.js';

// ---------- the popcorn cart ----------
const cart = (() => {
  const sales = 5000, costs = 3500, wear = 500, taxRate = 0.2, gear = 600, stock = 100, growth = 0.1, rate = 0.12, later = 0.02, owes = 2000, bank = 500, parts = 100;
  const op = sales - costs - wear, tax = op * taxRate, after = op - tax, free = after + wear - gear - stock;
  const years = [1, 2, 3, 4, 5].map(t => { const f = free * (1 + growth) ** (t - 1); return { t, f, pv: f / (1 + rate) ** t }; });
  const five = years.reduce((a, y) => a + y.pv, 0), tv = years[4].f * (1 + later) / (rate - later), tvPv = tv / (1 + rate) ** 5, all = five + tvPv, own = all - owes + bank;
  return { sales, costs, wear, op, tax, after, gear, stock, free, growth, rate, later, years, five, tv, tvPv, all, owes, bank, own, parts, each: own / parts };
})();
export { cart };
const m = money, C = cart;
const value = (rate, later, growth = C.growth) => { let s = 0, f = 0; for (let t = 1; t <= 5; t++) { f = C.free * (1 + growth) ** (t - 1); s += f / (1 + rate) ** t; } return (s + f * (1 + later) / (rate - later) / (1 + rate) ** 5 - C.owes + C.bank) / C.parts; };
const Y = n => 'Year ' + n;

// beat = [speed, text]. 'slow' beats appear only at the slow speed; 'all' beats appear at every speed.
export const LESSONS = [
  {
    t: 'What is a business?', idea: 'A business is a machine that turns work into money.',
    beats: [['slow', 'Meet Pip. Pip has a popcorn cart in the park.'], ['', 'Pip buys corn, pops it, and sells it in bags. People hand over money. That is a business.'], ['slow', 'You could sell someone one bag of popcorn. You could also sell them the whole cart.'], ['', 'If you buy the whole cart, you get all the money it makes from now on.'], ['all', 'So the big question in this folder is: how much is the whole cart worth?']],
    word: ['Valuation', 'working out what a whole business is worth.'],
    lab: { controls: [{ k: 'y', label: 'Years you keep the cart', min: 1, max: 10, step: 1, v: 3 }], draw: v => ({ type: 'columns', label: 'Money the cart has handed you', items: Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), v: i < v.y ? C.free * (i + 1) : 0, text: i === v.y - 1 ? m(C.free * (i + 1)) : '' })) }), say: v => `If the cart hands you $600 every year, after ${v.y} ${v.y === 1 ? 'year' : 'years'} you have ${m(C.free * v.y)}.` },
    q: { a: 'You buy the whole popcorn cart. What did you really buy?', o: ['One bag of popcorn', 'All the money the cart makes from now on', 'The park it stands in'], c: 1, y: 'You own the machine, so what it makes is yours.' },
    g: ['Hi, I’m Fella. We’ll take this one small step at a time.', 'Slide it. More years, more money.'],
  },
  {
    t: 'Money in', idea: 'Every sale brings money in. Add up all the sales and you have the first number.',
    beats: [['slow', 'One bag costs $5.'], ['', 'Pip sells 1,000 bags in a year. 1,000 bags times $5 is $5,000.'], ['slow', 'There are only two ways to make this number bigger: sell more bags, or ask for more per bag.'], ['all', 'This is money in. It is not what Pip gets to keep. Not yet.']],
    word: ['Revenue', 'all the money customers paid. People also call it sales.'],
    lab: { controls: [{ k: 'n', label: 'Bags sold in a year', min: 200, max: 2000, step: 50, v: 1000, f: x => x.toLocaleString('en-US') }, { k: 'p', label: 'Price of one bag', min: 2, max: 9, step: 0.5, v: 5, f: x => m(x, 2) }], draw: v => ({ type: 'columns', label: 'Sales for the year', items: [{ label: 'Pip’s first plan', v: 5000, text: '$5,000', tone: 'soft' }, { label: 'Your plan', v: v.n * v.p, text: m(v.n * v.p) }] }), say: v => `${v.n.toLocaleString('en-US')} bags at ${m(v.p, 2)} each brings in ${m(v.n * v.p)}.` },
    q: { a: 'Pip sells 10 bags at $5. How much is revenue?', o: ['$15', '$5', '$50'], c: 2, y: '10 times $5 is $50.', n: 'Try multiplying: bags times price.' },
    g: ['Let’s count the money coming in.', 'Move both sliders. Which one changes sales faster?'],
  },
  {
    t: 'Money out', idea: 'To sell popcorn, Pip has to spend money first.',
    beats: [['slow', 'Corn costs money. So do butter, bags, and a helper on Saturdays.'], ['', 'In a year, Pip spends $3,500 on those things.'], ['', '$5,000 came in and $3,500 went out. That leaves $1,500.'], ['all', 'A cart can sell a lot of popcorn and still make nothing, if too much goes out.']],
    word: ['Operating costs', 'what you spend to keep the business running day to day.'],
    lab: { controls: [{ k: 'c', label: 'Costs for the year', min: 1000, max: 6000, step: 100, v: 3500, f: x => m(x) }], draw: v => ({ type: 'steps', label: 'Sales minus costs', items: [{ label: 'Money in', v: 5000, text: '$5,000', total: 1 }, { label: 'Money out', v: -v.c, text: m(-v.c) }, { label: 'Left', v: 5000 - v.c, text: m(5000 - v.c), total: 1, tone: v.c > 5000 ? 'bad' : 'good' }] }), say: v => v.c > 5000 ? `Pip spends more than comes in, and loses ${m(v.c - 5000)}.` : `Pip keeps ${m(5000 - v.c)}. That is ${Math.round((5000 - v.c) / 50)} cents from every dollar of sales.` },
    q: { a: 'Sales are $100. Costs are $70. What is left?', o: ['$30', '$170', '$70'], c: 0, y: '$100 minus $70 is $30.' },
    g: ['Now for the money that leaves.', 'Push costs past $5,000 and see what happens.'],
  },
  {
    t: 'Things wear out', idea: 'A machine gets a little older every year. That is a cost too.',
    beats: [['slow', 'Pip’s popping machine cost $2,500.'], ['slow', 'It will not last forever. After about five years it will be worn out.'], ['', 'So Pip spreads the price over five years. $2,500 split five ways is $500 a year.'], ['', '$1,500 minus $500 of wear leaves $1,000.'], ['all', 'Nobody pays that $500 this year. The machine was paid for long ago. Remember this, because it comes back soon.']],
    word: ['Depreciation', 'the part of a machine you use up each year. It is often written as D&A.'],
    lab: { controls: [{ k: 'p', label: 'Price of the machine', min: 500, max: 5000, step: 100, v: 2500, f: x => m(x) }, { k: 'y', label: 'Years it lasts', min: 1, max: 10, step: 1, v: 5 }], draw: v => ({ type: 'columns', label: 'Machine value left at the end of each year', items: Array.from({ length: 10 }, (_, i) => { const x = Math.max(0, v.p * (1 - (i + 1) / v.y)); return { label: String(i + 1), v: x, text: i < v.y ? m(x) : '', ghost: i < v.y ? v.p * (1 - i / v.y) : null }; }) }), say: v => `The machine loses ${m(v.p / v.y)} of its value each year, for ${v.y} ${v.y === 1 ? 'year' : 'years'}.` },
    q: { a: 'A $1,000 machine lasts 10 years. How much wears out each year?', o: ['$1,000', '$100', '$10'], c: 1, y: '$1,000 split over 10 years is $100 a year.', n: 'Split the price evenly over the years.' },
    g: ['Machines get tired. Let’s count that.', 'The outline is the start of the year. The solid part is the end.'],
  },
  {
    t: 'The tax slice', idea: 'When a business makes a profit, the government takes a slice.',
    beats: [['slow', 'Taxes pay for roads, schools, and the park where Pip’s cart stands.'], ['', 'Pip’s profit is $1,000. The tax rate is 20%, which means 20 cents from every dollar.'], ['', '20% of $1,000 is $200. Pip keeps $800.'], ['all', 'Tax is a slice of the profit, not a slice of all the sales.']],
    word: ['NOPAT', 'profit from running the business, after tax. It stands for net operating profit after tax.'],
    lab: { controls: [{ k: 'p', label: 'Profit before tax', min: 0, max: 3000, step: 100, v: 1000, f: x => m(x) }, { k: 'r', label: 'Tax rate', min: 0, max: 0.4, step: 0.01, v: 0.2, f: x => pct(x) }], draw: v => ({ type: 'slices', label: 'Who gets the profit', items: [{ label: 'Pip keeps', v: v.p * (1 - v.r), text: m(v.p * (1 - v.r)), tone: 'main' }, { label: 'Tax', v: v.p * v.r, text: m(v.p * v.r), tone: 'out' }] }), say: v => `Out of ${m(v.p)}, tax takes ${m(v.p * v.r)} and Pip keeps ${m(v.p * (1 - v.r))}.` },
    q: { a: 'Profit is $500 and the tax rate is 20%. How much is the tax?', o: ['$20', '$400', '$100'], c: 2, y: '20% is one fifth, and one fifth of $500 is $100.', n: '20% means 20 out of every 100. How many hundreds are in $500?' },
    g: ['One slice goes to the government.', 'Try a tax rate of zero, then slide it up slowly.'],
  },
  {
    t: 'Profit is not cash', idea: 'Profit is a score on paper. Cash is money you can hold.',
    beats: [['slow', 'Remember the $500 of wear? We took it away to find the profit.'], ['slow', 'But did Pip hand anyone $500 this year? No. The machine was already paid for.'], ['', 'So that $500 is still in the cash box. We add it back.'], ['', '$800 of profit plus $500 of wear is $1,300 of cash.'], ['all', 'When you value a business, you count cash, because cash is what an owner can actually take home.']],
    word: ['Non-cash cost', 'a cost that lowers profit but takes no money out of the box today.'],
    lab: { controls: [{ k: 'w', label: 'Wear this year', min: 0, max: 1500, step: 50, v: 500, f: x => m(x) }], draw: v => { const a = (1500 - v.w) * 0.8; return { type: 'steps', label: 'From profit to cash', items: [{ label: 'Profit after tax', v: a, text: m(a), total: 1 }, { label: 'Add back wear', v: v.w, text: '+' + m(v.w) }, { label: 'Cash', v: a + v.w, text: m(a + v.w), total: 1, tone: 'good' }] }; }, say: v => `Profit is ${m((1500 - v.w) * 0.8)}, but the cash box has ${m((1500 - v.w) * 0.8 + v.w)}.${v.w > 0 ? ' More wear means less tax, so the box ends up a little fuller.' : ''}` },
    q: { a: 'Why do we add the wear back?', o: ['Because no money left the box for it this year', 'Because the machine is new again', 'Because tax is unfair'], c: 0, y: 'The machine was paid for earlier, so this year’s wear costs no cash.' },
    g: ['This page surprises most people. Take your time.', 'Watch the last bar. It is taller than profit.'],
  },
  {
    t: 'Buying new gear', idea: 'To keep going, a business has to buy new things.',
    beats: [['slow', 'The old popper is wearing out. Pip also wants a second one for busy days.'], ['', 'This year Pip spends $600 on new gear. That is real cash leaving the box.'], ['', '$1,300 minus $600 leaves $700.'], ['slow', 'If Pip bought nothing, there would be more cash today, and a broken cart later.'], ['all', 'Wear is old gear getting used up. New gear is fresh money going out.']],
    word: ['Capital expenditure', 'money spent on things that last for years. People shorten it to CapEx.'],
    lab: { controls: [{ k: 'g', label: 'New gear this year', min: 0, max: 1500, step: 50, v: 600, f: x => m(x) }], draw: v => ({ type: 'steps', label: 'Cash after new gear', items: [{ label: 'Cash', v: 1300, text: '$1,300', total: 1 }, { label: 'New gear', v: -v.g, text: m(-v.g) }, { label: 'Left', v: 1300 - v.g, text: m(1300 - v.g), total: 1, tone: v.g > 1300 ? 'bad' : 'good' }] }), say: v => v.g < 500 ? `Pip spends less than the $500 that wears out. The cart is slowly shrinking.` : v.g === 500 ? 'Pip replaces exactly what wears out. The cart stays the same size.' : `Pip replaces the $500 that wore out, and adds ${m(v.g - 500)} more so the cart can grow.` },
    q: { a: 'Which of these is CapEx?', o: ['Butter for this week', 'A popping machine that lasts five years', 'The Saturday helper’s pay'], c: 1, y: 'It lasts for years. Butter and pay are gone right away.' },
    g: ['Growing carts need new gear.', 'Set gear below $500. What does the note say?'],
  },
  {
    t: 'Money stuck on the shelf', idea: 'Some of your money is stuck in things you have not sold yet.',
    beats: [['slow', 'Pip buys big sacks of corn before the summer.'], ['slow', 'That corn sits on a shelf. The money for it has already gone.'], ['', 'A bigger cart needs a fuller shelf. This year Pip puts $100 more into corn and bags.'], ['', '$700 minus $100 leaves $600.'], ['all', 'We only count the change. Money that was already on the shelf last year does not leave again.']],
    word: ['Working capital', 'money tied up in day-to-day stuff, like stock on the shelf. Its yearly change is written ΔNWC.'],
    lab: { controls: [{ k: 'a', label: 'Shelf last year', min: 0, max: 1000, step: 50, v: 400, f: x => m(x) }, { k: 'b', label: 'Shelf this year', min: 0, max: 1000, step: 50, v: 500, f: x => m(x) }], draw: v => ({ type: 'columns', label: 'Money on the shelf', items: [{ label: 'Last year', v: v.a, text: m(v.a), tone: 'soft' }, { label: 'This year', v: v.b, text: m(v.b) }, { label: v.b >= v.a ? 'Cash out' : 'Cash back', v: Math.abs(v.b - v.a), text: m(Math.abs(v.b - v.a)), tone: v.b >= v.a ? 'out' : 'good' }] }), say: v => v.b > v.a ? `The shelf grew, so ${m(v.b - v.a)} of cash is now stuck there.` : v.b < v.a ? `The shelf shrank, so ${m(v.a - v.b)} of cash came back.` : 'The shelf did not change, so no cash moved.' },
    q: { a: 'The shelf held $300 last year and $350 this year. How much cash got stuck?', o: ['$350', '$650', '$50'], c: 2, y: 'Only the change counts, and it grew by $50.', n: 'We only count how much it changed.' },
    g: ['Look at the shelf. That is money, waiting.', 'Make this year smaller than last year.'],
  },
  {
    t: 'What is really left', idea: 'Put it all together and you get the most important number in this folder.',
    beats: [['slow', 'You already know every step. Let’s walk them in a row.'], ['', 'Start with profit after tax: $800. Add back wear: $500. Take away new gear: $600. Take away the fuller shelf: $100.'], ['all', 'What is left is $600. Pip could take it home and the cart would still be fine next year.'], ['slow', 'Everything from here on is about this one number.']],
    word: ['Free cash flow', 'the cash left after a business has paid for everything it needs.'],
    lab: { controls: [{ k: 's', label: 'Sales', min: 3000, max: 8000, step: 100, v: 5000, f: x => m(x) }, { k: 'g', label: 'New gear', min: 0, max: 1500, step: 50, v: 600, f: x => m(x) }], draw: v => { const p = (v.s * 0.3 - 500) * 0.8, a = p < 0 ? v.s * 0.3 - 500 : p; return { type: 'steps', label: 'Building free cash flow', items: [{ label: 'After tax', v: a, text: m(a), total: 1 }, { label: 'Wear', v: 500, text: '+$500' }, { label: 'Gear', v: -v.g, text: m(-v.g) }, { label: 'Shelf', v: -100, text: '-$100' }, { label: 'Free cash', v: a + 400 - v.g, text: m(a + 400 - v.g), total: 1, tone: a + 400 - v.g < 0 ? 'bad' : 'good' }] }; }, say: v => { const p = v.s * 0.3 - 500, f = (p < 0 ? p : p * 0.8) + 400 - v.g; return f < 0 ? `The cart needs ${m(-f)} of extra money this year.` : `The cart hands its owner ${m(f)} this year.`; } },
    q: { a: 'Which list builds free cash flow?', o: ['Sales plus costs plus tax', 'Profit after tax, plus wear, minus gear, minus the shelf change', 'Only the money customers paid'], c: 1, y: 'That is the whole recipe, and you know every part of it.' },
    g: ['Big page. You already know all the pieces.', 'Lower sales to $3,000. Is there anything left?'],
  },
  {
    t: 'Growing', idea: 'Growth means next year is this year plus a little more.',
    beats: [['slow', 'Pip thinks the cart can grow 10% a year.'], ['', '10% of $600 is $60. So next year is $660.'], ['', 'The year after grows from $660, not from $600. 10% of $660 is $66, which makes $726.'], ['all', 'The bit you add gets bigger each time, because it grows on top of old growth.'], ['slow', 'Nothing grows fast forever. The park only has so many hungry people.']],
    word: ['Growth rate', 'how much bigger something gets in a year, written as a percent.'],
    lab: { controls: [{ k: 'g', label: 'Growth each year', min: -0.1, max: 0.4, step: 0.01, v: 0.1, f: x => pct(x) }], draw: v => ({ type: 'columns', label: 'Free cash flow by year', items: [1, 2, 3, 4, 5].map(t => { const x = 600 * (1 + v.g) ** (t - 1); return { label: Y(t), v: x, text: m(x) }; }) }), say: v => `At ${pct(v.g)} a year, $600 becomes ${m(600 * (1 + v.g) ** 4)} by year 5.` },
    q: { a: '$100 grows 10%, then 10% again. What do you have?', o: ['$121', '$120', '$110'], c: 0, y: '$100 becomes $110, and 10% of $110 is $11.', n: 'Close. The second 10% is 10% of a bigger number.' },
    g: ['Now we look forward in time.', 'Try 40%. Do you think a cart could really do that?'],
  },
  {
    t: 'Guessing five years', idea: 'Nobody can see the future, so we make a careful guess.',
    beats: [['slow', 'A forecast is like a weather report. It is not a promise.'], ['', 'We write down one guess for each of the next five years. For the cart: $600, $660, $726, $799, and $878.'], ['slow', 'Why five? It is far enough to see where things are going, and near enough to have a real opinion.'], ['all', 'A good guess has a reason. “10%, because Pip is adding a second popper” beats “10%, because it sounds nice.”']],
    word: ['Forecast', 'a written guess about the future, with reasons.'],
    lab: { controls: [{ k: 'a', label: 'Growth in the first years', min: 0, max: 0.3, step: 0.01, v: 0.1, f: x => pct(x) }, { k: 'b', label: 'Growth by year 5', min: 0, max: 0.3, step: 0.01, v: 0.1, f: x => pct(x) }], draw: v => { let f = 600; return { type: 'columns', label: 'Forecast', items: [1, 2, 3, 4, 5].map(t => { if (t > 1) f *= 1 + v.a + (v.b - v.a) * (t - 2) / 3; return { label: Y(t), v: f, text: m(f), ghost: 600 * 1.1 ** (t - 1) }; }) }; }, say: v => v.b < v.a ? 'Growth slows down over time. Most real businesses look like this.' : v.b > v.a ? 'Growth speeds up over time. That is rare, so you need a very good reason.' : 'Growth stays the same each year. Simple, and fine for a first guess.' },
    q: { a: 'Which guess is the best one?', o: ['The biggest one', 'The one with a clear reason', 'The one a friend likes'], c: 1, y: 'You can check a reason. You cannot check a wish.' },
    g: ['Let’s write down a careful guess.', 'The outline is Pip’s plan. Draw your own.'],
  },
  {
    t: 'A dollar today', idea: 'A dollar today is worth more than a dollar later.',
    beats: [['slow', 'Would you like $100 now, or $100 in five years?'], ['', 'Now is better. You could put it to work, and it would grow while you wait.'], ['', 'If your money can grow 12% a year, $100 today becomes $112 next year.'], ['all', 'So $112 next year and $100 today are the same thing. The waiting makes the difference.'], ['slow', 'Also, a promise can be broken. Money in your hand cannot.']],
    word: ['Time value of money', 'money you have now is worth more than the same money later.'],
    lab: { controls: [{ k: 'r', label: 'How fast your money can grow', min: 0, max: 0.2, step: 0.01, v: 0.12, f: x => pct(x) }], draw: v => ({ type: 'columns', label: 'What $100 today becomes', items: [0, 1, 2, 3, 4, 5].map(t => ({ label: t ? Y(t) : 'Today', v: 100 * (1 + v.r) ** t, text: m(100 * (1 + v.r) ** t), ghost: 100 })) }), say: v => v.r === 0 ? 'If money could not grow, waiting would cost nothing.' : `$100 today becomes ${m(100 * (1 + v.r) ** 5)} in five years, so waiting for a plain $100 costs you.` },
    q: { a: 'You can have $50 today or $50 next year. Which is worth more?', o: ['Next year', 'They are the same', 'Today'], c: 2, y: 'You could put today’s $50 to work while you wait.' },
    g: ['Here is the idea that makes a DCF work.', 'Set it to zero. Then waiting is free.'],
  },
  {
    t: 'Shrinking future money', idea: 'To compare future money with today’s money, we shrink it.',
    beats: [['slow', 'Last page went forward: $100 today becomes $112 next year.'], ['', 'Now go backward. $112 next year is worth $100 today. We divide by 1.12.'], ['', 'For two years away, divide by 1.12 twice. For three years, three times.'], ['', `The cart’s $660 in year 2 is worth ${m(C.years[1].pv)} today.`], ['all', 'The further away the money is, the smaller it gets.']],
    word: ['Discounting', 'shrinking future money to what it is worth today. That worth is called present value.'],
    lab: { controls: [{ k: 'r', label: 'Shrink rate', min: 0, max: 0.3, step: 0.01, v: 0.12, f: x => pct(x) }], draw: v => ({ type: 'columns', label: 'Future cash and what it is worth today', items: C.years.map(y => ({ label: Y(y.t), v: y.f / (1 + v.r) ** y.t, text: m(y.f / (1 + v.r) ** y.t), ghost: y.f })) }), say: v => `The outline is the cash. The solid part is what it is worth today: ${m(C.years.reduce((a, y) => a + y.f / (1 + v.r) ** y.t, 0))} for all five years.` },
    q: { a: 'Your money can grow 10% a year. What is $110 next year worth today?', o: ['$121', '$100', '$110'], c: 1, y: '$110 divided by 1.10 is $100.', n: 'Go backward in time, so the number should get smaller.' },
    g: ['Same idea, now running backward.', 'Slide the rate up and watch the far years fade.'],
  },
  {
    t: 'Risk', idea: 'The less sure you are, the more you shrink the money.',
    beats: [['slow', 'Imagine two friends promise you $100 next year. One always pays you back. One sometimes forgets.'], ['', 'You would pay less for the forgetful friend’s promise. That is risk.'], ['', 'A popcorn cart is riskier than a bank account. It might rain all summer.'], ['all', 'So we use a higher rate for riskier money. For Pip’s cart, we use 12%.']],
    word: ['Discount rate', 'the yearly rate you shrink by. More risk means a higher rate.'],
    lab: { controls: [{ k: 'r', label: 'How risky does it feel?', min: 0.04, max: 0.25, step: 0.01, v: 0.12, f: x => pct(x) }], draw: v => ({ type: 'columns', label: 'What $100 in five years is worth today', items: [{ label: 'Very safe, 4%', v: 100 / 1.04 ** 5, text: m(100 / 1.04 ** 5), tone: 'soft' }, { label: 'Your rate', v: 100 / (1 + v.r) ** 5, text: m(100 / (1 + v.r) ** 5) }, { label: 'Very risky, 25%', v: 100 / 1.25 ** 5, text: m(100 / 1.25 ** 5), tone: 'soft' }] }), say: v => `A promise of $100 in five years is worth ${m(100 / (1 + v.r) ** 5)} today at ${pct(v.r)}.` },
    q: { a: 'A business gets riskier. What happens to its worth today?', o: ['It goes down', 'It goes up', 'Nothing'], c: 0, y: 'More risk, higher rate, more shrinking, lower worth.' },
    g: ['How sure are you? That is a number too.', 'Same $100. Only the risk changes.'],
  },
  {
    t: 'Whose money is it?', idea: 'The rate comes from the people who paid for the cart.',
    beats: [['slow', 'Pip did not pay for everything alone.'], ['', 'A quarter came from the bank. The bank wants 7.5% a year. Paying a bank lowers Pip’s tax, so it really costs 6%.'], ['', 'Three quarters came from the owners. They take more risk, so they want 14%.'], ['slow', 'Why more risk? The bank gets paid first. Owners get what is left, and sometimes nothing is left.'], ['all', 'Mix them by size: a quarter of 6% plus three quarters of 14% is 12%. That is where our 12% came from.']],
    word: ['WACC', 'the mixed rate that lenders and owners want together. It stands for weighted average cost of capital.'],
    lab: { controls: [{ k: 'd', label: 'Part that came from the bank', min: 0, max: 0.6, step: 0.05, v: 0.25, f: x => pct(x) }, { k: 'e', label: 'What owners want', min: 0.08, max: 0.22, step: 0.01, v: 0.14, f: x => pct(x) }], draw: v => ({ type: 'slices', label: 'Who paid for the cart', items: [{ label: 'Owners, want ' + pct(v.e), v: 1 - v.d, text: pct(1 - v.d), tone: 'main' }, { label: 'Bank, costs 6%', v: v.d, text: pct(v.d), tone: 'soft' }] }), say: v => `The mixed rate is ${pct(v.d * 0.06 + (1 - v.d) * v.e, 1)}.${v.d > 0.45 ? ' Careful: with this much borrowed, owners would really ask for more.' : ''}` },
    q: { a: 'Who usually wants the higher rate?', o: ['The bank', 'The owners', 'The customers'], c: 1, y: 'Owners get paid last, so they ask for more.' },
    g: ['Longest name in the folder. Easy idea.', 'Mix the two rates yourself.'],
  },
  {
    t: 'After year five', idea: 'The cart does not close after year five, so we need one number for all the years after.',
    beats: [['slow', 'We cannot write down a guess for every year forever.'], ['', 'So we say: after year 5, the cash grows slowly, 2% a year, and never stops.'], ['', 'There is a neat trick for that. Take next year’s cash and divide it by the rate minus the growth.'], ['', `Year 6 cash is ${m(C.years[4].f * 1.02)}. Divide by 12% minus 2%, which is 10%. That makes ${m(C.tv)}.`], ['all', `That is worth ${m(C.tv)} in year 5. Shrink it back to today and it is ${m(C.tvPv)}.`], ['slow', 'The slow growth has to be small. Nothing can outgrow the whole world forever.']],
    word: ['Terminal value', 'one number for all the years after your forecast.'],
    lab: { controls: [{ k: 'g', label: 'Growth forever', min: 0, max: 0.06, step: 0.005, v: 0.02, f: x => pct(x, 1) }], draw: v => { const t = C.years[4].f * (1 + v.g) / (0.12 - v.g) / 1.12 ** 5; return { type: 'columns', label: 'Worth today', items: [{ label: 'First five years', v: C.five, text: m(C.five), tone: 'soft' }, { label: 'Every year after', v: t, text: m(t) }] }; }, say: v => v.g > 0.035 ? 'Growing this fast forever would beat the whole economy. Not a safe guess.' : `Growing ${pct(v.g, 1)} forever, the later years are worth ${m(C.years[4].f * (1 + v.g) / (0.12 - v.g) / 1.12 ** 5)} today.` },
    q: { a: 'Which growth is safe to use forever?', o: ['20%', '10%', '2%'], c: 2, y: 'Forever is a long time, so the number has to be small.' },
    g: ['What about year 6? And year 60?', 'Slide it a tiny bit. See how much it moves.'],
  },
  {
    t: 'Add it all up', idea: 'Add the five years to the later years. That is what the whole cart is worth.',
    beats: [['', `The first five years are worth ${m(C.five)} today. The years after are worth ${m(C.tvPv)}.`], ['all', `Together that is ${m(C.all)}. That is the worth of the whole cart.`], ['slow', 'Look at which part is bigger. Most of the worth sits in years we can barely see.'], ['', 'That is normal, and it is a good reason to stay humble about the answer.']],
    word: ['Enterprise value', 'what the whole business is worth, no matter who paid for it.'],
    lab: { controls: [{ k: 'r', label: 'Discount rate', min: 0.08, max: 0.2, step: 0.005, v: 0.12, f: x => pct(x, 1) }], draw: v => { const a = C.years.reduce((s, y) => s + y.f / (1 + v.r) ** y.t, 0), b = C.years[4].f * 1.02 / (v.r - 0.02) / (1 + v.r) ** 5; return { type: 'slices', label: 'Where the worth comes from', items: [{ label: 'First five years', v: a, text: m(a), tone: 'soft' }, { label: 'Every year after', v: b, text: m(b), tone: 'main' }] }; }, say: v => { const a = C.years.reduce((s, y) => s + y.f / (1 + v.r) ** y.t, 0), b = C.years[4].f * 1.02 / (v.r - 0.02) / (1 + v.r) ** 5; return `The whole cart is worth ${m(a + b)}. ${pct(b / (a + b))} of that comes after year 5.`; } },
    q: { a: 'What two parts make up the worth of the whole cart?', o: ['The first five years, and every year after', 'Sales and tax', 'The bank and the park'], c: 0, y: 'Both parts, shrunk to today, then added.' },
    g: ['You just built a DCF. Really.', 'Which part shrinks faster when the rate goes up?'],
  },
  {
    t: 'What you owe', idea: 'Before you count your share, pay back what is owed.',
    beats: [['slow', 'Think of a house. If it is worth $200,000 and you still owe $150,000, your part is $50,000.'], ['', `The cart is worth ${m(C.all)}. Pip owes the bank $2,000, so we take that away.`], ['', 'There is $500 in the cash box. That belongs to the owners, so we add it.'], ['all', `${m(C.all)} minus $2,000 plus $500 is ${m(C.own)}. That is the owners’ part.`]],
    word: ['Equity value', 'what is left for the owners after debts are paid.'],
    lab: { controls: [{ k: 'd', label: 'Owed to the bank', min: 0, max: 9000, step: 250, v: 2000, f: x => m(x) }, { k: 'c', label: 'In the cash box', min: 0, max: 3000, step: 100, v: 500, f: x => m(x) }], draw: v => { const e = C.all - v.d + v.c; return { type: 'steps', label: 'From the whole cart to the owners’ part', items: [{ label: 'Whole cart', v: C.all, text: m(C.all), total: 1 }, { label: 'Owed', v: -v.d, text: m(-v.d) }, { label: 'Cash', v: v.c, text: '+' + m(v.c) }, { label: 'Owners', v: e, text: m(e), total: 1, tone: e < 0 ? 'bad' : 'good' }] }; }, say: v => C.all - v.d + v.c < 0 ? 'Pip owes more than the cart is worth. Nothing is left for the owners.' : `The owners’ part is worth ${m(C.all - v.d + v.c)}.` },
    q: { a: 'A shop is worth $1,000. It owes $300 and has $100 in cash. What is the owners’ part?', o: ['$1,400', '$800', '$600'], c: 1, y: '$1,000 minus $300 plus $100 is $800.', n: 'Take away what is owed, then add the cash.' },
    g: ['The bank gets paid first.', 'How much debt would leave the owners with nothing?'],
  },
  {
    t: 'One slice', idea: 'Cut the owners’ part into equal slices. Now you can compare it with a price.',
    beats: [['', `Pip splits the cart into 100 equal slices. ${m(C.own)} divided by 100 is ${m(C.each, 2)} for each slice.`], ['slow', 'Someone at the park offers you one slice for $50.'], ['', `You think it is worth ${m(C.each, 2)}. The price is $50. That looks like a good deal.`], ['all', 'Price is what you pay. Worth is what you get. They are often different.'], ['slow', 'Because guesses can be wrong, careful buyers wait for a price well below their number.']],
    word: ['Share', 'one equal slice of a company. The gap between worth and price is called upside.'],
    lab: { controls: [{ k: 'p', label: 'Price of one slice', min: 20, max: 120, step: 1, v: 50, f: x => m(x) }], draw: v => ({ type: 'columns', label: 'Price and worth of one slice', items: [{ label: 'Price', v: v.p, text: m(v.p), tone: 'soft' }, { label: 'Worth', v: C.each, text: m(C.each, 2), tone: v.p <= C.each ? 'good' : 'bad' }] }), say: v => v.p <= C.each ? `You pay ${m(v.p)} for something you think is worth ${m(C.each, 2)}. That is ${pct(C.each / v.p - 1)} of upside.` : `You would pay ${m(v.p - C.each, 2)} more than you think it is worth.` },
    q: { a: 'You think a share is worth $40. It sells for $60. What does your work say?', o: ['It is a bargain', 'It must be right, because people pay it', 'It costs more than you think it is worth'], c: 2, y: 'The price is $20 above your number.' },
    g: ['Now we can answer the real question.', 'Find the price where the deal turns bad.'],
  },
  {
    t: 'What if I’m wrong?', idea: 'You will be a little wrong. So look at a range, not just one number.',
    beats: [['slow', 'We guessed the growth. We guessed the rate. Every guess can miss.'], ['', 'So we try a few guesses around ours and write every answer in a small table.'], ['', 'If the deal looks good in almost every box, that is comforting. If it only works in one box, be careful.'], ['all', `Don’t say “it is worth ${m(C.each, 2)}.” Say “it is probably worth somewhere between these two numbers.”`], ['slow', 'You have now met every part of a DCF. That stands for discounted cash flow, and you know what each word means.']],
    word: ['Sensitivity', 'how much the answer moves when a guess moves.'],
    lab: { controls: [{ k: 'g', label: 'Growth for five years', min: 0, max: 0.25, step: 0.01, v: 0.1, f: x => pct(x) }, { k: 'p', label: 'Price of one slice', min: 20, max: 120, step: 1, v: 50, f: x => m(x) }], draw: v => { const rs = [0.1, 0.11, 0.12, 0.13, 0.14], gs = [0.01, 0.02, 0.03], g = rs.map(r => gs.map(x => value(r, x, v.g))); return { type: 'table', label: 'Worth of one slice for different guesses', corner: 'Rate', rows: rs.map(r => pct(r)), cols: gs.map(x => pct(x) + ' later'), cells: g.map(r => r.map(x => m(x))), at: [2, 1], tone: (i, j) => g[i][j] >= v.p ? 'up' : 'down' }; }, say: v => { let n = 0; [0.1, 0.11, 0.12, 0.13, 0.14].forEach(r => [0.01, 0.02, 0.03].forEach(x => { if (value(r, x, v.g) >= v.p) n++; })); return `A slice is worth ${m(v.p)} or more in ${n} of the 15 boxes.`; } },
    q: { a: 'What is the most honest way to share your answer?', o: ['One exact number', 'A range, with your reasons', 'Keep it a secret'], c: 1, y: 'A range shows what you know and what you don’t.' },
    g: ['Last page. It might be the most useful one.', 'Shaded boxes are worth more than the price.'],
  },
];
