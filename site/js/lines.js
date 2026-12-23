// The drawing over the picture. The circle and the hand-drawn contour travel the whole page and change
// shape; each scene's own construction lines draw themselves in and rub themselves out. All of it is a
// function of scroll, so it stops where you stop and runs backward.
import { SCENES } from '../scenes.js';
import { grow, circle, clamp, mix, ease, scene } from './pose.js';
const NS = 'http://www.w3.org/2000/svg', el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), N = 56, f = v => v.toFixed(1);
const pen = { pathLength: 1, 'stroke-dasharray': '1 1.02' };

function reveal(e, q, gone) { // q: how much is drawn, gone: how much is rubbed out again from where the pen started
  const show = q > .001 && gone < .999; if (e._s !== show) { e._s = show; e.style.visibility = show ? 'visible' : 'hidden'; }
  if (!show) return; const o = q < 1 ? 1 - q : -gone; if (e._o !== o) { e._o = o; e.setAttribute('stroke-dashoffset', o.toFixed(4)); }
}
function sample(d, t) { // a stroke as N points
  if (Array.isArray(d)) { const seg = d.slice(1).map((p, i) => Math.hypot(p[0] - d[i][0], p[1] - d[i][1])), L = seg.reduce((a, b) => a + b); return Array.from({ length: N }, (_, k) => { let s = k / (N - 1) * L, i = 0; while (i < seg.length - 1 && s > seg[i]) s -= seg[i++]; const q = s / seg[i]; return [mix(d[i][0], d[i + 1][0], q), mix(d[i][1], d[i + 1][1], q)]; }); }
  const p = el('path', { d }), L = p.getTotalLength(); return Array.from({ length: N }, (_, k) => { const q = p.getPointAtLength(L * k / (N - 1)); return t ? [t[0] + q.x * t[2], t[1] + q.y * t[2]] : [q.x, q.y]; });
}
const far = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0);
const curve = P => { let d = `M${f(P[0][0])} ${f(P[0][1])}`; for (let i = 1; i < P.length - 1; i++) d += `Q${f(P[i][0])} ${f(P[i][1])} ${f((P[i][0] + P[i + 1][0]) / 2)} ${f((P[i][1] + P[i + 1][1]) / 2)}`; return d; };

export class Lines {
  constructor(svg) {
    this.svg = svg; this.hole = el('path', { 'clip-rule': 'evenodd' }, el('clipPath', { id: 'quiet' }, svg)); this.root = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, this.box = el('g', {}, svg));
    this.sets = SCENES.map(() => ({ g: el('g', {}, this.root) }));
    this.circle = el('path', { ...pen, 'stroke-width': 1.25 }, this.root); this.pieces = [0, 1, 2].map(() => el('path', { ...pen, 'stroke-width': 2.1 }, this.root));
  }
  resize(F) { this.F = F; this.svg.setAttribute('viewBox', `0 0 ${F.W} ${F.H}`); this.root.setAttribute('transform', `translate(${F.x0} ${F.y0}) scale(${F.u})`); if (this.phone !== F.phone || Math.abs(this.ex - F.ex) > 1) { this.phone = F.phone; this.ex = F.ex; for (const s of this.sets) { s.p = null; s.c = null; s.done = null; s.g.replaceChildren(); } } }
  loadFor(i) {
    const s = this.sets[i], sc = scene(i, this.F), phone = this.F.phone, ex = this.ex; if (s.done) return s.done;
    const src = phone && !sc.linesAt ? sc.lines.replace('.svg', '-phone.svg') : sc.lines;
    return s.done = fetch(src).then(r => r.ok ? r.text() : '').then(t => {
      if (phone !== this.F.phone || ex !== this.ex) return; const doc = new DOMParser().parseFromString(t || '<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml'), all = [...doc.querySelectorAll('path')], hand = all.filter(p => p.classList.contains('h') && p.closest('.front')).slice(0, 3);
      s.c = sc.contour ? sc.contour.map(d => sample(d)) : hand.map(p => sample(p.getAttribute('d'), sc.linesAt));
      if (sc.grow) { const [gx, gy] = sc.grow, q = grow(this.F, gx); for (const c of s.c) for (const p of c) { p[0] = gx + (p[0] - gx) * q; p[1] = gy + (p[1] - gy) * q; } } // keeps the hand and its outline together
      const own = new RegExp(`A${sc.circle[2]}(\\.\\d+)? `); let ring = all.find(p => own.test(p.getAttribute('d')));
      s.p = all.filter(p => p !== ring && !hand.includes(p)).map(p => { const a = { ...pen, d: p.getAttribute('d'), 'stroke-width': p.getAttribute('stroke-width') || 1.25, opacity: p.getAttribute('opacity') || 1 }; if (sc.summit && p.classList.contains('h')) a.transform = `translate(${-ex} 0)`; if (p.getAttribute('transform')) a.transform = p.getAttribute('transform'); return el('path', a, s.g); });
      if (sc.linesAt) { s.g.setAttribute('transform', `translate(${sc.linesAt[0]} ${sc.linesAt[1]}) scale(${sc.linesAt[2]})`); if (phone) s.g.replaceChildren(), s.p = []; }
    }).catch(e => console.warn('drawing missing:', src, String(e)));
  }
  quiet(rects) { // cuts the drawing away where there are words
    if (this.q === rects) return; this.q = rects; if (!rects) return this.box.removeAttribute('clip-path');
    this.hole.setAttribute('d', `M-9-9H${this.F.W + 9}V${this.F.H + 9}H-9Z` + rects.map(([a, b, c, d]) => `M${a} ${b}H${c}V${d}H${a}Z`).join('')); this.box.setAttribute('clip-path', 'url(#quiet)');
  }
  update(pos, F, intro = 1) {
    const { i, u = 0 } = pos, j = Math.min(i + 1, SCENES.length - 1), v = ease(u), A = rgb(SCENES[i].line), B = rgb(SCENES[j].line), m = clamp((u - .3) / .35);
    this.root.setAttribute('stroke', `rgb(${A.map((c, k) => Math.round(mix(c, B[k], m)))})`);
    const [x, y, a, b] = circle(pos, F); this.circle.setAttribute('d', `M${f(x - a * .87)} ${f(y + b * .5)}A${f(a)} ${f(b)} 0 0 1 ${f(x + a * .87)} ${f(y - b * .5)}A${f(a)} ${f(b)} 0 0 1 ${f(x - a * .87)} ${f(y + b * .5)}`); reveal(this.circle, intro, 0);
    const ca = this.sets[i].c, cb = this.sets[j].c;
    this.pieces.forEach((p, k) => {
      let P = ca?.[k], Q = cb?.[k]; if (!P && !Q) return reveal(p, 0, 0); P ||= Q; Q ||= P;
      if (u) { if (far(P, Q) > far(P, [...Q].reverse())) Q = [...Q].reverse(); P = P.map((q, n) => [mix(q[0], Q[n][0], v), mix(q[1], Q[n][1], v)]); }
      const key = `${i} ${u} ${this.phone} ${!!ca}${!!cb}`; if (p._k !== key) { p._k = key; p.setAttribute('d', curve(P)); } reveal(p, clamp(intro * 1.8 - .3 * k), 0);
    });
    this.sets.forEach((s, n) => {
      const on = n === i || (n === i + 1 && u > 0); if (s.on !== on) { s.on = on; s.g.style.display = on ? '' : 'none'; } if (!on || !s.p) return;
      const q = n === i ? (n ? 1 : intro) : clamp((u - .5) / .5), gone = n === i ? clamp(u / .45) : 0, c = s.p.length;
      s.p.forEach((e, k) => { const o = k / c * .7; reveal(e, clamp((q * 1.7 - o) / 1), clamp(gone * 1.7 - o)); });
    });
  }
}
