import { SCENES } from '../scenes.js';
import { Sky } from './gl.js';
import { Lines } from './lines.js';
import { Win } from './win.js';
import { PHONE, TOUCH, frame, scene, clamp, ease, mixv } from './pose.js';

const root = document.documentElement, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search), debug = query.has('hold'); // ?hold: draws only when told to, for screenshots
const secs = SCENES.map(s => document.getElementById(s.id)), stages = secs.map(s => $('.stage', s)), last = secs.length - 1;
const rail = $$('.rail a'), nav = $('nav.top'), suite = $('#suite'), pin = $('#pin'), themes = $$('meta[name=theme-color]');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// What a phone shows past the picture: `foot` below it, `roof` behind the status bar. Safari reads the roof from #edge, and
// reads it again only when the element is new.
const behind = (roof, foot) => {
  if (!TOUCH) return;
  if (behind.foot !== foot) { behind.foot = foot; root.style.backgroundColor = pin.style.backgroundColor = foot; }
  if (behind.roof !== roof) { behind.roof = roof; const e = $('#edge'), n = e.cloneNode(); n.style.backgroundColor = roof; e.replaceWith(n); for (const m of themes) m.content = roof; }
};

for (const b of $$('.cmd button')) {
  b.hidden = false;
  b.addEventListener('click', async () => {
    const code = $('code', b.closest('.cmd'));
    try { await navigator.clipboard.writeText(code.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(code); b.textContent = 'Selected'; }
    setTimeout(() => b.textContent = 'Copy', 1800);
  });
}
for (const p of $$('.line pre')) { const f = () => p.parentNode.classList.toggle('more', p.scrollWidth - p.clientWidth - p.scrollLeft > 4); f(); p.addEventListener('scroll', f, { passive: true }); new ResizeObserver(f).observe(p); document.fonts?.ready.then(f); } // an arrow while a command goes on to the right
for (const im of $$('.shot img')) { const bad = () => { const f = im.closest('.shot'); f.classList.add('missing'); f.dataset.note = 'Missing: ' + im.getAttribute('src'); im.remove(); }; im.complete && !im.naturalWidth && im.currentSrc ? bad() : im.addEventListener('error', bad); }

let sky, lines, win, F, words = [], stops = [], raf = 0;
const goStatic = why => { // the static page is shorter, so stay at the same scene
  const at = stops.length ? Math.round(locate(scrollY).p) : 0; cancelAnimationFrame(raf); root.classList.remove('live', 'ready', 'landed', 'dip'); root.dataset.static = why; root.style.backgroundColor = ''; for (const s of stages) s.style.visibility = ''; if (at) secs[at].scrollIntoView({ behavior: 'instant' }); };

// Where each scene starts and stops holding, in page pixels, and where the frame sits in the window.
function measure() {
  const y = scrollY, vh = stages[0].clientHeight, c = $('#sky'); F = frame(vh, c.clientHeight || innerHeight, root.clientWidth); lines.resize(F);
  words = stages.map(s => $$('h2 span, h2.on:not(.apart), .say', s).map(e => { const r = e.getBoundingClientRect(), t = s.getBoundingClientRect().top; return [r.left - 14, r.top - t - 8, r.right + 14, r.bottom - t + 8]; })); // the drawing stays out of these
  stops = secs.map((s, i) => { const r = s.getBoundingClientRect(), top = r.top + y; if (TOUCH && i < last) { const a = top - (parseFloat(getComputedStyle(s).marginTop) || 0); return [a, Math.max(a + 1, a + SCENES[i].hold * vh)]; } return i === last ? [top, Math.max(root.scrollHeight - innerHeight, top + 1)] : [top, Math.max(top + 1, top + r.height - vh)]; });
}
function locate(y) {
  let i = 0; while (i < stops.length - 1 && y >= stops[i + 1][0]) i++;
  const [a, b] = stops[i];
  if (y <= b || i === stops.length - 1) return { i, hold: clamp((y - a) / (b - a)), p: i };
  const u = (y - b) / (stops[i + 1][0] - b); return { i, u, p: i + u };
}

let dipT = -1e4, seen = 0, cur = 0, lastP = -1, burstT = -1e4, sway = 0, swayTo = 0, lastMove = 0, prev = 0, skip = false, times = [], strikes = 0, stepped = 0, settled = false, near = -1, t0 = 0;

function page(pos) { // the HTML that follows the picture
  const at = Math.floor(pos.p + .4);
  if (at !== near) {
    near = at; const s = scene(at, F); rail.forEach((a, k) => k === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    root.style.setProperty('--now', s.navInk ? s.navInk : s.ink); root.style.setProperty('--now-suite', s.suite); root.style.setProperty('--now-ground', TOUCH && F.phone ? s.roof : s.ground); root.classList.toggle('first', at === 0);
    for (const k of [at, at + 1, at - 1]) if (SCENES[k]) { sky.loadFor(k); lines.loadFor(k); win.loadFor(k); }
    sky.keep(at); if (!TOUCH) for (const m of themes) m.content = s.ground;
  }
  nav.classList.toggle('solid', pos.i === last ? scrollY > stops[last][0] + 30 : pos.u > (F.phone ? pos.i ? .16 : .24 : .02) && pos.u < .98); // its own ground while the picture changes
  for (let i = 0; i < secs.length; i++) { // words leave before the change and arrive after it
    const o = i === pos.i ? (pos.u ? 1 - clamp((pos.u - .03) / (F.phone ? .12 : .2)) : 1) : i === pos.i + 1 && pos.u ? clamp(F.phone ? (pos.u - .88) / .1 : (pos.u - .72) / .24) : 0; // on a phone the words would cross the faces, so they wait
    if (stages[i]._o !== o) { stages[i]._o = o; stages[i].style.setProperty('--o', o.toFixed(3)); stages[i].style.visibility = o ? '' : 'hidden'; }
  }
  const edge = (k, from) => `rgb(${mixv(hex(SCENES[pos.i][k]), hex(SCENES[Math.min(pos.i + 1, last)][k]), Math.round(clamp(((pos.u || 0) - from) / .5) * 20) / 20).map(Math.round)})`;
  behind(edge('roof', .3), edge('foot', .1));
  const v = pos.i ? 1 : pos.u || 0, l = scene(0, F).layers.find(l => /logo/.test(l.src)), q = F.phone ? l.phone : l; // "Suite" is written in the script on top, and un-writes itself first
  suite.style.visibility = v < .4 ? '' : 'hidden';
  if (v < .4) { const y = (q.top ? 0 : F.y0) + (q.at[1] - 300 * ease(v)) * F.u; suite.style.cssText = `left:${F.x0 + q.at[0] * F.u}px;top:${y}px;width:${l.size[0] * q.at[2] * F.u}px;height:${l.size[1] * q.at[2] * F.u}px;clip-path:inset(-20% ${(clamp((v - .02) / .3) * 78).toFixed(1)}% -20% -5%)`; }
  win.update(pos, F); lines.quiet(pos.u > .23 && pos.u < .72 ? null : words[at]);
}
function draw(now, moving) {
  const pos = locate(cur); page(pos);
  const mark = p => Math.floor(p + .3); // two or three bands slip as the next scene settles: at most once a second, gone in a fifth of one
  if (lastP >= 0 && mark(pos.p) !== mark(lastP) && now - burstT > 1000 && mark(pos.p) < last) { burstT = now; sky.seed = 1 + Math.floor(Math.random() * 900); } lastP = pos.p;
  sky.burst = Math.max(0, 1 - (now - burstT) / 200);
  lines.update(pos, F);
  sky.render(pos, { time: 40 + (now - t0) / 1000, blend: moving ? .55 : .12, sway, F });
}
function tick(now) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(100, now - prev), target = scrollY, gap = locate(target).p - locate(cur).p;
  if (Math.abs(gap) > 1.35 && now - dipT > 900) { dipT = now; root.classList.add('dip', 'eased'); const g = SCENES[Math.round(locate(target).p)].ground; behind(g, g); if (!TOUCH) root.style.background = g; } // a long jump (menu links): dissolve once instead of racing through every scene
  if (now - dipT < 900) {
    if (now - dipT > 240 && (Math.abs(target - seen) < 2 || now - dipT > 850)) { cur = target; lastP = -1; sky.fresh = true; root.classList.remove('dip'); dipT = -1e4; }
    seen = target; if (dipT > 0) return;
  }
  const i0 = Math.min(locate(cur).i, stops.length - 2), cap = (stops[i0 + 1][0] - stops[i0][0]) * 2 * dt / 1000; // never faster than two scenes a second
  cur += clamp((target - cur) * (1 - Math.exp(-dt / 95)), -cap, cap); if (Math.abs(target - cur) < .4) cur = target;
  sway += (swayTo - sway) * (1 - Math.exp(-dt / 400));
  if (cur !== target || now - burstT < 250 || now - t0 < 1000 || Math.abs(swayTo - sway) > .002) lastMove = now;
  const moving = now - lastMove < 250;
  if (!moving && (skip = !skip)) return; // half rate while nobody is scrolling
  prev = now; draw(now, cur !== target);
  // Two slow seconds in a row step quality down. Loading does not count. If a step down brings nothing, the machine is not
  // the limit (a phone saving power draws 30 pictures a second whatever they cost), so the sharp picture comes back and stays.
  if (sky.loading || now - t0 < 2500) times = [];
  else if (moving && times.push(dt) === 50) {
    const mid = times.sort((a, b) => a - b)[25]; times = []; strikes = mid > 20 ? strikes + 1 : 0;
    if (stepped) { if (mid > stepped * .85 && mid < 45) { sky.setTier(sky.tier - 1); settled = true; } stepped = strikes = 0; }
    if (strikes > 1) { strikes = 0; if (!sky.lowest && !settled) { stepped = mid; sky.setTier(sky.tier + 1); } else if (mid > 45) goStatic('slow'); }
  }
}

async function start() {
  if (!root.classList.contains('live')) return;
  try {
    sky = new Sky($('#sky'), { tier: +(query.get('tier') ?? (!TOUCH && (PHONE.matches || navigator.deviceMemory <= 4) ? 2 : 1)), onLost: () => goStatic('context lost') });
    lines = new Lines($('#lines')); win = new Win($('#win'), secs); measure();  cur = scrollY; const k = Math.round(locate(cur).p); await sky.ready(); await Promise.all([sky.loadFor(k), lines.loadFor(k), win.loadFor(k), document.fonts?.ready]); measure();
  } catch (e) { console.warn(e); return goStatic('no WebGL'); }
  const canvas = $('#sky'), size = () => [canvas.clientWidth, canvas.clientHeight, stages[0].offsetHeight, PHONE.matches].join(); let was = size();
  addEventListener('resize', () => { if (root.classList.contains('live') && size() !== was) { was = size(); sky.resize(); near = -1; measure(); if (!debug) draw(performance.now(), false); } }); // an address bar that comes and goes changes none of these
  document.fonts?.ready.then(measure); addEventListener('load', measure); new ResizeObserver(measure).observe($('main'));
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { swayTo = (e.clientX / innerWidth - .5) * .22; }, { passive: true });
  window.AER = { sky, lines, win, measure, locate, stops: () => stops, pos: () => locate(cur).p,
    frame(y, time = 40, passes = 10) { cur = y; sky.fresh = true; const pos = locate(y); page(pos); lines.update(pos, F); for (let k = 0; k < passes; k++) sky.render(pos, { time, blend: k ? .16 : 1, F }); return pos; } };
  if (!debug) { t0 = prev = performance.now(); draw(prev, false); raf = requestAnimationFrame(tick); }
  root.classList.add('ready'); window.AER.since = performance.now();
}
calm.addEventListener('change', () => { if (calm.matches) goStatic('reduced motion'); else location.reload(); });
start();
if (query.has('info')) import('./info.js').then(m => m.info(() => window.AER));
