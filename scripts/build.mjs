// Builds ../assets/*.svg, ../README.md and ../preview.html.
// cd scripts && npm ci && npm run build
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

const HERE = import.meta.dirname;
const ROOT = path.join(HERE, '..');
const ASSETS = path.join(ROOT, 'assets');
const MEDIA = path.join(HERE, 'media');
fs.mkdirSync(ASSETS, { recursive: true });

const USER = 'https://github.com/davidfgcorreia';
const C = { bg: '#0b1110', card: '#111817', ink: '#f3fbf7', soft: '#a3b5ae', green: '#3ddc97', dim: '#23705a', pale: '#d8ffec', red: '#ff5d5d', line: '#2b4740' };

const fontFile = (pkg, name) => path.join(HERE, 'node_modules/@fontsource', pkg, 'files', name);
const loadFont = (name) => {
  const b = fs.readFileSync(fontFile('geist-sans', name));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const SANS = loadFont('geist-sans-latin-500-normal.woff');
const BOLD = loadFont('geist-sans-latin-600-normal.woff');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Text becomes outlines because GitHub blocks web fonts inside README images.
function text(font, s, x, y, size, fill, { end = false, track = 0 } = {}) {
  const x0 = end ? x - font.getAdvanceWidth(s, size) : x;
  return `<path fill="${fill}" d="${font.getPath(s, x0, y, size, { letterSpacing: track }).toPathData(1)}"/>`;
}

// ---------- Banner: one ASCII point cloud that morphs between three shapes ----------
const COLS = 84, ROWS = 37, CELL = 6.3, N = 22000, FPS = 8, HOLD = 2.8, MORPH = 1.2;
const TAU = Math.PI * 2;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const sphere = (cx, cy, cz, r) => {
  const z = 2 * rnd() - 1, a = TAU * rnd(), q = Math.sqrt(1 - z * z);
  const n = [q * Math.cos(a), q * Math.sin(a), z];
  return [cx + r * n[0], cy + r * n[1], cz + r * n[2], ...n];
};
const tube = (p, q, r) => {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), u = d.map((v) => v / l);
  const h = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let a = cross(u, h); const la = Math.hypot(...a); a = a.map((v) => v / la);
  const b = cross(u, a), t = rnd(), w = TAU * rnd();
  const n = a.map((v, i) => v * Math.cos(w) + b[i] * Math.sin(w));
  return [...p.map((v, i) => v + d[i] * t + n[i] * r), ...n];
};
const ring = (R, r, from = 0, to = TAU, cy = 0) => {
  const a = from + (to - from) * rnd(), w = TAU * rnd();
  const n = [Math.cos(w) * Math.cos(a), Math.cos(w) * Math.sin(a), Math.sin(w)];
  return [R * Math.cos(a) + r * n[0], cy + R * Math.sin(a) + r * n[1], r * n[2], ...n];
};
const pick = (parts) => {
  let k = rnd() * parts.reduce((s, [w]) => s + w, 0);
  for (const [w, make] of parts) if ((k -= w) <= 0) return make();
  return parts.at(-1)[1]();
};

const LAYERS = [3, 4, 2].map((n, i) =>
  Array.from({ length: n }, (_, j) => [(i - 1) * 2.5, (j - (n - 1) / 2) * 1.2, i % 2 ? 0.3 : -0.3]));
const EDGES = LAYERS.slice(1).flatMap((layer, i) => layer.flatMap((q) => LAYERS[i].map((p) => [p, q])));
const network = () => pick([
  [0.55, () => { const l = LAYERS.flat(); return sphere(...l[Math.floor(rnd() * l.length)], 0.36); }],
  [0.45, () => tube(...EDGES[Math.floor(rnd() * EDGES.length)], 0.015)],
]);

const inKeyhole = (x, y) => Math.hypot(x, y + 0.5) < 0.36 || (Math.abs(x) < 0.17 && y < -0.5 && y > -1.35);
const padlock = () => pick([
  [0.75, () => {
    const W = 1.45, H = 1.1, D = 0.5, cy = -0.75;
    for (;;) {
      const face = rnd(), u = 2 * rnd() - 1, v = 2 * rnd() - 1, s = rnd() < 0.5 ? -1 : 1;
      if (face < 0.7) {
        if (inKeyhole(u * W, cy + v * H)) continue;
        return [u * W, cy + v * H, D, 0, 0, 1]; // front only, so the keyhole stays dark
      }
      return face < 0.85 ? [s * W, cy + u * H, v * D, s, 0, 0] : [u * W, cy + s * H, v * D, 0, s, 0];
    }
  }],
  [0.17, () => ring(0.88, 0.2, 0, Math.PI, 0.95)],
  [0.08, () => { const x = rnd() < 0.5 ? -0.88 : 0.88; return tube([x, 0.2, 0], [x, 0.95, 0], 0.2); }],
]);

const helm = () => pick([
  [0.5, () => ring(1.6, 0.17)],
  [0.12, () => sphere(0, 0, 0, 0.42)],
  [0.38, () => {
    const a = Math.PI / 2 + (Math.floor(rnd() * 7) / 7) * TAU;
    return tube([0.3 * Math.cos(a), 0.3 * Math.sin(a), 0], [2.15 * Math.cos(a), 2.15 * Math.sin(a), 0], 0.1);
  }],
]);

const SHAPES = [['AI', network], ['Cybersecurity', padlock], ['MLOps', helm]].map(([label, make]) => ({
  label, pts: Array.from({ length: N }, make),
}));
const LOOP = SHAPES.length * (HOLD + MORPH);
const FRAMES = Math.round(LOOP * FPS);

function asciiFrame(f) {
  const t = f / FPS, span = HOLD + MORPH;
  const i = Math.floor(t / span), local = t - i * span;
  const k = Math.max(0, (local - HOLD) / MORPH), e = k * k * (3 - 2 * k);
  const a = SHAPES[i].pts, b = SHAPES[(i + 1) % SHAPES.length].pts;
  const swing = 0.42 * Math.sin((TAU * t) / span), tilt = 0.16 * Math.sin((TAU * 2 * t) / LOOP);
  const [cy, sy, ct, st] = [Math.cos(swing), Math.sin(swing), Math.cos(tilt), Math.sin(tilt)];
  const rot = (x, y, z) => { const x1 = x * cy + z * sy, z1 = z * cy - x * sy; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
  const burst = 1 + 0.12 * Math.sin(Math.PI * e);
  const depth = new Float32Array(COLS * ROWS), grid = new Array(COLS * ROWS).fill(' ');
  for (let n = 0; n < N; n++) {
    const p = a[n], q = b[n], m = (j) => p[j] + (q[j] - p[j]) * e;
    const [x, y, z] = rot(m(0) * burst, m(1) * burst, m(2) * burst);
    const inv = 1 / (8 - z);
    const c = Math.round(COLS / 2 + (54 * x * inv) / 0.6), r = Math.round(ROWS / 2 - 54 * y * inv);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS || inv <= depth[r * COLS + c]) continue;
    depth[r * COLS + c] = inv;
    const [nx, ny, nz] = rot(m(3), m(4), m(5));
    const lum = Math.max(0, Math.min(0.999, 0.28 + 0.62 * (nx * -0.35 + ny * 0.5 + nz * 0.79)));
    grid[r * COLS + c] = '.,-~:;=!*#$@'[Math.floor(lum * 12)];
  }
  return Array.from({ length: ROWS }, (_, r) => grid.slice(r * COLS, (r + 1) * COLS).join(''));
}

const tone = (ch) => ('.,-~'.includes(ch) ? 'd' : ':;=!'.includes(ch) ? 'm' : 'h');
function frameSvg(lines, f) {
  const rows = lines.map((line, r) => {
    const s = line.trim();
    if (!s) return '';
    const lead = line.length - line.trimStart().length;
    const runs = s.match(/[.,\-~ ]+|[:;=! ]+|[*#$@ ]+/g).map((run) => `<tspan class="${tone(run.trim()[0] ?? '.')}">${esc(run)}</tspan>`).join('');
    return `<tspan x="${(lead * CELL * 0.6).toFixed(1)}" y="${((r + 1) * CELL * 0.92).toFixed(1)}">${runs}</tspan>`;
  }).join('');
  return `<text class="f${f ? '' : ' first'}" style="animation-delay:${(f / FPS - LOOP).toFixed(2)}s">${rows}</text>`;
}

function banner() {
  const mono = fs.readFileSync(fontFile('geist-mono', 'geist-mono-latin-500-normal.woff2')).toString('base64');
  const art = Array.from({ length: FRAMES }, (_, f) => frameSvg(asciiFrame(f), f)).join('');
  const span = 100 / SHAPES.length;
  let x = 48;
  const labels = SHAPES.map(({ label }, i) => {
    const w = SANS.getAdvanceWidth(label, 17);
    const out = text(SANS, label, x, 148, 17, C.soft) +
      `<g class="on" style="animation-delay:${(i * (HOLD + MORPH) - LOOP).toFixed(1)}s">${text(SANS, label, x, 148, 17, C.green)}<rect x="${x}" y="157" width="${w.toFixed(1)}" height="2" rx="1" fill="${C.green}"/></g>`;
    x += w + 22;
    return out;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="846" height="220" viewBox="0 0 846 220" role="img" aria-labelledby="t">
<title id="t">David Correia. AI, cybersecurity and MLOps. Lisbon, Portugal.</title>
<defs><clipPath id="r"><rect x="5" width="836" height="218" rx="16"/></clipPath>
<radialGradient id="g"><stop stop-color="#17493a" stop-opacity=".75"/><stop offset="1" stop-color="${C.bg}" stop-opacity="0"/></radialGradient></defs>
<style>@font-face{font-family:GM;src:url(data:font/woff2;base64,${mono}) format('woff2')}
.f{font:500 ${CELL}px GM,monospace;white-space:pre;opacity:0}.first{opacity:1}.on{opacity:0}
.d{fill:${C.dim}}.m{fill:${C.green}}.h{fill:${C.pale}}
@keyframes f{0%{opacity:1}${(100 / FRAMES).toFixed(4)}%,100%{opacity:0}}
@keyframes on{0%,${(span - 5).toFixed(1)}%{opacity:1}${span.toFixed(1)}%,97%{opacity:0}100%{opacity:1}}
@media(prefers-reduced-motion:no-preference){.f{animation:f ${LOOP}s step-end infinite}.on{animation:on ${LOOP}s linear infinite}}</style>
<g clip-path="url(#r)"><rect width="846" height="220" fill="${C.bg}"/><ellipse cx="672" cy="110" rx="250" ry="170" fill="url(#g)"/>
${text(BOLD, 'David Correia', 45, 108, 58, C.ink, { track: -0.035 })}${labels}
<g transform="translate(${(672 - COLS * CELL * 0.3).toFixed(1)} 1)">${art}</g></g></svg>`;
}

// ---------- Tile pictures: each returns SVG filling w x h ----------
const image = (name, w, h, attrs = '') =>
  `<image ${attrs} href="data:image/webp;base64,${fs.readFileSync(path.join(MEDIA, name)).toString('base64')}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;

const slides = (names, hold = 3.5) => (w, h) => {
  const total = names.length * hold, pct = (s) => ((100 * s) / total).toFixed(2);
  return names.map((name, i) => {
    if (!i) return image(`${name}.webp`, w, h);
    const last = i === names.length - 1, start = i * hold, end = start + hold;
    return `<style>@keyframes s${i}{0%,${pct(start - 0.6)}%{opacity:0}${pct(start)}%,${pct(last ? end - 0.6 : end)}%{opacity:1}${pct(last ? end : end + 0.6)}%,100%{opacity:0}}.s${i}{opacity:0;animation:s${i} ${total}s linear infinite}</style>` +
      image(`${name}.webp`, w, h, `class="s${i}"`);
  }).join('');
};

// Video frames flipped in order. Each shot has its own pace, and its last frame holds.
// The network sits underneath as the still for reduced motion.
const film = (shots, poster) => (w, h) => {
  const frames = shots.flatMap(({ prefix, each, hold }) => {
    const names = fs.readdirSync(MEDIA).filter((n) => n.startsWith(prefix)).sort();
    return names.map((name, i) => ({ name, time: i === names.length - 1 ? hold : each }));
  });
  const total = frames.reduce((sum, f) => sum + f.time, 0);
  const css = [...new Set(frames.map((f) => f.time))]
    .map((time) => `@keyframes v${time * 100}{0%{opacity:1}${((100 * time) / total).toFixed(4)}%,100%{opacity:0}}`).join('');
  let at = 0;
  const images = frames.map(({ name, time }) => {
    const style = `animation:v${time * 100} ${total.toFixed(2)}s step-end ${(at - total).toFixed(2)}s infinite`;
    at += time;
    return image(name, w, h, `class="v" style="${style}"`);
  }).join('');
  return `<style>${css}.v{opacity:0}</style>${image(poster, w, h)}${images}`;
};

// Four replicas: the leader proposes, the honest ones vote, the faulty one stays red.
function consensus(w, h) {
  const L = [w / 2, 26], R = [[w / 2 - 88, 80], [w / 2, 84], [w / 2 + 88, 80]];
  const lines = R.map(([x, y]) => `<path d="M${L}L${x} ${y}" stroke="${C.line}" stroke-width="1.5"/>`).join('');
  const dots = R.map(([x, y], i) => {
    const bad = i === 2, mv = `translate(${x - L[0]}px,${y - L[1]}px)`;
    return `<style>@keyframes p${i}{0%,8%{transform:none;opacity:0}10%{opacity:1}30%{transform:${mv};opacity:1}32%,42%{transform:${mv};opacity:0}${bad ? '100%{opacity:0}' : `44%{transform:${mv};opacity:1}64%{transform:none;opacity:1}66%,100%{transform:none;opacity:0}`}}.p${i}{opacity:0;animation:p${i} 5s ease-in-out infinite}</style><circle class="p${i}" cx="${L[0]}" cy="${L[1]}" r="4" fill="${C.pale}"/>`;
  }).join('');
  const node = ([x, y], color, cls = '') => `<circle cx="${x}" cy="${y}" r="12" fill="${C.bg}" stroke="${color}" stroke-width="2"/><circle class="${cls}" cx="${x}" cy="${y}" r="6" fill="${color}"/>`;
  return `<style>@keyframes ok{0%,64%{opacity:.15}70%,94%{opacity:1}100%{opacity:.15}}.ok{animation:ok 5s infinite}</style><rect width="${w}" height="${h}" fill="#0d1a17"/>${lines}${dots}${node(L, C.green, 'ok')}${node(R[0], C.green, 'ok')}${node(R[1], C.green, 'ok')}${node(R[2], C.red)}`;
}

// A workflow graph whose tasks finish from left to right.
function dag(w, h) {
  const T = [[14, 44, 0], [80, 18, 1], [80, 70, 1], [146, 44, 2], [212, 44, 3]], B = [46, 20];
  const E = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]];
  const edges = E.map(([a, b]) => {
    const x1 = T[a][0] + B[0], y1 = T[a][1] + 10, x2 = T[b][0], y2 = T[b][1] + 10, m = (x1 + x2) / 2;
    return `<path d="M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}" fill="none" stroke="#3a5f7d" stroke-width="1.5"/>`;
  }).join('');
  const tasks = T.map(([x, y, step]) => `<g transform="translate(${x} ${y})"><rect width="46" height="20" rx="5" fill="#132433" stroke="#3a5f7d"/><g class="t${step}"><rect width="46" height="20" rx="5" fill="${C.green}"/><path d="M18 10l4 4 7-8" fill="none" stroke="#0b1110" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g></g>`).join('');
  const css = [0, 1, 2, 3].map((s) => `@keyframes t${s}{0%,${8 + s * 15}%{opacity:0}${13 + s * 15}%,92%{opacity:1}100%{opacity:0}}.t${s}{animation:t${s} 6s infinite}`).join('');
  return `<style>${css}</style><rect width="${w}" height="${h}" fill="#0c1722"/>${edges}${tasks}`;
}

// ---------- Tiles ----------
const TILES = [
  { id: 'amber', big: true, name: 'Amber', stat: '20/20', desc: 'AI movie picks on self-hosted Kubernetes', url: `${USER}/amber-movie-hub`, art: slides(['amber-1', 'amber-2', 'amber-3']) },
  { id: 'vantage', big: true, name: 'Vantage', stat: '~3312 Elo', desc: 'Chess engine with its own neural network', url: `${USER}/vantage-chess-engine`, art: film([
    { prefix: 'vantage-a', each: 0.1, hold: 1 },
    { prefix: 'vantage-b', each: 0.25, hold: 0.5 },
    { prefix: 'vantage-c', each: 0.2, hold: 0.6 },
  ], 'vantage-b11.webp') },
  { id: 'quantumtrace', name: 'QuantumTrace', stat: 'Security', desc: 'Finds crypto that quantum will break', url: `${USER}/Bedrock_QTrace`, art: slides(['qtrace-1', 'qtrace-2']) },
  { id: 'depchain', name: 'DepChain', stat: 'BFT', desc: 'Consensus that survives bad nodes', url: `${USER}/DepChain`, art: consensus },
  { id: 'airflow', name: 'Apache Airflow', stat: '3 PRs', desc: 'Merged open-source UI work', url: 'https://github.com/apache/airflow/pulls?q=is%3Apr+author%3Adavidfgcorreia+is%3Amerged', art: dag },
  { id: 'hackcity', big: true, name: 'Hack the City', stat: '3rd place', desc: 'Finds abandoned bikes and routes the pickup', url: `${USER}/hackcity`, art: slides(['hack-1', 'hack-2', 'hack-3']) },
  { id: 'mycorner', big: true, name: 'My Corner', stat: 'Live', desc: 'My website, an interactive 3D cabin', url: 'https://davidfcorreia.com', art: slides(['corner-1']) },
];

function tile({ name, stat, desc, big, art }) {
  const [w, h, foot, pad, size] = big ? [423, 206, 62, 16, 22] : [282, 172, 59, 14, 18];
  const tw = w - 10, th = h - 4, ih = th - foot, right = tw - pad;
  if (pad + BOLD.getAdvanceWidth(name, size) + 14 > right - BOLD.getAdvanceWidth(stat, 14)) throw new Error(`Name and stat collide: ${name}`);
  if (SANS.getAdvanceWidth(desc, 13.5) > tw - pad * 2) throw new Error(`Description too long: ${name}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t">
<title id="t">${esc(`${name}. ${desc}. ${stat}.`)}</title>
<defs><clipPath id="r"><rect width="${tw}" height="${th}" rx="14"/></clipPath><clipPath id="a"><rect width="${tw}" height="${ih}"/></clipPath></defs>
<g transform="translate(5 0)" clip-path="url(#r)"><rect width="${tw}" height="${th}" fill="${C.card}"/><g clip-path="url(#a)">${art(tw, ih)}</g>
<g class="full">${text(BOLD, name, pad, ih + 26, size, C.ink)}${text(BOLD, stat, right, ih + 25, 14, C.green, { end: true })}${text(SANS, desc, pad, ih + 46, 13.5, C.soft)}</g>
<g class="small">${text(BOLD, name, pad, ih + 40, big ? 31 : 28, C.ink)}</g></g>
<style>.small{display:none}@media(max-width:${big ? 300 : 200}px){.small{display:inline}.full{display:none}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style></svg>`;
}

// ---------- Output ----------
const write = (name, svg) => {
  fs.writeFileSync(path.join(ASSETS, name), svg);
  console.log(name.padEnd(20), `${Math.round(svg.length / 1024)} KB`);
};
write('banner.svg', banner());
for (const t of TILES) write(`${t.id}.svg`, tile(t));

const img = (t) => `<a href="${t.url.replace(/&/g, '&amp;')}"><img src="assets/${t.id}.svg" width="${t.big ? '50%' : '33.33%'}" alt="${esc(`${t.name}: ${t.desc}. ${t.stat}.`)}"></a>`;
const rows = [TILES.slice(0, 2), TILES.slice(2, 5), TILES.slice(5)].map((r) => `  ${r.map(img).join('')}`).join('<br>\n');
const readme = `<p><a href="https://davidfcorreia.com"><img src="assets/banner.svg" width="100%" alt="David Correia. AI, cybersecurity and MLOps. Lisbon, Portugal."></a></p>

<p align="center">I build AI systems, the infrastructure that runs them and the security around them.<br>
Master's student in AI and Cybersecurity at <a href="https://tecnico.ulisboa.pt">Instituto Superior Técnico</a>, Lisbon.<br>
My thesis is on checkpointing LLM training on spot VMs.</p>

<p align="center">
  <a href="https://davidfcorreia.com">davidfcorreia.com</a> &nbsp;·&nbsp;
  <a href="https://www.linkedin.com/in/david-c0rreia">LinkedIn</a> &nbsp;·&nbsp;
  <a href="https://devpost.com/davidfgcorreia">Devpost</a>
</p>

<p align="center">
${rows}
</p>

<p align="center"><sub>Amber, QuantumTrace, DepChain and Hack the City are team projects. Each repo credits the people I built it with.</sub></p>
`;
fs.writeFileSync(path.join(ROOT, 'README.md'), readme);
fs.writeFileSync(path.join(ROOT, 'preview.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile preview</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;background:light-dark(#fff,#0d1117);color:light-dark(#1f2328,#f0f6fc);max-width:846px;margin:32px auto;padding:0 16px}img{max-width:100%;vertical-align:middle}a{color:light-dark(#0969da,#4493f8)}p{margin:0 0 16px}</style>
${readme}`);
