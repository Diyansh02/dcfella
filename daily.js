// The 60-second call: one company with its name hidden, four numbers, one question, then the truth.
// Everything comes from the yearly reports in data/companies.json. Nothing here is made up.
import { esc, big, pct, draw } from './viz.js';

const LEVELS = [[0, 'Intern'], [250, 'Analyst'], [700, 'Associate'], [1500, 'Vice president'], [2800, 'Director'], [4600, 'Partner'], [7000, 'Fella']];
export const levelOf = xp => { let n = 0; LEVELS.forEach((l, k) => { if (xp >= l[0]) n = k; }); return { n: n + 1, name: LEVELS[n][1], from: LEVELS[n][0], next: LEVELS[n + 1] || null }; };
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const KIND = { grow: { opts: ['It shrank', 'Up 0% to 25%', 'Up 25% to 75%', 'Up more than 75%'], cut: [0, 0.25, 0.75] }, price: { opts: ['Less than 5% a year', '5% to 12% a year', '12% to 20% a year', 'More than 20% a year'], cut: [0.05, 0.12, 0.2] } };
const WHO = { Semis: 'A chip company', Tech: 'A tech company', Health: 'A health company', Fintech: 'A payments company', Industrial: 'An industrial company', Consumer: 'A consumer company' };
const spot = (cut, v) => cut.filter(c => v >= c).length;

// Every fair question about one company. A year counts only when the three years after it are all there.
export function questionsFor(c, E) {
  const h = c.h, out = [];
  for (let i = 1; i + 3 < h.length; i++) {
    const run = h.slice(i - 1, i + 4), y = h[i];
    if (run.some((q, k) => !(q.rev > 0) || (k && Number(q.fy) - Number(run[k - 1].fy) !== 1)) || [y.ebit, y.ocf, y.capex].some(v => v == null)) continue;
    const v = h[i + 3].rev / y.rev - 1; out.push({ t: c.t, kind: 'grow', i, v, right: spot(KIND.grow.cut, v) });
  }
  if (!(c.price > 0)) return out; // the free data has no share prices, so the price question needs one supplied
  const l = h.at(-1), p = h.at(-2), d = E.defaults(c), g = E.impliedGrowth(c, d);
  if (isFinite(g) && g > -0.29 && g < 0.99 && p?.rev > 0 && l.ocf != null && l.capex != null) out.push({ t: c.t, kind: 'price', i: h.length - 1, v: g, right: spot(KIND.price.cut, g) });
  return out;
}
// The same company for everyone on the same day. All of them get a turn before any comes back.
export function questionOfDay(day, C, E) {
  const all = Object.keys(C).sort(), n = all.length, round = Math.floor(day / n), rnd = E.mulberry(round * 7919 + 17), deck = all.map(t => [t, rnd()]).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  for (let k = 0; k < n; k++) {
    const qs = questionsFor(C[deck[(day + k) % n]], E), want = qs.filter(q => q.kind === (day % 4 === 3 ? 'price' : 'grow')), from = want.length ? want : qs;
    if (from.length) return from[Math.floor(E.mulberry(day * 104729 + 5)() * from.length)];
  }
  return null;
}
// Right pays 100 and up to 50 for speed. One step away still pays: close counts in valuation.
export function score(right, pick, secs, streak, practice) {
  if (pick < 0) return practice ? 0 : 5;
  const off = Math.abs(right - pick), base = off === 0 ? 100 + Math.round(Math.max(0, Math.min(60, secs)) * 50 / 60) : off === 1 ? 40 : 10;
  return practice ? Math.round(base / 5) : base + (off === 0 ? Math.min(50, (streak - 1) * 10) : 0);
}

export function renderDaily(view, ctx) {
  ctx.cleanup();
  const { S, E, guide, store } = ctx, day = dayNumber(), fresh = { xp: 0, streak: 0, best: 0, played: 0, right: 0, last: 0, today: null };
  let st = { ...fresh, ...store.get('daily', {}) }, timer = 0;
  const save = () => store.set('daily', st), stop = () => clearInterval(timer); ctx.onLeave(stop);
  const frame = body => { stop(); view.innerHTML = `<div class="folder solo" data-guide-frame><article class="paper daily">${body}</article></div>`; };
  const $ = s => view.querySelector(s);
  const rank = () => { const l = levelOf(st.xp), p = l.next ? (st.xp - l.from) / (l.next[0] - l.from) : 1; return `<div class="rank"><b>Level ${l.n}, ${l.name}</b><span>${l.next ? `${(l.next[0] - st.xp).toLocaleString('en-US')} points to ${l.next[1]}` : 'The top. Well done.'}</span><div class="meter" role="img" aria-label="${Math.round(p * 100)}% of the way to the next level"><i style="width:${(p * 100).toFixed(1)}%"></i></div></div>`; };
  const streakLine = n => n > 1 ? `${n} days in a row.` : 'Come back tomorrow to start a streak.';

  function intro() {
    const live = st.last === day - 1 && st.streak > 0;
    frame(`<h1 class="title" tabindex="-1">The 60-second call</h1><p class="idea">One real company with its name hidden. Four numbers, one question, one minute.</p><p class="beat">Make your call, then see who it was and what really happened.${live ? ` You’re on ${st.streak} ${st.streak > 1 ? 'days in a row' : 'day'}. Keep it going.` : ''}</p><div class="daily-go"><button type="button" class="btn" id="start">Start the clock</button></div>${rank()}`);
    $('#start').onclick = () => { st.open = { day, at: Date.now() }; save(); play(questionOfDay(day, S.C, E), false, Date.now()); };
    guide.say(live ? 'You’re back! I saved today’s company for you.' : 'I’ve hidden a company in here. Think you can read it?', { at: 'right', mood: live ? 'love' : 'excited' });
  }

  function play(q, practice, at) {
    const c = S.C[q.t], y = c.h[q.i], b = c.h[q.i - 1], fcf = y.ocf - y.capex, K = KIND[q.kind], when = new Date(y.end + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const g = y.rev / b.rev - 1, facts = [q.kind === 'price' ? ['Price of the whole company', big(c.price * c.shares)] : ['Sales', big(y.rev)], q.kind === 'price' ? ['Sales', big(y.rev)] : ['Profit from each $1 of sales', cents(y.ebit / y.rev)], ['Sales growth that year', (g >= 0 ? '+' : '') + pct(g, 1)], ['Free cash flow', big(fcf)]];
    frame(`<div class="clock"><div class="meter"><i></i></div><b aria-hidden="true">60</b></div><h1 class="title q" tabindex="-1">${WHO[E.sectorGroup(c.sector)] || 'A company'}, year ending ${when}</h1>
      <dl class="four">${facts.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join('')}</dl>
      <div class="ask"><p class="ask-q">${q.kind === 'grow' ? 'Three years later, what had happened to its sales?' : 'How fast must sales grow for the next five years to be worth that price?'}</p><div class="ask-o two">${K.opts.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div></div>`);
    const num = $('.clock b'), meter = $('.clock i'), clock = $('.clock'); let warned = false;
    const left = () => Math.max(0, 60 - (Date.now() - at) / 1000);
    const tick = () => { const s = left(); num.textContent = Math.ceil(s); meter.style.transform = `scaleX(${s / 60})`; if (s <= 10 && !warned) { warned = true; clock.classList.add('low'); guide.react('worried'); } if (s <= 0) done(-1); };
    const done = pick => { stop(); const s = left(); finish(q, pick, s, practice); };
    $('.ask-o').onclick = e => { const o = e.target.closest('button'); if (o) done(Number(o.dataset.i)); };
    timer = setInterval(tick, 200); tick(); $('h1').focus({ preventScroll: true });
    if (left() > 0) guide.say(q.kind === 'grow' ? 'Look at size and speed first. Giants rarely double. Small, fast ones sometimes do.' : 'A big price next to small cash means people expect a lot of growth.', { at: 'right', mood: 'think' });
  }
  const cents = v => v < 0 ? `A ${Math.round(-v * 100)} cent loss` : `${Math.round(v * 100)} cents`;

  function finish(q, pick, secs, practice) {
    if (!practice && st.today?.day === day) return reveal(st.today, false);
    const before = levelOf(st.xp).n, streak = practice ? st.streak : st.last === day - 1 ? st.streak + 1 : 1, pts = score(q.right, pick, secs, streak, practice), res = { day, q, pick, pts };
    st.xp += pts; if (!practice) { st = { ...st, streak, best: Math.max(st.best, streak), last: day, played: st.played + 1, right: st.right + (pick === q.right ? 1 : 0), today: res, open: null }; }
    save(); reveal(res, practice, levelOf(st.xp).n > before);
  }

  function reveal(res, practice, up) {
    const { q, pick, pts } = res, c = S.C[q.t], y = c.h[q.i], ok = pick === q.right, near = pick >= 0 && Math.abs(pick - q.right) === 1, K = KIND[q.kind];
    const d = E.defaults(c), did = d.detail.cagr, z = c.h[q.i + 3];
    const story = q.kind === 'grow' ? `Its sales went from ${big(y.rev)} in its ${y.fy} year to ${big(z.rev)} in ${z.fy}. That’s ${q.v >= 0 ? 'up' : 'down'} ${Math.abs(q.v * 100).toFixed(0)}%.` : `At $${c.price.toLocaleString('en-US')} a share, our ten-year model needs sales to grow about ${pct(q.v, 1)} a year for five years. Over its last ${d.detail.k} years they grew ${pct(did, 1)} a year.`;
    frame(`<h1 class="title" tabindex="-1">It was ${esc(c.name)}</h1><p class="idea">${pick < 0 ? 'Time ran out. ' : ok ? 'You got it. ' : near ? 'So close. ' : 'Not this time. '}${story}</p>
      <div class="lab-dg" id="dg"></div><p class="lab-say">${pick >= 0 ? `Your call: ${K.opts[pick].toLowerCase()}. ` : ''}${ok ? '' : `The answer: ${K.opts[q.right].toLowerCase()}. `}<b>+${pts} points.</b> ${practice ? '' : streakLine(st.streak)}</p>
      ${rank()}<p class="src"><a href="${esc(y.url || c.src.url)}" target="_blank" rel="noopener">Read the yearly report</a>${q.kind === 'price' ? ' For learning, not investment advice.' : ''}</p>`);
    draw($('#dg'), q.kind === 'grow' ? { type: 'columns', label: 'Sales by year', items: c.h.slice(q.i, q.i + 4).map((r, k) => ({ label: r.fy, v: r.rev, text: big(r.rev), tone: k ? '' : 'soft' })) } : { type: 'columns', label: 'Growth a year', items: [{ label: `Last ${d.detail.k} years`, v: did, text: pct(did, 1), tone: 'soft' }, { label: 'What the price needs', v: q.v, text: pct(q.v, 1) }] });
    const l = levelOf(st.xp), more = { label: 'Practise another', fn: practise };
    guide.say(up ? `New level! You’re ${/^[AEIOU]/.test(l.name) ? 'an' : 'a'} ${l.name} now.` : ok ? (st.streak >= 3 && !practice ? `${st.streak} days in a row! Look at you.` : 'Yes! You read that like a pro.') : near ? 'One step off. In valuation, close counts.' : pick < 0 ? 'The clock got us. We’ll be quicker next time.' : 'That one fooled a lot of smart people too.', { at: 'right', mood: up ? 'excited' : ok ? (st.streak >= 3 ? 'love' : 'proud') : near ? 'oops' : 'sad', actions: [more] });
    $('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  }
  let lastT = '';
  function practise() { const keys = Object.keys(S.C); let q; for (let n = 0; n < 40 && !q; n++) { const t = keys[Math.floor(Math.random() * keys.length)], qs = questionsFor(S.C[t], E); if (t !== lastT && t !== st.today?.q.t && qs.length) { q = qs[Math.floor(Math.random() * qs.length)]; lastT = t; } } if (q) { play(q, true, Date.now()); scrollTo(0, 0); } }

  if (st.today?.day === day) reveal(st.today, false);
  else if (st.open?.day === day) play(questionOfDay(day, S.C, E), false, st.open.at); // a refresh does not stop the clock
  else intro();
}
