// node scripts/build.mjs: writes the words and product pictures in scenes.js into index.html as plain HTML.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { SCENES, FOOTER, CREDITS } from '../site/scenes.js';
const URL_BASE = 'https://crgklr.github.io/aersuite/';
const here = f => new URL('../site/' + f, import.meta.url), r = v => +v.toFixed(5);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vars = o => Object.entries(o).map(([k, x]) => `--${k}:${x}`).join(';');
const shot = (s, main) => {
  const p = { ...s, ...s.phone }, [x, y, w] = s.at, [mx, my, mw] = p.at, cls = `shot on ${s.kind}${main ? ' main' : ''}${s.only ? ` only-${s.only}` : ''}`;
  if (s.kind === 'empty') return `<figure class="${cls}" style="${vars({ x, y, w, mx, my, mw, ar: r(s.size[0] / s.size[1]), mar: r(p.size[0] / p.size[1]) })}"><div class="view"><p>${s.text}</p></div></figure>`;
  const [W, H] = s.size, c = s.crop, m = p.crop;
  for (const q of [c, m]) if (Math.min(...q) < 0 || q[0] + q[2] > 1.0001 || q[1] + q[3] > 1.0001) throw new Error(`${s.src}: the crop leaves the picture`);
  if (!existsSync(here(s.src))) console.warn('MISSING', s.src);
  const tv = s.kind === 'tv', style = vars({ x, y, w, mx, my, mw, ar: tv ? r(w / ((w - 14) * 9 / 16 + 14)) : r(c[2] * W / (c[3] * H)), mar: tv ? r(mw / ((mw - 14) * 9 / 16 + 14)) : r(m[2] * W / (m[3] * H)), cx: c[0], cy: c[1], cw: c[2], ch: c[3], mcx: m[0], mcy: m[1], mcw: m[2], mch: m[3] });
  const img = `<img src="${s.src}" width="${W}" height="${H}" alt="${esc(s.alt || '')}" loading="lazy" fetchpriority="low" decoding="async">`;
  return `<figure class="${cls}" style="${style}">${s.alt ? `<a class="view" href="${s.src}" aria-label="${esc(s.alt)}. Open the whole picture">${img}</a>` : `<div class="view">${img}</div>`}</figure>`;
};
const section = (s, i) => {
  const c = s.copy, p = { ...c, ...c.phone }, [x, y, w] = c.at, [mx, my, mw] = p.at, words = c.title.split(' ');
  const say = `<div class="say on" style="${vars({ x, y, w, mx, my, mw })}">
${c.h1 ? `<h1 id="t-${s.id}">${esc(c.title)}</h1>\n` : ''}${c.body.map(b => `<p>${b}</p>`).join('\n')}${c.links?.length ? `\n<div class="links">${c.links.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join('')}</div>` : ''}
</div>`;
  const head = c.h1 ? '' : `<h2 id="t-${s.id}" class="on${c.apart ? ' apart' : ''}" style="${vars({ x: c.head[0], y: c.head[1], size: c.head[2], msize: c.title.length > 13 ? 76 : c.title.length > 9 ? 84 : 104 })}">${c.apart ? words.map(t => `<span>${t}</span>`).join(' ') : c.title.length > 13 || c.lines ? words.join('<br class="only-wide"> ') : esc(c.title)}</h2>\n`;
  const term = c.commands ? `\n<div class="term">${c.commands.map(k => `
<div class="cmd"><header><h3>${esc(k.title)}</h3><button type="button" hidden aria-label="Copy the ${esc(k.title)} commands">Copy</button></header>
<div class="line"><pre tabindex="0"><code>${esc(k.code).replaceAll('&quot;', '"')}</code></pre></div>${k.note ? `<p class="note">${k.note}</p>` : ''}</div>`).join('')}
<p class="after">${c.after}</p>
</div>` : '';
  return `<section id="${s.id}"${i ? '' : ' class="hero"'} aria-labelledby="t-${s.id}" style="--hold:${s.hold === 'flow' ? 0 : s.hold};--ink:${s.ink};${s.phone?.ink ? `--ink-p:${s.phone.ink};` : ''}${s.phone?.head ? `--head-p:${s.phone.head};` : ''}--head:${s.head};--ground:${s.ground};--still:url(stills/${s.id}.webp);--still-wide:url(stills/${s.id}-wide.webp);--still-tall:url(stills/${s.id}-tall.webp)">
<div class="stage">
${head}${say}${s.win.kind === 'term' ? '' : '\n' + shot(s.win, true)}${(s.peeks || []).map(q => '\n' + shot(q)).join('')}${term}</div>
</section>`; };
const credits = CREDITS.map(c => `<a href="${c.url}">${esc(c.what)}</a>, ${esc(c.by)} (<a href="${c.license[1]}">${c.license[0]}</a>)${c.changed ? ', ' + c.changed.toLowerCase() : ''}`).join('; ');
const [, , shift = '', script] = readFileSync(here('art/logo-hero.svg'), 'utf8').match(/<path class="suite"(?=([^>]*))(?:[^>]*?(transform="[^"]*"))?[^>]*? d="([^"]*)"/);
const logo = readFileSync(here('art/logo-small.svg'), 'utf8').replace(/ fill="[^"]*"/g, '').replace(/ stroke="[^"]*"/g, ' stroke="currentColor"').replace(/ width="[^"]*" height="[^"]*"/, '').replace(/\n/g, '');
writeFileSync(here('index.html'), `<!doctype html>
<html lang="en">
<!-- Written by scripts/build.mjs from site/scenes.js. Edit those, not this. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Aer Suite</title>
<meta name="description" content="Free Linux apps that get along with your Mac and Apple TV: play video on the TV, use your computer as its remote, and browse files in columns or side by side.">
<link rel="canonical" href="${URL_BASE}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aer Suite">
<meta property="og:title" content="Aer Suite">
<meta property="og:description" content="Free Linux apps that get along with Macs and Apple TV.">
<meta property="og:url" content="${URL_BASE}">
<meta property="og:image" content="${URL_BASE}share.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Aer Suite, beside a marble head of Venus above the clouds of Mount Olympus">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" media="(hover:none)" content="${SCENES[0].roof}">
<meta name="theme-color" content="${SCENES[0].ground}">
<script>if(window.WebGL2RenderingContext&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/[?&]static/.test(location.search))document.documentElement.classList.add('live','first')</script>
<link rel="icon" href="icon.svg">
<link rel="stylesheet" href="style.css">
${[['-tall', '(max-aspect-ratio:1/1)'], ['-wide', '(min-aspect-ratio:8/5)'], ['', '(min-aspect-ratio:1001/1000) and (max-aspect-ratio:1599/1000)']].map(([s, m]) => `<link rel="preload" href="stills/olympus${s}.webp" as="image" media="${m}" fetchpriority="high">`).join('\n')}
<link rel="preload" href="fonts/cinzel.woff2" as="font" type="font/woff2" crossorigin>
${['js/gl.js', 'js/lines.js', 'js/win.js', 'art/sizes.js', 'js/pose.js', 'js/shaders.js', 'scenes.js'].map(f => `<link rel="modulepreload" href="${f}">`).join('')}
<script type="module" src="js/main.js" onerror="document.documentElement.classList.remove('live','first')"></script>
</head>
<body>
<a class="skip" href="#install">Skip to install</a>
<i id="edge" aria-hidden="true"></i>
<div id="world" aria-hidden="true"><div><div id="pin"><canvas id="sky"></canvas><svg id="lines"></svg><div id="win"></div><svg id="suite" viewBox="-6.2 53.1 389.3 240.6"><path ${shift} d="${script}"/></svg></div></div></div>
<nav class="top" aria-label="Main"><a class="brand" href="#olympus" aria-label="Aer Suite">${logo}</a><a class="opt" href="#aerplay">Apps</a><a class="opt" href="#pillars">Files</a><a href="#install">Install</a><a href="https://github.com/crgklr/aersuite">GitHub</a></nav>
<nav class="rail" aria-label="Scenes">${SCENES.map(s => `<a href="#${s.id}"><span>${s.name}</span></a>`).join('')}</nav>
<main>
${SCENES.map(section).join('\n')}
</main>
<footer><p>${FOOTER}</p><p>Pictures: ${credits}. All were cut out, cropped and recolored for this page. The pictures keep their own licenses.</p></footer>
</body>
</html>
`);
