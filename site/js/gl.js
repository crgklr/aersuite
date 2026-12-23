import { SCENES, DECKS } from '../scenes.js';
import { layers, PHONE, TALL, file, place, camera, circle, scene, pc, pick, mix, mixv, smooth, clamp, TOUCH } from './pose.js';
import * as S from './shaders.js';

const TIERS = [ // render scale cap, cloud scale, march steps
  { dpr: 1.5, cloud: .5, steps: 44 }, { dpr: 1.25, cloud: .4, steps: 36 },
  { dpr: 1, cloud: .34, steps: 28 }, { dpr: .8, cloud: .26, steps: 22 },
];
const TOUCH_TIERS = [ // small windows with sharp screens: more pixels, a coarser cloud
  { dpr: 2.5, cloud: .3, steps: 30 }, { dpr: 2, cloud: .3, steps: 28 },
  { dpr: 1.5, cloud: .34, steps: 26 }, { dpr: 1.25, cloud: .34, steps: 22 },
];
const MAX_PX = 2.8e6, MAX_CLOUD_PX = 3.6e5, SPLIT = 6.9;
const pack = (L, moon) => [...L.sky, ...L.cloud, ...L.stone, L.ramp, ...(L.screen || [0, 1, 0]), L.paper ?? 0,
  L.screen ? L.inkTone : L.sea ? L.sea[0] : 0, L.sea ? L.sea[1] : 0, L.sea ? 1 : 0, L.disc, L.stars || 0, (L.ember || 0) * .55, L.flat, moon ? 1 : 0];

export class Sky {
  constructor(canvas, { tier = 1, onLost } = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no WebGL2');
    Object.assign(this, { gl, canvas, tier, T: TOUCH ? TOUCH_TIERS : TIERS, loading: 0, frame: 0, burst: 0, seed: 1, tex: new Map(), p: {}, pending: [] });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; onLost?.(); });
    gl.bindVertexArray(gl.createVertexArray());
    for (const [n, v, f] of [['noise', S.QUAD, S.NOISE], ['clouds', S.QUAD, S.CLOUDS], ['layer', S.LAYER_V, S.LAYER], ['comp', S.QUAD, S.COMP], ['final', S.QUAD, S.FINAL]]) this.compile(n, v, f);
  }
  compile(name, v, f) {
    const gl = this.gl, p = gl.createProgram(), sh = [];
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src.trim()); gl.compileShader(s); gl.attachShader(p, s); sh.push(s); }
    gl.linkProgram(p); this.pending.push({ name, p, sh });
  }
  async ready() { // waits for the driver without blocking the page where the browser allows it
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for (const { name, p, sh } of this.pending) {
      while (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 8));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p) + sh.map(s => gl.getShaderInfoLog(s)).join('\n'));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; }
      this.p[name] = { p, u };
    }
    this.bakeNoise(TOUCH || this.tier > 1 ? 64 : 96); this.bakeDecks(); this.resize(); await this.load('art/luts.png', false);
  }
  use(name, vals) {
    const gl = this.gl, { p, u } = this.p[name]; gl.useProgram(p); let unit = 0;
    for (const k in vals) {
      const a = u[k]; if (!a) continue; const v = vals[k];
      if (a.t === gl.SAMPLER_2D || a.t === gl.SAMPLER_3D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(a.t === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v); gl.uniform1i(a.l, unit++); }
      else if (a.t === gl.INT) gl.uniform1i(a.l, v);
      else if (typeof v === 'number') gl.uniform1f(a.l, v);
      else gl['uniform' + (a.n > 1 ? 4 : v.length) + 'fv'](a.l, v);
    }
  }
  tri() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  bakeNoise(n) {
    const gl = this.gl, t = this.noise = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, Math.log2(n) + 1 | 0, gl.RG8, n, n, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, n, n); gl.disable(gl.BLEND);
    for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); this.use('noise', { uZ: (z + .5) / n }); this.tri(); }
    gl.deleteFramebuffer(fb); gl.bindTexture(gl.TEXTURE_3D, t); gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  bakeDecks() {
    const n = 512, hi = 72, d = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const y = (i + .5) / n * hi; let c = 0;
      for (const k of DECKS) { const q = (y - k.y) / k.h; c = Math.max(c, k.cover * (q < 0 ? smooth(-1, -.55, q) : 1 - smooth(.1, 1, q))); }
      d[i] = c * 255; }
    this.deck = this.makeTex(n, 1, this.gl.R8, this.gl.RED, d); this.deckR = [0, hi, 0, 0];
  }
  makeTex(w, h, ifmt, fmt, data = null) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, data); this.params(gl.LINEAR); return t;
  }
  params(min) { const gl = this.gl, T = gl.TEXTURE_2D; gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  target(w, h) {
    const gl = this.gl, fb = gl.createFramebuffer(), tex = this.makeTex(w, h, gl.RGBA8, gl.RGBA); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { fb, tex, w, h };
  }
  resize() {
    const T = this.T[this.tier], cw = this.canvas.clientWidth || innerWidth, ch = this.canvas.clientHeight || innerHeight, gl = this.gl;
    const s = Math.min(devicePixelRatio || 1, T.dpr, Math.sqrt(MAX_PX / (cw * ch)));
    const w = Math.max(1, Math.round(cw * s)), h = Math.max(1, Math.round(ch * s)), c = Math.min(T.cloud, Math.sqrt(MAX_CLOUD_PX / (w * h)));
    this.w = this.canvas.width = w; this.h = this.canvas.height = h; this.asp = w / h;
    for (const t of [this.A, this.B, this.P, this.Q, this.c0, this.c1]) if (t) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); }
    this.A = this.target(w, h); this.B = this.target(w, h); this.P = this.target(w, h); this.Q = this.target(w, h);
    const a = Math.round(w * c), b = Math.round(h * c); this.c0 = this.target(a, b); this.c1 = this.target(a, b); this.fresh = true;
  }
  setTier(t) { this.tier = Math.min(this.T.length - 1, t); this.resize(); }
  get lowest() { return this.tier === this.T.length - 1; }
  load(src, mips = true) {
    if (this.tex.has(src)) return this.tex.get(src).done;
    const e = { t: null }; this.tex.set(src, e); const im = new Image(); im.src = src; this.loading++;
    return e.done = im.decode().then(() => {
      if (this.dead) return; const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let from = im;
      if (src.endsWith('.svg')) { from = document.createElement('canvas'); const k = 1400 / im.naturalWidth; from.width = 1400; from.height = im.naturalHeight * k; from.getContext('2d').drawImage(im, 0, 0, from.width, from.height); }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, mips); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D); this.params(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      Object.assign(e, { t, ar: im.naturalWidth / im.naturalHeight });
    }).catch(err => console.warn('art missing:', src, String(err))).finally(() => this.loading--);
  }
  loadFor(i) { return Promise.all(layers(PHONE.matches).filter(l => l.scene === i).map(l => this.load(file(l)))); }
  keep(i) { // scenes far away give their memory back; the browser still has the files
    const near = new Set(layers(PHONE.matches).filter(l => Math.abs(l.scene - i) <= (TOUCH ? 1 : 2)).map(file)); near.add('art/luts.png');
    for (const [k, e] of this.tex) if (!near.has(k) && e.t) { this.gl.deleteTexture(e.t); this.tex.delete(k); }
  }

  open(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  sprite(l, pos, F, time, water, kind) {
    const e = this.tex.get(file(l)), g = place(l, pos, F), gl = this.gl, box = y => [g.x / 50 / this.asp, y / 50, g.w / 100 / this.asp, g.h / 100];
    const q = { uTex: e.t, uTime: time, uFlipX: l.flip ? 1 : 0, uAlpha: 1, uFade: pick(l, F.phone).fade || 0, uWater: 0, uFlipY: 0, uKind: kind ?? (l.kind === 'sky' && !SCENES[l.scene].photo ? 1 : 0) };
    if (l.wide) { const w = 100 * this.asp / g.w, h = 100 / g.h, solid = c => c ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).concat(1) : [0, 0, 0, 0], o = pick(l, F.phone); Object.assign(q, { uWide: 1, uUp: l.kind === 'sky' ? 1 : 0, uRipple: l.ripple || 0, uTrim: [l.size.y, l.size.h].map(v => v / (l.tall ? TALL[1] : 1000)), uMap: [.5 - g.x / g.w - w / 2 - (l.drift || 0) * Math.sin(time * .07) / 1600, .5 + g.y / g.h - h / 2, w, h], uDeep: solid(o.deep), uLid: solid(o.lid) }); }
    else Object.assign(q, { uWide: 0, uRipple: 0, uDeep: [0, 0, 0, 0], uLid: [0, 0, 0, 0] });
    if (l.sea) { this.use('layer', { ...q, uWater: 1, uFlipY: 1, uBox: box(2 * water - g.y) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (l.sea) { gl.enable(gl.SCISSOR_TEST); const y = Math.max(0, Math.round((water / 100 + .5) * this.h)); gl.scissor(0, y, this.w, this.h - y); }
    this.use('layer', { ...q, uBox: l.wide ? [0, 0, 1, 1] : box(g.y) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST);
  }
  // Everything standing in scene `n`, as light, with the volume cloud behind and in front of it.
  stage(target, n, pos, F, time, water) {
    const gl = this.gl, px = [1 / this.c0.w, 1 / this.c0.h], cloud = near => { this.use('comp', { uTex: this.c0.tex, uPx: px, uNear: near }); this.tri(); };
    const list = layers(F.phone).filter(l => l.scene === n && l.kind !== 'glow' && this.tex.get(file(l))?.t), back = l => l.kind === 'sky' || l.far; this.open(target);
    for (const l of list.filter(back)) this.sprite(l, pos, F, time, water); if (!SCENES[n].photo) cloud(0); // finished pictures bring their own far clouds
    for (const l of list.filter(l => !back(l))) this.sprite(l, pos, F, time, water); cloud(1); gl.disable(gl.BLEND);
  }
  // The same scene in its own colors, for scenes that arrive as finished pictures.
  paint(target, n, pos, F, time, water) {
    const gl = this.gl; this.open(target);
    for (const l of layers(F.phone)) if (l.scene === n && this.tex.get(file(l))?.t) {
      if (l.kind === 'glow') gl.blendColor(0, 0, 0, .26 + .2 * Math.sin(time * .9) + .06 * Math.sin(time * 2.3)), gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); // breathes slowly, never flashes
      this.sprite(l, pos, F, time, water, 2); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.disable(gl.BLEND);
  }
  render(pos, { F, time = 0, blend = 1, sway = 0 }) {
    if (this.dead) return; const gl = this.gl, u = pos.u || 0, j = Math.min(pos.i + 1, SCENES.length - 1), a = scene(pos.i, F), b = scene(j, F), v = smooth(.1, .9, u), hump = Math.sin(Math.PI * u), t = time % 3600; this.frame++;
    const cam = camera(pos, F), cr = pc(F, ...scene(SCENES.length - 1, F).crater), Z = 25, crater = [cr[0] / 100 * Z + sway, cam.y + (cr[1] / 100 + cam.pitch) * Z, Z], water = -cam.pitch * 100;
    const common = { uRes: [this.w, this.h], uCam: [sway, cam.y, 0], uPitch: cam.pitch, uTime: t, uNoise: this.noise, uEmber: mix(a.look.ember || 0, b.look.ember || 0, v), uCrater: crater };
    [this.c0, this.c1] = [this.c1, this.c0]; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.c0.fb); gl.viewport(0, 0, this.c0.w, this.c0.h);
    this.use('clouds', { ...common, uDeck: this.deck, uPrev: this.c1.tex, uDeckR: this.deckR, uSplit: SPLIT, uCover: mix(a.thin, b.thin, v) + (pos.i < 4 ? (F.phone ? .15 : .5) * hump : 0), // the tide and the lava do the covering themselves
      uClear: mix(a.clear, b.clear, v) * (1 - .7 * hump ** 1.6), uVeil: 0,
      uBlend: this.fresh ? 1 : blend, uFrame: blend < 1 ? this.frame % 64 : 0, uSteps: this.T[this.tier].steps });
    this.tri(); this.fresh = false;
    const P = clamp((u - .1) / .58);
    if (P < 1) this.stage(this.A, pos.i, pos, F, t, water); if (P > 0) this.stage(this.B, j, pos, F, t, water);
    if (a.photo && P < 1) this.paint(this.P, pos.i, pos, F, t, water); if (b.photo && P > 0) this.paint(this.Q, j, pos, F, t, water);
    const half = s => s.halves ? pc(F, pick(s.halves, F.phone).x, 0)[0] : -999, look = s => pick(s.look, F.phone), left = s => pack(pick((s.halves || s).look, F.phone)), c = circle(pos, F), [cx, cy] = pc(F, c[0], c[1]);
    const calm = s => { const q = pc(F, s.calm[0], s.calm[1]); return [...q, s.calm[2] * F.k, s.calm[3] * F.k]; }, late = u > .5;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h);
    this.use('final', { ...common, uA: this.A.tex, uB: this.B.tex, uPhoto: this.P.tex, uPhotoB: this.Q.tex, uPhotoOn: [a.photo ? 1 : 0, b.photo ? 1 : 0], uScrim: [look(a).scrim || 0, look(b).scrim || 0], uTopS: [a, b].map(s => s.photo ? look(s).top || 0 : 1), uFrom: pc(F, b.circle[0], b.circle[1]), uHalfTop: F.phone && (a.halves || b.halves) ? pc(F, 0, pick((a.halves || b.halves), true).top)[1] : 999, uLut: this.tex.get('art/luts.png').t, uP: P, uHalfA: half(a), uHalfB: half(b), uBurst: this.burst, uSeed: this.seed, uSea: a.look.sea || b.look.sea ? 1 : 0,
      uText: late ? smooth(.55, .9, u) * .92 : (1 - smooth(.05, .4, u)) * .92, uCalm: calm(late ? b : a), uOver: F.phone ? 1 : 0, uOpen: a.open ? pc(F, 0, a.open)[1] : 99, uMode: u ? [4, 1, 5, 3, 6, 7, 0][pos.i] : 0, uRad: c[2] * F.k, uDisc: [cx, cy, Math.max(.01, c[2] * F.k * .618), 1],
      uL: [...pack(look(a), a.moon), ...left(a), ...pack(look(b), b.moon), ...left(b)] });
    this.tri();
  }
}
