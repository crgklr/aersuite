// The window that never leaves the page: lens, television, remote, Files, two panes, an empty place, terminal.
// Ordinary HTML, so screenshots stay sharp. Nothing drawn on the canvas can touch it.
import { SCENES } from '../scenes.js';
import { TOUCH, box, clamp, ease, mix, mixv, pick, smooth } from './pose.js';
const C = h => [1, 3, 5, 7].map(i => h.length > i ? parseInt(h.slice(i, i + 2), 16) : 255), css = c => `rgb(${c.slice(0, 3).map(Math.round).join(' ')} / ${(c[3] / 255).toFixed(3)})`;
// frame: thickness around the picture. r: corner radius. Both in frame pixels.
const KIND = {
  lens: { frame: 0, r: 24, bg: C('#FFB163'), edge: C('#FFFBF0'), shade: C('#07134F70') },
  tv: { frame: 7, r: 18, bg: C('#0B1024'), edge: C('#FFFBF0'), shade: C('#07134F66') },
  plate: { frame: 0, r: 42, bg: C('#2A1A33'), edge: C('#FFF6E6'), shade: C('#1B0B5E80') },
  files: { frame: 0, r: 16, bg: C('#FFFFFF'), edge: C('#FFFBF0'), shade: C('#0C166880') },
  empty: { frame: 0, r: 24, bg: C('#00141CB8'), edge: C('#2AA198'), shade: C('#00141C40') },
  term: { frame: 0, r: 14, bg: C('#002B36F2'), edge: C('#586E75'), shade: C('#000F1599') },
};
export class Win {
  constructor(root, secs) {
    this.root = root; this.term = secs.at(-1).querySelector('.term');
    this.seam = document.createElement('i'); // the bright edge where one app takes over from the other
    this.panes = SCENES.map((s, i) => { const v = secs[i].querySelector('.main .view'), p = document.createElement('div'); p.className = 'pane'; const box = p.appendChild(document.createElement('div')); box.className = 'in'; if (v) box.append(...[...v.childNodes].map(n => n.cloneNode(true))); for (const im of p.querySelectorAll('img')) { im.removeAttribute('loading'); if (TOUCH) { im._src = im.getAttribute('src'); im.removeAttribute('src'); } } root.append(p); return p; }); root.append(this.seam);
  }
  loadFor(i) { const im = this.panes[i].querySelector('img'); if (!im?._src) return; im.src = im._src; im._src = ''; return im.decode().catch(() => {}); } // phones: not all at once, the first picture needs the line
  update(pos, F) {
    const { i, u = 0 } = pos, j = Math.min(i + 1, SCENES.length - 1), v = ease(u), last = SCENES.length - 1, st = this.root.style;
    const at = n => { const b = box(n, F); if (b) return b; const r = this.term.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
    const landed = i === last; document.documentElement.classList.toggle('landed', landed); if (landed) return;
    const a = pick(SCENES[i].win, F.phone), b = pick(SCENES[j].win, F.phone), [x, y, w, h] = u ? mixv(at(i), at(j), v) : at(i), K = KIND[a.kind], Q = KIND[b.kind], t = smooth(.3, .7, u), k = mix(K.frame, Q.frame, v) * F.u;
    st.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`; st.width = w.toFixed(2) + 'px'; st.height = h.toFixed(2) + 'px';
    st.borderRadius = Math.max(8, mix(K.r, Q.r, v) * F.u).toFixed(1) + 'px'; st.boxShadow = `0 0 0 1.3px ${css(mixv(K.edge, Q.edge, t))},0 ${(20 * F.u).toFixed(1)}px ${(56 * F.u).toFixed(1)}px ${css(mixv(K.shade, Q.shade, t))}`;
    const side = i === 3, c0 = smooth(.22, .78, u), cut = (c0 * 100).toFixed(2); // the next app wipes in over the last one, so the window is never blank
    this.seam.style.cssText = u && !(a.src && a.src === b.src) && c0 > 0 && c0 < 1 ? (side ? `left:${cut}%;top:0;bottom:0;width:1.5px` : `top:${(100 - cut).toFixed(2)}%;left:0;right:0;height:1.5px`) : 'display:none';
    const same = a.src && a.src === b.src; // the lens and the television show one picture, so it only grows
    this.panes.forEach((p, n) => {
      const o = n === i || (n === j && u && !same), s = p.style; if (p._o !== o) { p._o = o; s.visibility = o ? 'visible' : 'hidden'; } if (!o) return;
      s.background = css(same ? mixv(K.bg, Q.bg, t) : (n === i ? K : Q).bg); s.clipPath = same || !u ? '' : n === i ? (side ? `inset(0 0 0 ${cut}%)` : `inset(0 0 ${cut}% 0)`) : side ? `inset(0 ${(100 - cut).toFixed(2)}% 0 0)` : `inset(${(100 - cut).toFixed(2)}% 0 0 0)`;
      p.firstChild.style.inset = k.toFixed(2) + 'px'; const im = p.querySelector('img'), m = n === i ? a : b; if (!im) return; const W = w - 2 * k, H = h - 2 * k;
      let c = m.crop, iw; if (same) { c = mixv(a.crop, b.crop, v); iw = W / c[2]; } else iw = Math.max(W, at(n)[2] - 2 * KIND[m.kind].frame * F.u) / c[2];
      const ih = iw * m.size[1] / m.size[0]; im.style.cssText = `width:${iw.toFixed(2)}px;height:${ih.toFixed(2)}px;left:${(-c[0] * iw).toFixed(2)}px;top:${(-c[1] * ih - (same ? (c[3] * ih - H) / 2 : 0)).toFixed(2)}px`;
    });
  }
}
