// Where everything is at a scroll position. The picture, the lines and the window all ask here, so they
// cannot drift apart. pos: { i, hold } while stopped at scene i, { i, u } on the way to scene i + 1.
import { SCENES } from '../scenes.js';
import { SIZES } from '../art/sizes.js';
export const mix = (a, b, u) => a + (b - a) * u, mixv = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = u => u * u * u * (u * (u * 6 - 15) + 10);
export const pick = (o, phone) => phone && o.phone ? { ...o, ...o.phone } : o;
export const PHONE = matchMedia('(max-aspect-ratio: 1/1)'), TOUCH = matchMedia('(hover: none)').matches;

// The art director's frame on this screen: u = CSS pixels per frame pixel. Same formula as --u in style.css.
export function frame(stageH, canvasH, width) {
  const phone = PHONE.matches, FW = phone ? 780 : 1600, FH = phone ? 1688 : 1000;
  const u = phone ? Math.min(innerWidth / 780, stageH / 1800) : Math.min(stageH / 1000, innerWidth / 1600);
  return { phone, FW, FH, u, ex: Math.max(0, (width / u - FW) / 2), W: width, Hs: stageH, H: canvasH, asp: width / canvasH, x0: width / 2 - FW / 2 * u, y0: stageH - FH * u, k: u / canvasH * 100 };
}
export const px = (F, x, y, top) => [F.x0 + x * F.u, (top ? 0 : F.y0) + y * F.u];             // frame -> CSS pixels
export const pc = (F, x, y, top) => { const p = px(F, x, y, top); return [(p[0] - F.W / 2) / F.H * 100, 50 - p[1] / F.H * 100]; }; // -> % of height from the middle, y up
export const scene = (i, F) => pick(SCENES[i], F.phone);

// tall: a picture composed for phones, TALL units wide and high. ex: how far the window reaches past the frame, each side. Phones load the small file of a layer that has one.
export const file = l => l.small && PHONE.matches ? l.src.replace(/(?=\.\w+$)/, '-s') : l.src;
export const TALL = [1360, 2272];
const list = phone => SCENES.flatMap((s, scene) => s.layers.filter(l => !l.only || (l.only === 'phone') === phone).map(l => pick(l, phone)).map((l, k) => ({ ...l, k, scene, size: l.size ? { x: 0, y: 0, w: l.size[0], h: l.size[1], full: l.size[0] } : SIZES[l.src.replace(/^.*\/|\.\w+$/g, '')] })));
const both = { wide: list(false), phone: list(true) };
export const layers = phone => phone ? both.phone : both.wide;
const twin = (l, d, F) => l.key && layers(F.phone).find(o => o.scene === l.scene + d && o.key === l.key);

// -> { x, y } middle and { w, h } size, in % of window height
export function place(l, pos, F) {
  const o = pick(l, F.phone), u = pos.u || 0, v = ease(u), here = pos.i === l.scene;
  if (l.kind === 'sky' && !l.wide) { // fills the window with room to spare, and slides at the pace of the far sky
    const w = Math.max(F.asp * 104, 160 * F.k * 10, 160), h = w * 1300 / 1600, drift = twin(l, here ? 1 : -1, F) ? 0 : here ? 9 * v : -9 * (1 - v);
    return { x: -(o.shift || 0) * F.k * .4, y: -2 + drift + (here ? 1.2 * (pos.hold ?? 1) : 0), w, h };
  }
  let at = o.at, dx = 0, dy = 0; const t = u ? twin(l, here ? 1 : -1, F) : null;
  if (t) at = mixv(at, pick(t, F.phone).at, here ? v : 1 - v);
  else if (here) [dx, dy] = (o.out || [0, -190]).map(d => d * v); else [dx, dy] = (o.into || [0, 240]).map(d => d * (1 - v));
  let [x, y, s] = at; const z = l.size, g = o.grow;
  if (l.edge === 'l') x -= F.ex; // its cut side stays at the window's edge
  if (g) { const X = x + g[0] * s, Y = y + g[1] * s, q = grow(F, X); x = X - g[0] * s * q; y = Y - g[1] * s * q; s *= q; } // or it grows from one point until it reaches it
  if (l.wide) { const [W, H] = l.tall ? TALL : [1600, 1000], [a, b] = pc(F, x + dx + W / 2 * s, y + dy + H / 2 * s, o.top); return { x: a, y: b, w: W * s * F.k, h: H * s * F.k }; }
  const X = x + s * (l.flip ? z.full - z.x - z.w : z.x) + dx, Y = y + s * z.y + dy, [a, b] = pc(F, X + s * z.w / 2, Y + s * z.h / 2, o.top);
  return { x: a, y: b, w: s * z.w * F.k, h: s * z.h * F.k };
}
export const grow = (F, X) => Math.max(1, (F.FW + F.ex - X) / (F.FW - X));
export function camera(pos, F) {
  const p = i => { const s = scene(i, F); return s.horizon ? -pc(F, 0, s.horizon)[1] / 100 : 0; }, j = Math.min(pos.i + 1, SCENES.length - 1), v = ease(pos.u || 0);
  return { y: mix(SCENES[pos.i].cam, SCENES[j].cam, v), pitch: mix(p(pos.i), p(j), v) };
}
// The circle that travels the whole page: head, television, dial, arch, two faces, moon, crater. [x, y, rx, ry] in frame pixels.
export function circle(pos, F) {
  const g = i => { const c = scene(i, F).circle; return [c[0], c[1], c[2], c[3] ?? c[2]]; };
  return pos.u ? mixv(g(pos.i), g(pos.i + 1), ease(pos.u)) : g(pos.i);
}
// The window's box in one scene, in CSS pixels.
export function box(i, F) {
  const w = pick(SCENES[i].win, F.phone); if (w.kind === 'term') return null;
  const [x, y, W] = w.at, c = w.crop, h = w.kind === 'empty' ? w.size[1] : w.kind === 'tv' ? (W - 14) * 9 / 16 + 14 : W * c[3] * w.size[1] / (c[2] * w.size[0]);
  return [...px(F, x, y), W * F.u, h * F.u];
}
