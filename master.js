// Master a DCF: answer first, then a desk of folders sorted by what you already know.
import { TOPICS, JARGON } from './topics.js';
import { esc, lab, ask } from './viz.js';
import { COLORS } from './kit.js';

const CORE = TOPICS.filter(t => t.core), QS = [0, 1].flatMap(r => CORE.map(t => ({ ...t.first[r], id: t.id })));
const LISTENERS = [['kid', 'A ten-year-old', 'Use words they already know.'], ['friend', 'A friend', 'One idea and one example is enough.'], ['boss', 'An interviewer', 'Lead with the point, then the reason.']];

export function renderMaster(view, ctx, id, page) {
  ctx.cleanup();
  const st = { answers: [], topics: {}, ...ctx.store.get('master4', {}) };
  const save = () => ctx.store.set('master4', st);
  const T = TOPICS.find(t => t.id === id);
  if (st.answers.length < QS.length) return quiz(view, ctx, st, save);
  return T ? topic(view, ctx, st, save, T, page) : desk(view, ctx, st, save);
}

const right = (st, id) => QS.reduce((n, q, i) => n + (q.id === id && st.answers[i] === q.c ? 1 : 0), 0);
const finished = (st, t) => { const s = st.topics[t.id] || {}; return !!(s.quiz && s.told); };
const great = (st, t) => finished(st, t) || (t.core && right(st, t.id) === 2);

function quiz(view, ctx, st, save) {
  const n = st.answers.length, q = QS[n];
  view.innerHTML = `<div class="folder solo" data-guide-frame><div class="folder-tabs"><span>Questions</span></div><article class="paper lesson">
    <h1 class="title q" tabindex="-1">${esc(q.a)}</h1><div class="ask"><div class="ask-o">${q.o.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}</div></div>
    <ol class="pages" aria-label="Question ${n + 1} of ${QS.length}">${QS.map((_, i) => `<li${i === n ? ' aria-current="step"' : ''}${i < n ? ' data-done' : ''}>${i + 1}</li>`).join('')}</ol></article></div>`;
  view.querySelector('.ask-o').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; view.querySelectorAll('.ask-o button').forEach(x => { x.disabled = true; }); b.dataset.r = 'pick';
    st.answers.push(Number(b.dataset.i)); save(); setTimeout(() => { if (ctx.at('master')) { renderMaster(view, ctx); ctx.settle(); } }, ctx.reduced() ? 0 : 260);
  };
  const lines = ['Twelve quick questions first, so I know where to start. Guessing is fine.', 'Good. I won’t mark these yet.', 'Take your time.', 'No trick questions, I promise.', 'If you’re not sure, pick what feels closest.', 'Halfway after this one.', 'Second round. Same topics, new questions.', 'You’re doing fine.', 'Keep going.', 'Three left.', 'Two left.', 'Last one. Then I’ll sort your folders.'];
  ctx.guide.say(lines[n], { at: ['right', 'left', 'right-low', 'left-low'][n % 4] });
}

function desk(view, ctx, st, save) {
  const need = CORE.filter(t => !great(st, t)), ok = TOPICS.filter(t => (t.core || finished(st, t)) && great(st, t)), more = TOPICS.filter(t => !t.core && !finished(st, t));
  const score = QS.reduce((n, q, i) => n + (st.answers[i] === q.c ? 1 : 0), 0);
  const pile = (name, list, color, none) => `<section class="pile"><h2>${name}</h2>${list.length ? `<div class="pile-row">${list.map(t => `<a class="mini" href="#master/${t.id}" style="--c:${color}"><span>${esc(t.t)}</span></a>`).join('')}</div>` : `<p class="none">${none}</p>`}</section>`;
  view.innerHTML = `<div class="desk" data-guide-frame><h1 class="title" tabindex="-1">Master a DCF</h1><p class="reads">You got ${score} of ${QS.length} opening questions right.</p>
    ${pile('Needs improvement', need, COLORS.red, 'Nothing here. Every core topic is great.')}${pile('Great', ok, COLORS.green, 'Topics move here when you can answer the questions and explain the idea.')}${more.length ? pile('Go further', more, COLORS.blue, '') : ''}</div>`;
  const first = need[0] || more[0], all = !first;
  const again = { label: 'Take the questions again', fn: () => { st.answers = []; save(); renderMaster(view, ctx); ctx.settle(); } };
  ctx.guide.say(all ? 'Every folder is green. You could teach this now.' : need.length ? `Let’s start with “${first.t}”. Four short pages, and it moves to Great.` : 'The basics are solid. Want to go further?', { at: 'bottom', mood: need.length ? undefined : 'happy', actions: all ? [again] : [{ label: 'Open it', fn: () => ctx.go('#master/' + first.id) }, again], menu: [again] });
}

function topic(view, ctx, st, save, T, page) {
  const s = st.topics[T.id] ||= {}, say = (t, o = {}) => ctx.guide.say(t, { at: ['right', 'left', 'right-low', 'left-low'][(page + (o.turn || 0)) % 4], ...o });
  const go = p => ctx.go(`#master/${T.id}/${p}`), next = p => [{ label: 'Next', fn: () => go(p) }], good = great(st, T);
  view.innerHTML = `<div class="folder solo" data-guide-frame style="--folder:${good ? COLORS.green : T.core ? COLORS.red : COLORS.blue};--on:${good ? "#FFFDF8" : "#1B1A17"}"><div class="folder-tabs"><a href="#master">All folders</a></div><article class="paper lesson">
    <h1 class="title" tabindex="-1">${esc(page === 4 ? 'Explain it' : T.t)}</h1><div id="pg"></div>
    <nav class="pages" aria-label="Pages">${[1, 2, 3, 4].map(i => `<a href="#master/${T.id}/${i}"${i === page ? ' aria-current="page"' : ''}${(i === 3 && s.quiz) || (i === 4 && s.told) ? ' data-done' : ''} aria-label="Page ${i}">${i}</a>`).join('')}</nav></article></div>`;
  const pg = view.querySelector('#pg');
  if (page === 1) { pg.innerHTML = `<p class="idea">${esc(T.idea[0])}</p>${T.idea.slice(1).map(x => `<p class="beat">${esc(x)}</p>`).join('')}`; say('Read the idea first. We’ll play with it on the next page.', { actions: next(2) }); }
  if (page === 2) { pg.innerHTML = '<div id="lab"></div>'; lab(pg.firstChild, T.lab); say('Push the sliders to the ends. That’s where you learn the most.', { actions: next(3) }); }
  if (page === 3) {
    pg.innerHTML = T.ask.map((_, i) => `<div id="ask${i}"></div>`).join(''); const got = [];
    T.ask.forEach((q, i) => ask(pg.querySelector('#ask' + i), q, r => {
      got[i] = r || false; if (!r) { say('Read the note under it, then try once more.', { mood: 'oops', turn: 1 }); return; }
      if (T.ask.every((_, j) => got[j])) { s.quiz = true; save(); view.querySelector('.pages [aria-current]').dataset.done = ''; say('Both right. Now the real test: can you explain it?', { mood: 'happy', actions: next(4) }); } else say('Right. One more.', { mood: 'happy' });
    })); say('Two questions. These are harder than the first ones.');
  }
  if (page === 4) {
    let who = s.who || 'friend';
    pg.innerHTML = `<p class="idea">${esc(T.tell.q)}</p><div class="who" role="radiogroup" aria-label="Who is listening">${LISTENERS.map(([k, l]) => `<button type="button" role="radio" data-w="${k}">${l}</button>`).join('')}</div>
      <label class="sr" for="tell">Your explanation</label><textarea id="tell" rows="6" placeholder="Say it in your own words">${esc(s.text || '')}</textarea><ul class="keys">${T.tell.keys.map(k => `<li><i></i><span>${esc(k[0])}</span></li>`).join('')}</ul><p class="tip" role="status"></p><details><summary>See one way to say it</summary><p>${esc(T.tell.model)}</p></details>`;
    const ta = pg.querySelector('textarea'), tip = pg.querySelector('.tip'); let was = !!s.told;
    const check = () => {
      const x = ta.value, hit = T.tell.keys.map(k => k[1].test(x)), words = (x.trim().match(/\S+/g) || []).length, odd = who === 'kid' ? [...new Set((x.match(JARGON) || []).map(w => w.toLowerCase()))] : [];
      pg.querySelectorAll('.keys li').forEach((li, i) => { li.dataset.on = hit[i]; li.querySelector('span').setAttribute('aria-label', T.tell.keys[i][0] + (hit[i] ? ', included' : ', not yet')); });
      const pass = hit.every(Boolean) && words >= 15 && words <= 120 && !odd.length;
      tip.textContent = !words ? LISTENERS.find(l => l[0] === who)[2] : odd.length ? `A ten-year-old won’t know “${odd[0]}”. How else could you say it?` : words > 120 ? 'That’s a lot of words. Can you cut it in half?' : pass ? 'That covers it. Read it out loud once to be sure.' : words < 15 ? 'A little more.' : `Still missing: ${T.tell.keys.filter((_, i) => !hit[i]).map(k => k[0].toLowerCase()).join(', ')}.`;
      s.text = x; s.who = who; if (pass) s.told = true; save();
      if (pass && !was) { was = true; view.querySelector('.pages [aria-current]').dataset.done = ''; say(s.quiz ? 'If you can explain it, you own it. This folder is great now.' : 'Lovely. Answer the two questions on page 3 and this folder turns green.', { mood: 'happy', actions: s.quiz ? [{ label: 'All folders', fn: () => ctx.go('#master') }] : [{ label: 'Go to page 3', fn: () => go(3) }] }); }
    };
    const pick = k => { who = k; pg.querySelectorAll('.who button').forEach(b => { const on = b.dataset.w === k; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); check(); };
    const wh = pg.querySelector('.who'); wh.onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.w); };
    wh.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const ks = LISTENERS.map(l => l[0]); pick(ks[(ks.indexOf(who) + d + 3) % 3]); wh.querySelector('[aria-checked=true]').focus(); } };
    ta.oninput = check; pick(who); say('Pretend I’m the one listening. I’ll tick off each idea as I hear it.');
  }
}
