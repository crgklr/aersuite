// ?info: what this browser measures, to read off a phone in a screenshot. Sends nothing, keeps nothing.
export function info(aer) {
  const root = document.documentElement, $ = q => document.querySelector(q), made = (css, p) => { const e = document.createElement('div'); e.style.cssText = css; p.append(e); return e; };
  const box = made('position:absolute;left:0;width:78%;margin-left:4%;z-index:99;background:#000d;color:#fff;font:12px/1.4 ui-monospace,Menlo,monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:none', document.body);
  const probe = made('position:absolute;visibility:hidden;width:0;top:0;left:0', document.body), unit = h => { probe.style.height = h; return +probe.getBoundingClientRect().height.toFixed(1); };
  const span = e => { if (!e) return 'none'; const r = e.getBoundingClientRect(); return `top ${r.top.toFixed(1)} bottom ${r.bottom.toFixed(1)} height ${r.height.toFixed(1)}`; };
  const name = e => e.id ? '#' + e.id : (e.closest('section') ? '#' + e.closest('section').id + ' ' : '') + e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().replace(/\s+/g, '.') : '');
  const show = () => {
    const a = aer(), ua = navigator.userAgent, W = innerWidth, H = innerHeight, v = window.visualViewport, big = Math.min(H, unit('100vh'));
    const held = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); if (!/fixed|sticky/.test(s.position) || s.display === 'none' || s.visibility !== 'visible') return false; const r = e.getBoundingClientRect(); return r.top < H - 4 && r.bottom >= H - 4 && r.height; });
    const strip = e => { const r = e.getBoundingClientRect(), k = r.height / big; return `${name(e)} ${r.height.toFixed(0)} = ${k.toFixed(2)} windows${r.width >= W * .9 && k <= 1.05 ? '  STRIP' : ''}`; };
    box.style.top = scrollY + Math.max(60, H * .12) + 'px';
    box.textContent = [
      `browser  ${(ua.match(/(CriOS|FxiOS|EdgiOS|Version|Chrome|Firefox)\/[\d.]+/) || ['?'])[0]}`, `system   ${(ua.match(/\(([^)]*)\)/) || [])[1] || '?'}`,
      `window   ${W} x ${H}  outer ${outerWidth} x ${outerHeight}  screen ${screen.width} x ${screen.height} @${devicePixelRatio}`,
      `visual   ${v ? `${v.width.toFixed(1)} x ${v.height.toFixed(1)}  top ${v.offsetTop.toFixed(1)}  zoom ${v.scale.toFixed(2)}` : 'none'}`,
      `svh ${unit('100svh')}  dvh ${unit('100dvh')}  lvh ${unit('100lvh')}  vh ${unit('100vh')}`,
      `safe     top ${unit('env(safe-area-inset-top)')}  bottom ${unit('env(safe-area-inset-bottom)')}`,
      `pin      ${span($('#pin'))}`, `canvas   ${span($('#sky'))}${a ? `  drawn ${a.sky.w} x ${a.sky.h}` : ''}`,
      `state    ${root.classList.contains('live') ? root.classList.contains('ready') ? 'live, ready' : 'live, loading' : 'static: ' + (root.dataset.static || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced motion' : 'no WebGL2 or asked for'))}  ${a?.since ? `${((performance.now() - a.since) / 1000).toFixed(0)} s since ready  tier ${a.sky.tier}  scene ${a.pos().toFixed(2)}` : ''}`,
      `scrollY  ${scrollY.toFixed(1)}  touch ${matchMedia('(hover: none)').matches}`, `edges    ${getComputedStyle($('#edge')).backgroundColor} / ${getComputedStyle(root).backgroundColor}`,
      `fixed or sticky at the bottom edge:`, ...(held.length ? held.map(e => '  ' + strip(e)) : ['  none']),
    ].join('\n');
  };
  show(); setInterval(show, 300); addEventListener('scroll', show, { passive: true });
}
