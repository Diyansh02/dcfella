// DCFella: three folders on a desk. Learn, Make and Master.
import { startLookup } from './lookup.js';
import * as E from './engine.js';
import { exportTemplatePdf } from './pdf-export.js';
import { COLORS, hasWebGL, markSvg } from './kit.js';
import { createScene } from './scene.js';
import { quoteLine } from './quotes.js';
import { createGuide } from './guide.js';
import { renderLearn, SPEEDS } from './learn.js';
import { renderMake, DEFAULT_MAKE_INPUTS } from './make.js';
import { renderMaster } from './master.js';
import { LESSONS } from './course.js';
import { renderDaily, dayNumber } from './daily.js';

const view = document.getElementById('view'), canvas = document.getElementById('stage'), toastEl = document.getElementById('toast'), back = document.getElementById('back'), loader = document.getElementById('loader');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem('dcfella.v3.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dcfella.v3.' + k, JSON.stringify(v)); } catch {} },
};
const S = { C: {}, BR: {} };
let makeInputs = { ...DEFAULT_MAKE_INPUTS, ...store.get('makeInputs', {}) }, scene = null, leavers = [], muters = [], toastT = 0, firstDesk = true, opening = 0;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const speedColor = () => (SPEEDS.find(s => s[0] === store.get('speed', 'slow')) || SPEEDS[0])[2];
function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 4200); }

const guide = createGuide({ getMuted: () => store.get('mute', false), setMuted: v => { store.set('mute', v); if (v) muters.forEach(f => f()); }, onClose: () => go('#hub'), getCompanies: () => S.C });
const ctx = {
  S, E, guide, store, toast, go, reduced, exportTemplatePdf,
  getMake: () => makeInputs, saveMake: v => { makeInputs = { ...v }; store.set('makeInputs', makeInputs); },
  cleanup() { leavers.forEach(f => f()); leavers = []; muters = []; }, onLeave: f => leavers.push(f), onMute: f => muters.push(f),
  at: n => location.hash.slice(1).split(/[/-]/)[0] === n,
  speedChanged() { tint(speedColor()); scene?.setLearn(speedColor()); },
  settle() { scrollTo(0, 0); view.querySelector('h1')?.focus({ preventScroll: true }); arrive(); },
};
function tint(c) { const root = document.documentElement.style; root.setProperty('--folder', c); root.setProperty('--on', c === COLORS.ink || c === COLORS.green ? '#FFFDF8' : '#1B1A17'); root.setProperty('--wash', c === COLORS.ink ? '#C4AE7E' : c); guide.tint(c === COLORS.ink ? '#26241F' : c); }
function arrive() { view.classList.remove('arrive'); void view.offsetWidth; view.classList.add('arrive'); }

const DESK = [['make', 'Make a DCF'], ['learn', 'Learn a DCF'], ['master', 'Master a DCF']];
const dailyLine = () => { const d = store.get('daily', {}); return d.last !== dayNumber() ? 'Today’s 60-second call' : d.streak > 1 ? `Played today, ${d.streak} days in a row` : 'Played today, back tomorrow'; };
function renderDesk() {
  view.innerHTML = `<h1 class="sr">DCFella</h1><ul class="shelf">${DESK.map(([k, t]) => `<li><a href="#${k}" data-k="${k}">${t}</a><div data-folder-slot="${k}">${scene ? '' : `<a class="flat" href="#${k}" tabindex="-1" aria-hidden="true" style="--c:${k === 'make' ? COLORS.green : k === 'learn' ? speedColor() : COLORS.ink}"></a>`}</div></li>`).join('')}</ul><a class="daily-slip" href="#daily">${markSvg('currentColor', '#FFFDF8')}<span>${dailyLine()}</span></a>`;
  view.querySelector('.daily-slip').before(quoteLine());
  const links = [...view.querySelectorAll('a[data-k]')], mark = i => { view.firstElementChild.nextElementSibling.dataset.hot = i >= 0 ? '1' : ''; links.forEach((a, j) => a.classList.toggle('on', i === j)); };
  links.forEach((a, i) => {
    const on = () => { scene?.setHover(i); mark(i); }, off = () => { scene?.setHover(-1); mark(-1); };
    a.onpointerenter = on; a.onpointerleave = off; a.onfocus = on; a.onblur = off;
    a.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey || !scene) return; e.preventDefault(); openFolder(a.dataset.k); };
  });
  ctx.hover = mark; scene?.enter(firstDesk); firstDesk = false;
}
function openFolder(k) {
  if (opening) return;
  if (reduced() || !scene) return go('#' + k);
  scene.open(k); document.body.classList.add('opening'); tint(k === 'make' ? COLORS.green : k === 'learn' ? speedColor() : COLORS.ink);
  opening = setTimeout(() => { opening = 0; go('#' + k); }, 880);
}

function route() {
  clearTimeout(opening); opening = 0; document.body.classList.remove('opening');
  ctx.cleanup(); toastEl.hidden = true;
  const h = location.hash.slice(1), [a, b, c] = h.split('/'), m = /^learn(?:-(\d+))?$/.exec(a);
  const name = m ? 'learn' : a === 'make' || a === 'master' || a === 'daily' ? a : 'hub';
  document.body.dataset.view = name; document.body.dataset.guide = name === 'make' ? 'side' : name === 'master' && !b ? 'lane' : 'gutter'; back.hidden = name === 'hub'; back.setAttribute('aria-label', b ? 'Back to Master a DCF' : 'Back to the folders');
  if (name === 'hub') { guide.hide(); document.title = 'DCFella'; tint(speedColor()); canvas.hidden = false; renderDesk(); scrollTo(0, 0); return; }
  scene?.leave(); canvas.hidden = true;
  tint(name === 'make' ? COLORS.green : name === 'learn' ? speedColor() : name === 'daily' ? COLORS.rose : COLORS.ink); guide.wear(name === 'make' ? 'shade' : name === 'master' ? 'cap' : ''); guide.show();
  if (name === 'learn') { const n = Math.max(1, Math.min(LESSONS.length, Number(m[1]) || 1)); renderLearn(view, ctx, n); document.title = `${n}. ${LESSONS[n - 1].t} | DCFella`; }
  else if (name === 'make') { renderMake(view, ctx); document.title = 'Make a DCF | DCFella'; }
  else if (name === 'daily') { renderDaily(view, ctx); document.title = 'The 60-second call | DCFella'; }
  else { if (store.get('master4', {}).answers?.length !== 12) document.body.dataset.guide = 'gutter'; renderMaster(view, ctx, b, Math.max(1, Math.min(4, Number(c) || 1))); document.title = 'Master a DCF | DCFella'; }
  ctx.settle(); guide.place();
}
addEventListener('hashchange', route);
back.onclick = () => go(/^#master\/./.test(location.hash) ? '#master' : '#hub');
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.dataset.view !== 'hub' && !e.defaultPrevented) go('#hub'); });
document.fonts?.ready.then(() => guide.place());

// ---------- opening ----------
const started = performance.now();
let booted = false;
async function bootWith(C, BR) {
  if (booted) return; booted = true; S.C = C; S.BR = BR;
  await startLookup();
  await Promise.race([Promise.all(['500 40px "Libre Caslon Condensed"', 'italic 400 40px "Libre Caslon Condensed"', '400 18px "Schibsted Grotesk"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  if (hasWebGL()) { try { scene = createScene(canvas, { learnColor: speedColor(), onOpen: openFolder, onHover: i => ctx.hover?.(i) }); } catch (err) { console.warn('3D folders are off:', err.message); scene = null; } }
  const wait = reduced() ? 0 : Math.max(0, 1900 - (performance.now() - started));
  setTimeout(() => { loader.classList.add('done'); setTimeout(() => loader.remove(), 700); route(); }, wait);
}
Promise.all([
  fetch('data/companies.json').then(r => r.json()),
  fetch('data/baserates.json').then(r => r.json()),
]).then(([C, BR]) => bootWith(C, BR));
