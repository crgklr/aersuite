// Everything about the page lives here: words, pictures, art, light, lines, credits.
// After changing WORDS, WINDOWS or CREDITS run `node build.mjs`: it writes them into index.html as plain
// HTML. Art, light, lines and clouds are read live.
//
// FRAME. Positions are pixels in the art director's own frames: 1600 x 1000 on a wide window, 780 x 1688
// on a phone (`phone: {...}` overrides). The frame scales to fit and stands on the bottom of the window.
//
// ART. layers: [{ src, at: [x, y, scale] }]  the full render's top left corner, as in style/frames.py.
//   art/sizes.js knows how each file was trimmed. A layer with the same `key` in the next scene is the
//   same object: it travels from one place to the other. Others leave by `out` and arrive from `into` [x, y].
//   kind: 'sky' fills the window; wide: spans the window, mirrored past its edges; deep, lid: a color it settles into at the bottom or above the top; small: phones load the -s file; edge 'l' and grow: [x, y] keep a cut side at the window's edge;
//   photo: true (on the scene) shows the layers in their own colors instead of coloring their light; flip mirrors; sea mirrors it in the water; far puts it behind the clouds
//
// foot: the color of the picture's lowest edge, for the strip a phone browser shows under its address bar. roof: the color of its top edge, for the status bar. Measure both with the phone tools.
//
// LOOK. Art holds light only (0 black, 1 white). A row of art/luts.png turns light into color:
//   sky: [horizon, zenith]  cloud: [shadow, light]  sea: [dark, light]  disc: the moon's tone
//   stone: [pivot, floor, amount]  where highlights fold back, how far, how much
//   screen: [1 dots | 2 lines, cell in % of height, angle], paper, inkTone: its two tones
//   flat: a calm tone, laid over the sky inside `calm: [x, y, radius x, radius y]`, behind the words
//
// WINDOW. One window never leaves the page; `win` is what it is in each scene.
//   kind: lens | tv | plate | files | empty | term.  size: the file's own pixels.  at: [x, y, width]
//   crop: [x, y, w, h] as fractions of the file. The height follows from crop and width.
//   photo scenes: look.scrim = how strongly the ground behind the words is evened out, look.top = the same behind the menu; drift = how far it sways, in units
// PEEKS are smaller pictures beside it, same fields.

const COBALT = '#0F36C4', NAVY = '#07134F', CREAM = '#FFFBF0';
const GH = 'https://github.com/crgklr', FILES = { kind: 'files', size: [2780, 1620] };
const LENS = { src: 'art/lens.webp', size: [1125, 975] }; // the hero picture developed the other way; frame x 700..1600, y 120..900
const AERPLAY = { src: 'shots/aerplay.webp', size: [2340, 1620], kind: 'card' };

const tall = (n, o = {}) => ({ src: `art/${n}-tall.webp`, tall: true, wide: true, edge: null, at: [-290, -140, 1], ...o }); // composed for phones by tools/tall.py

export const SCENES = [
  {
    id: 'olympus', name: 'Olympus', hold: .5, foot: '#C7D7EA', roof: '#0A1E74',
    ink: NAVY, navInk: CREAM, head: NAVY, ground: COBALT, line: CREAM, suite: '#A9D3FF',
    copy: { h1: true, title: 'Free Linux apps that get along with Macs and Apple TV.', body: [], links: [['Install', '#install'], ['See the apps', '#aerplay']],
      at: [72, 832, 480], phone: { at: [48, 1378, 690] } },
    win: { ...LENS, kind: 'lens', crop: [.1511, .2538, .6667, .3333], at: [836, 318, 600], phone: { crop: [.12, .2538, .8333, .3333], at: [150, 850, 750] } },
    look: { ramp: 0, sky: [.47, .17], cloud: [.45, 1], stone: [.6, .4, 0], disc: .4, flat: .74, scrim: .5, top: 1, phone: { top: 0 } }, photo: true, summit: true,
    calm: [230, 930, 520, 150], phone: { calm: [330, 1500, 760, 400], open: 640, circle: [482, 904, 392], lines: 'lines/olympus-r3.svg', linesAt: [-658, 532, 1] },
    cam: 60, thin: .1, clear: 6, lines: 'lines/olympus-r3.svg', circle: [1140, 372, 392], moon: 0,
    layers: [ // back to front, as in style/LAYERS.md
      { src: 'art/olympus-sky.webp', kind: 'sky', wide: true, at: [0, 0, 1], out: [0, -50], phone: tall('olympus-sky') },
      { src: 'art/olympus-mountain.webp', edge: 'l', at: [0, 0, 1], out: [0, -110], phone: tall('olympus-mountain') }, // rises only: its left side is cut
      { src: 'art/olympus-clouds.webp', wide: true, drift: 16, at: [0, 0, 1], out: [0, -230], phone: tall('olympus-clouds') },
      { src: 'art/logo-aer.svg', at: [49.4, 124.7, 2.16], size: [389.3, 240.6], out: [0, -300], phone: { at: [33, 160, 1.78], top: true } },
      { key: 'venus', src: 'art/olympus-statue.webp', small: true, at: [668, 28, .8], phone: { at: [10, 560, .8], fade: .12 } },
    ],
  },
  {
    id: 'aerplay', name: 'AerPlay', hold: .7, foot: '#BCCEE7', roof: '#FEFAEF',
    ink: NAVY, head: COBALT, ground: '#FDF6E3', line: COBALT, suite: '#2F6FF2',
    copy: { title: 'AerPlay', body: ['Find a video on the web.<br>Play it on your Apple TV.', 'Ads, pop-ups, and redirects on the page are blocked, so all that reaches the TV is the video.'], links: [['AerPlay on GitHub', GH + '/aerplay']],
      head: [66, 125, 100], at: [70, 262, 480], phone: { at: [52, 250, 660] } },
    win: { ...LENS, kind: 'tv', crop: [.1, .323, .7778, .505], at: [640, 96, 1040], phone: { at: [60, 690, 860] } },
    peeks: [ // two close crops of one card: the whole card would be too small to read
      { ...AERPLAY, crop: [.1368, .9074, .27, .0877], at: [60, 716, 640], phone: { at: [48, 1360, 600] }, alt: 'AerPlay has found a video, The Long Way Home' },
      { ...AERPLAY, crop: [.735, .9074, .1282, .0877], at: [500, 822, 310], phone: { at: [400, 1480, 330] }, alt: 'Its Play on TV button' },
    ],
    look: { ramp: 1, sky: [.99, .99], cloud: [.86, .98], stone: [.9, .75, .25], disc: .9, flat: .99, screen: [1, .7, 22.5], paper: .99, inkTone: 0, phone: { ramp: 0, sky: [.42, .99], cloud: [.70, .97], paper: .97, inkTone: .27, flat: .97 } },
    calm: [300, 300, 700, 300], cam: 48, thin: .5, clear: 3, lines: 'lines/aerplay.svg', circle: [1130, 470, 392], moon: 0, phone: { thin: .1, calm: [390, 230, 900, 330], circle: [520, 900, 330] },
    layers: [{ ...tall('aerplay-sky'), kind: 'sky', only: 'phone', into: [0, 60], out: [0, -120] },
      { key: 'venus', src: 'art/venus.webp', at: [950, 370, .8], out: [0, -380], phone: { at: [120, 930, .72] } }],
  },
  {
    id: 'aeremote', name: 'AeRemote', hold: .7, foot: '#FCAF8F', roof: '#F35E4A',
    ink: '#1B0B5E', head: '#1B0B5E', ground: '#FF5A36', line: '#FFF6E6', suite: '#1B0B5E',
    copy: { title: 'AeRemote', body: ['The Apple TV remote, on your desktop.', 'Swipe on the touchpad, type with your real keyboard, and see what’s playing. On GNOME it also sits in Quick Settings.'], links: [['AeRemote on GitHub', GH + '/aeremote']],
      head: [66, 117, 86], at: [70, 208, 420], phone: { at: [52, 250, 660] } },
    win: { src: 'shots/aeremote.webp', size: [688, 1448], kind: 'plate', crop: [0, 0, 1, .74], at: [560, 104, 600], phone: { at: [78, 900, 540] }, alt: 'The AeRemote window: what’s playing at the top, and a large touch surface' },
    look: { ramp: 2, sky: [.6, .6], cloud: [.585, .63], stone: [.74, .4, 1], disc: .6, flat: .6, scrim: .35 }, photo: true, grow: [1158, 600],
    calm: [270, 260, 420, 300], cam: 37, thin: .1, clear: 3, lines: 'lines/aeremote-r3.svg', circle: [860, 612, 392], moon: 0, phone: { calm: [390, 330, 900, 330], circle: [348, 1320, 392], grow: [620, 1270], lines: 'lines/aeremote-r3.svg', linesAt: [200.8, 1052.8, .362] },
    layers: [
      { src: 'art/aeremote-sky.webp', kind: 'sky', wide: true, at: [0, 0, 1], into: [0, 60], out: [0, -60], phone: tall('aeremote-sky') },
      { src: 'art/aeremote-temple.webp', edge: 'l', at: [0, 0, 1], into: [0, 170], out: [0, -130], phone: tall('aeremote-temple', { at: [-290, -70, 1] }) },
      { src: 'art/aeremote-clouds.webp', wide: true, drift: 16, at: [0, 0, 1], into: [0, 320], out: [0, -260], phone: tall('aeremote-clouds') },
      { src: 'art/aeremote-statue.webp', small: true, grow: [1158, 600], at: [0, 0, 1], into: [520, 0], out: [520, 0], phone: { at: [200.8, 1052.8, .362] } }, // comes and goes on the right: its right side is cut
    ],
  },
  {
    id: 'pillars', name: 'The Acropolis', hold: .7, foot: '#EDD6B6', roof: '#FDA35A',
    ink: '#0C1668', head: '#0C1668', ground: '#FF9A5A', line: '#0C1668', suite: '#1532C8',
    copy: { title: 'Nautilus Pillars', body: ['Folders in columns, in GNOME Files.', 'As in the Mac’s Finder, with a preview and details of the file you pick. <span class="nb">Press <kbd>Ctrl</kbd> <kbd>3</kbd>.</span>'], links: [['Pillars on GitHub', GH + '/aer-extensions']],
      head: [66, 98, 72], at: [70, 276, 370], phone: { at: [52, 236, 660] } },
    win: { ...FILES, src: 'shots/pillars.webp', crop: [.3476, .057, .6524, .53], at: [560, 500, 1120], phone: { crop: [.5255, .057, .4745, .43], at: [60, 1010, 1010] }, alt: 'Folders in columns in GNOME Files, ending in a preview of a photo' },
    look: { ramp: 3, sky: [.985, .9], cloud: [.94, .66], stone: [.66, .34, 1], disc: 1, flat: .9 },
    calm: [230, 260, 330, 330], cam: 26, thin: .3, clear: 6, lines: 'lines/pillars.svg', circle: [865, 330, 300], moon: 0, phone: { thin: .08, contour: [[[150, 1500], [148, 1250], [152, 900]], [[-10, 640], [300, 632], [790, 641]], [[628, 900], [631, 1100], [626, 1480]]],
      calm: [390, 300, 900, 330], circle: [300, 700, 300] },
    contour: [[[494, 900], [492, 700], [497, 480], [494, 262]], [[472, 196], [760, 190], [1060, 199], [1600, 192]], [[934, 262], [937, 420], [930, 600], [935, 760]]],
    layers: [
      { src: 'art/sky-burnt.webp', kind: 'sky', key: 'burnt', phone: tall('pillars-sky') },
      { src: 'art/column.webp', at: [448.8, 201.6, .5573], into: [-200, 700], out: [-420, 0], phone: { at: [101.7, 834.7, .6085] } },
      { src: 'art/column.webp', at: [753.9, 201.6, .5573], into: [0, 900], out: [-260, 0], phone: { at: [434.8, 834.7, .6085] } },
      { src: 'art/column.webp', at: [1059, 201.6, .5573], into: [200, 1100], out: [520, 0], phone: { at: [767.9, 834.7, .6085] } },
    ],
  },
  {
    id: 'split', name: 'Two faces', hold: .7, foot: '#E9E1CA', roof: '#FEC894',
    ink: '#0C1668', head: '#1532C8', ground: '#FFF1D6', line: '#1532C8', suite: '#2F6FF2',
    copy: { title: 'Nautilus Split', body: ['Two folders side by side, in one Files window.', 'As in KDE’s Dolphin. Press <kbd>F3</kbd> to open the second pane, and again to close it.'], links: [['Split on GitHub', GH + '/aer-extensions']],
      head: [64, 74, 84], at: [68, 186, 330], apart: true, phone: { at: [52, 236, 676] } },
    win: { ...FILES, src: 'shots/split.webp', crop: [.173, .0568, .827, .53], at: [153.3, 588, 1290], phone: { crop: [.3724, .0568, .3724, .52], at: [-108.4, 1150, 860] }, alt: 'Two folders side by side in GNOME Files' },
    look: { ramp: 3, sky: [.985, .9], cloud: [.94, .66], stone: [.66, .34, 1], disc: 1, flat: .74 },
    halves: { x: 800, look: { ramp: 3, sky: [.74, .74], cloud: [.75, .735], stone: [.6, .4, 0], disc: .74, flat: .74, screen: [2, .5, 0], paper: .74, inkTone: .2, phone: { sky: [.69, .75], cloud: [.645, .75] } }, phone: { x: 390, top: -4000 } }, // one picture, developed two ways
    calm: [-900, 0, 10, 10], cam: 25, thin: .3, clear: 6, lines: 'lines/janus.svg', circle: [800, 330, 330], moon: 0, phone: { head: '#0C1668', thin: .08, calm: [-900, 0, 10, 10], circle: [390, 900, 350], lines: 'lines/janus-phone.svg', linesAt: [0, 140, 1] },
    layers: [
      { src: 'art/sky-burnt.webp', kind: 'sky', key: 'burnt', phone: tall('pillars-sky') },
      { src: 'art/herm.webp', at: [332, -36, .72], into: [0, 260], phone: { at: [-156, 470, .84] } },
    ],
  },
  {
    id: 'aerdrop', name: 'The sirens', hold: .6, foot: '#083B46', roof: '#022935',
    ink: '#FDF6E3', head: '#FDF6E3', ground: '#073F4E', line: '#E9E3B4', suite: '#8CC8FF',
    copy: { title: 'Next: AerDrop', lines: 2, body: ['AirDrop between Linux and Apple devices. It’s in development and not ready to download.'], links: [], head: [66, 90, 76], at: [70, 276, 400], phone: { at: [52, 250, 660] } },
    win: { kind: 'empty', size: [470, 246], at: [72, 690, 470], phone: { size: [600, 240], at: [90, 1230, 600] }, text: 'In development.<br>Nothing to show yet.' },
    look: { ramp: 4, sky: [.5, .16], cloud: [.3, .62], stone: [.7, .4, 1], disc: .985, flat: .2, scrim: .5, top: .85 }, photo: true,
    calm: [260, 220, 500, 240], cam: 2.6, horizon: 604, thin: .1, clear: 6, lines: 'lines/sirens-r3.svg', circle: [1046, 262, 309.2], moon: 0, phone: { horizon: 981, calm: [330, 270, 700, 230], circle: [390, 701, 253.5], lines: 'lines/sirens-r3.svg', linesAt: [-467.7, 485.7, .82] },
    layers: ['sky', 'moon', 'sea', 'statue'].map(n => ({ // one group: the sea holds her reflection, and she is cut at the water line, so nothing here may move alone
      src: `art/sirens-${n}.webp`, small: n === 'moon' || n === 'statue', at: [0, 0, 1], into: [0, 0], out: [0, -150], phone: n === 'sky' || n === 'sea' ? tall('sirens-' + n) : { at: [-467.7, 485.7, .82] },
      ...(n === 'sky' ? { kind: 'sky', wide: true } : n === 'sea' ? { wide: true, ripple: .012 } : {}),
    })),
  },
  {
    id: 'install', name: 'Vesuvius', hold: 'flow', foot: '#00141C', roof: '#011921',
    ink: '#FDF6E3', head: '#FDF6E3', ground: '#002B36', line: '#FFB454', suite: '#8CC8FF',
    copy: {
      title: 'Install', head: [66, 82, 104], at: [70, 216, 400], phone: { at: [52, 236, 440] },
      body: ['Add the Aer repository once, and updates arrive with the rest of your system. Leave out any package you don’t want.'],
      commands: [ // word for word from the current site
        { title: 'Fedora 44', code: `sudo curl -fsSL -o /etc/yum.repos.d/aer.repo https://crgklr.github.io/aersuite/aer.repo
sudo dnf install aerplay aeremote nautilus-pillars nautilus-split` },
        { title: 'Ubuntu 26.04 and Debian 13', code: `. /etc/os-release
sudo install -d /etc/apt/keyrings
sudo curl -fsSL -o /etc/apt/keyrings/aer.gpg https://crgklr.github.io/aersuite/aer.gpg
echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/aer.gpg] https://crgklr.github.io/aersuite/deb/$ID$VERSION_ID stable main" | sudo tee /etc/apt/sources.list.d/aer.list
sudo apt update
sudo apt install aerplay aeremote nautilus-pillars nautilus-split` },
        { title: 'Only the GNOME Files extensions', code: `curl -fsSL https://crgklr.github.io/aersuite/extensions.sh | bash`,
          note: `For just one, add <code>-s -- pillars</code> or <code>-s -- split</code> to the end. <a href="${GH}/aer-extensions">Read the script first</a> if you like.` },
      ],
      after: 'On another distribution, get the AppImage of <a href="https://github.com/crgklr/aerplay/releases/latest">AerPlay</a> or <a href="https://github.com/crgklr/aeremote/releases/latest">AeRemote</a>.',
    },
    win: { kind: 'term' },
    look: { ramp: 5, sky: [.4, .12], cloud: [.16, .5], stone: [.7, .36, 1], disc: .9, flat: .2, ember: .5, scrim: .75, top: .95 }, photo: true,
    calm: [230, 220, 360, 200], cam: 2.6, horizon: 640, thin: .1, clear: 6, lines: 'lines/vesuvius-r3.svg', circle: [642, 446, 306, 80], moon: 0, phone: { calm: [200, 330, 400, 330], horizon: 1200, crater: [640, 960], lines: 'lines/vesuvius-r3.svg', linesAt: [-560, 555, .7], circle: [640, 960, 398, 104] },
    crater: [642, 446],
    layers: [
      { src: 'art/vesuvius-sky.webp', kind: 'sky', wide: true, at: [0, 0, 1], into: [0, 0], phone: tall('vesuvius-sky') },
      { src: 'art/vesuvius-plume.webp', kind: 'glow', at: [0, 0, 1], into: [0, 0], phone: tall('vesuvius-plume') }, // the glowing parts again; they breathe
      { src: 'art/vesuvius-statue.webp', small: true, at: [0, 0, 1], into: [110, 60], phone: { at: [-560, 555, .7], fade: .2 } },
    ],
  },
];

// Volume cloud by altitude: y = middle, h = half thickness, cover 0..1. The camera falls through it.
export const DECKS = [
  { y: 57.3, h: 2.1, cover: .74 }, { y: 63, h: 2.2, cover: .5 },
  { y: 52, h: 2.4, cover: .5 }, { y: 43.2, h: 2.4, cover: .66 }, { y: 41, h: 6, cover: .4 },
  { y: 32.6, h: 2.2, cover: .68 }, { y: 22.8, h: 1.9, cover: .66 }, { y: 15.5, h: 3.4, cover: .72 },
];

// Shown in the footer. Only what the page really uses; wording and licenses from assets/ASSETS.md.
const BY3 = ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'], BY4 = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], CC0 = ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'];
export const CREDITS = [
  { what: 'Sirena (Kerameikos)', by: 'photo by Xinstalker at Italian Wikipedia', license: BY3, url: 'https://commons.wikimedia.org/wiki/File:Sirena_(Kerameikos).jpg', changed: 'Cropped, cut out and recolored' },
  { what: 'Lone Cloud at the Aegean Sea sunset', by: 'photo by Esin Üstün', license: ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'], url: 'https://commons.wikimedia.org/wiki/File:Lone_Cloud_at_the_Aegean_Sea_sunset_(18593726713).jpg', changed: 'Its water only, reshaped and recolored' },
  { what: 'Hand', by: '3D model by Madee', license: BY4, url: 'https://sketchfab.com/3d-models/hand-77de7400397f4b68ac17c10c0062b4cc', changed: 'Rendered and recolored' },
  { what: 'Double Headed Herm', by: '3D model by the Fitzwilliam Museum', license: BY4, url: 'https://sketchfab.com/3d-models/double-headed-herm-ddee64ba84444039ae1033d8d7e8b66f', changed: 'Rendered and recolored' },
  { what: 'Venus', by: 'Musée Saint-Raymond, Toulouse', license: CC0, url: 'https://sketchfab.com/3d-models/venus-dd50296725c54dc6a7dc68f2b9acc9d0' },
  { what: 'Augustus in an oak crown', by: 'Musée Saint-Raymond, Toulouse', license: CC0, url: 'https://sketchfab.com/3d-models/buste-dauguste-couronne-de-chene-6ccc01ad1cda47f3b2511ef6fbf07e0b' },
  { what: 'Olympus Mytikas from Skala', by: 'Melkov and Hike395', license: CC0, url: 'https://commons.wikimedia.org/wiki/File:Olympus_Mytikas_from_Skala.jpg' },
  { what: 'Cumulus congestus over Gåseberg 4', by: 'W.carter', license: CC0, url: 'https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_4.jpg' },
  { what: 'Cumulus congestus over Gåseberg 1', by: 'W.carter', license: CC0, url: 'https://commons.wikimedia.org/wiki/File:Cumulus_congestus_over_G%C3%A5seberg_1.jpg' },
  { what: 'Between Amsterdam and Budapest, from airplane, 18', by: 'Christo', license: CC0, url: 'https://commons.wikimedia.org/wiki/File:Between_Amsterdam_and_Budapest,_from_airplane,_18.jpg' },
  { what: 'East Facade of the Parthenon', by: 'George E. Koronaios', license: CC0, url: 'https://commons.wikimedia.org/wiki/File:East_Facade_of_the_Parthenon_on_July_30,_2019.jpg' },
  { what: 'Mount Vesuvius at Midnight, 1868', by: 'Albert Bierstadt, Cleveland Museum of Art', license: CC0, url: 'https://clevelandart.org/art/1949.541' },
  { what: 'Kloofendal 48d Partly Cloudy', by: 'sky by Greg Zaal, Poly Haven', license: CC0, url: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky' },
];
export const FOOTER = 'GPL-3.0. Much of this code was written with AI assistance. Aer Suite is not affiliated with or endorsed by Apple. Apple TV, AirPlay, AirDrop, Finder, and Mac are trademarks of Apple Inc.<br>Package signing key: <code>@FPR@</code>';
