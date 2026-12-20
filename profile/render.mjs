import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const require = createRequire(import.meta.url);
const cfg = JSON.parse(await readFile(here('./config.json')));
const font = {};
for (const w of [400, 700]) font[w] = await readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`));

const THEMES = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', dim: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', dim: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
};

// Data: real if fetched, otherwise clearly labelled sample data.
function sample() {
  const days = [], start = Date.UTC(2025, 11, 21);
  for (let i = 0; i < 365; i++) {
    const h = createHash('md5').update('d' + i).digest()[0];
    days.push({ date: new Date(start + i * 864e5).toISOString().slice(0, 10), count: (i > 200 && i < 215) ? 1 + h % 9 : h < 130 ? 0 : h % 8 });
  }
  return { sample: true, commits: 320, prs: 24, issues: 9, stars: 12, repos: 11, followers: 8, days, total: days.reduce((n, d) => n + d.count, 0), languages: { TypeScript: 40, 'C#': 28, JavaScript: 14, Python: 10, SCSS: 8 } };
}
const data = existsSync(here('./data/github.json')) ? JSON.parse(await readFile(here('./data/github.json'))) : sample();

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const txt = (x, y, s, { size = 20, fill, weight = 400, anchor = 'start', cls = '', style = '' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" class="${cls}" style="${style}">${esc(s)}</text>`;
const sq = (x, y, s, fill, delay, cls = 'pop', r = s * 0.22) =>
  `<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${s}" height="${s}" rx="${+r.toFixed(1)}" fill="${fill}"${delay == null ? '' : ` class="${cls}" style="animation-delay:${delay.toFixed(2)}s"`}/>`;
const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
function wrap(s, n, max = 2) {
  const lines = [''];
  for (const word of s.split(' ')) {
    const last = lines.at(-1);
    if (last && (last + ' ' + word).length > n) lines.push(word); else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  if (lines.length > max) lines.splice(max - 1, lines.length, clip(lines.slice(max - 1).join(' '), n));
  return lines;
}
function icon(name, x, y, size, fill) {
  const alias = { '.NET': 'dotnet', 'C#': 'sharp', 'Node.js': 'nodedotjs', 'SQL Server': 'microsoftsqlserver', HTML5: 'html5', Email: 'gmail', 'Three.js': 'threedotjs' };
  const slug = alias[name] ?? name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const found = icons['si' + slug[0].toUpperCase() + slug.slice(1)];
  if (found) return `<path transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}" d="${found.path}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/></g>`;
}

async function card(theme, w, h, body, { sampleTag = false, cycle = 12 } = {}) {
  const t = THEMES[theme];
  if (sampleTag && data.sample) body += txt(w - 24, 32, 'Sample data', { size: 16, fill: t.dim, anchor: 'end' });
  const chars = [...new Set((body.match(/>[^<]*</g) ?? []).join('').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)))].join('') + ' ';
  let faces = '';
  for (const wt of [400, 700]) faces += `@font-face{font-family:M;font-weight:${wt};src:url(data:font/woff2;base64,${(await subsetFont(font[wt], chars, { targetFormat: 'woff2' })).toString('base64')}) format('woff2')}`;
  const css = `${faces}text{font-family:M,monospace}
.pop,.drop,.flip,.fade,.draw,.grow{animation-duration:${cycle}s;animation-iteration-count:infinite;animation-fill-mode:both}
.pop,.drop,.flip{transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}.fade{animation-name:fade}.draw{animation-name:draw;stroke-dasharray:1}.grow{animation-name:grow;transform-box:fill-box;transform-origin:left}
@keyframes pop{0%{opacity:0;transform:scale(0)}4%{opacity:1;transform:scale(1.15)}6%,86%{opacity:1;transform:scale(1)}90%,100%{opacity:0;transform:scale(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-60px)}5%,86%{opacity:1;transform:none}90%,100%{opacity:0}}
@keyframes flip{0%{opacity:0;transform:rotateY(90deg)}6%,86%{opacity:1;transform:none}90%,100%{opacity:0;transform:rotateY(90deg)}}
@keyframes fade{0%{opacity:0}5%,86%{opacity:1}90%,100%{opacity:0}}
@keyframes draw{0%{stroke-dashoffset:1}25%,86%{stroke-dashoffset:0;opacity:1}90%,100%{stroke-dashoffset:0;opacity:0}}
@keyframes grow{0%{transform:scaleX(0)}25%,86%{transform:scaleX(1);opacity:1}90%,100%{opacity:0}}
.sweep{animation:sweep ${cycle}s infinite both;opacity:0}
@keyframes sweep{0%,30%{opacity:0;transform:translateX(0)}32%{opacity:.35}48%{opacity:.35;transform:translateX(660px)}50%,100%{opacity:0;transform:translateX(660px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${css}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>${body}</svg>`;
}
const title = (t, name, sub) => sq(24, 22, 12, t.sq[3]) + txt(46, 34, name, { fill: t.text, weight: 700 }) + (sub ? txt(46 + name.length * 12 + 16, 34, sub, { size: 16, fill: t.dim }) : '');

// Photo -> 40x40 grid of shade levels (0 = plain background).
const G = cfg.photo ? 64 : 40;
async function face() {
  const file = ['avatar.jpg', 'avatar.jpeg', 'avatar.png'].map(f => here('./' + f)).find(existsSync);
  if (!file) return Array.from({ length: 1600 }, (_, i) => { // placeholder silhouette until a photo is added
    const x = i % 40, y = Math.floor(i / 40);
    const head = ((x - 19.5) / 9) ** 2 + ((y - 15) / 11) ** 2 <= 1, body = ((x - 19.5) / 17) ** 2 + ((y - 42) / 13) ** 2 <= 1;
    return { lum: head || body ? 0.45 + 0.25 * ((x + y) % 3) / 2 : 1, bg: !(head || body) };
  });
  // Optional cfg.photo: crop square and outline (both in photo pixels) for busy or dark backgrounds.
  if (cfg.photo) {
    const { left, top, size, outline } = cfg.photo;
    const read = async input => (await sharp(input).resize(G, G).sharpen({ sigma: 1 }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }));
    const { data: img, info } = await read(await sharp(file).extract({ left, top, width: size, height: size }).toBuffer());
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${left} ${top} ${size} ${size}"><rect x="${left}" y="${top}" width="${size}" height="${size}" fill="#000"/><polygon fill="#fff" points="${outline}"/></svg>`;
    const mask = await read(Buffer.from(svg));
    const lum = Array.from({ length: G * G }, (_, i) => (0.299 * img[i * info.channels] + 0.587 * img[i * info.channels + 1] + 0.114 * img[i * info.channels + 2]) / 255);
    const bg = i => mask.data[i * mask.info.channels] < 128;
    const inside = lum.filter((_, i) => !bg(i)).sort((a, b) => a - b);
    const lo = inside[Math.floor(inside.length * 0.04)], hi = inside[Math.floor(inside.length * 0.96)];
    return lum.map((v, i) => ({ lum: Math.min(1, Math.max(0, (v - lo) / (hi - lo))), bg: bg(i) }));
  }
  const { data: px } = await sharp(file).rotate().resize(40, 40, { fit: 'cover', position: 'attention' }).flatten({ background: '#fff' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const at = i => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  const corners = [at(0), at(39)];
  return Array.from({ length: 1600 }, (_, i) => {
    const c = at(i);
    return { lum: (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, bg: corners.some(k => Math.hypot(...c.map((v, j) => v - k[j])) < 38) };
  });
}
const pixels = await face();

const FONT = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001', Y: '10001100011000101010001000010000100', Z: '11111000010001000100010001000011111', ' ': '0'.repeat(35) };

async function header(theme) {
  const t = THEMES[theme];
  let b = '';
  // Continuous shading over the theme ramp; squares animate by diagonal band to keep the file small.
  const ramp = theme === 'dark' ? ['#4A0C10', '#9A1218', '#E1141A', '#FF5A5E', '#FFC9C4'] : ['#FBD9D4', '#F08A80', '#E1141A', '#9A0B10', '#3A0305'];
  const mix = v => {
    const x = v * (ramp.length - 1), i = Math.min(ramp.length - 2, Math.floor(x)), f = x - i;
    return '#' + [1, 3, 5].map(k => Math.round(parseInt(ramp[i].slice(k, k + 2), 16) * (1 - f) + parseInt(ramp[i + 1].slice(k, k + 2), 16) * f).toString(16).padStart(2, '0')).join('');
  };
  const grid = Math.sqrt(pixels.length), step = 360 / grid, bands = [];
  pixels.forEach((p, i) => {
    const col = i % grid, row = Math.floor(i / grid);
    const fill = p.bg ? t.sq[0] : mix(theme === 'dark' ? p.lum : 1 - p.lum);
    (bands[Math.floor((col + row) * 40 / grid)] ??= []).push(sq(30 + col * step, 30 + row * step, +(step * 0.9).toFixed(2), fill));
  });
  bands.forEach((rects, i) => { b += `<g class="fade" style="animation-delay:${(i * 0.025).toFixed(2)}s">${rects.join('')}</g>`; });
  const name = [...cfg.name.toUpperCase()].filter(c => FONT[c]).slice(0, 8);
  const cols = Math.max(1, name.length * 6 + 1), cell = Math.min(24, Math.floor(820 / cols)), s = cell - 4;
  const gx = 420, gy = 50;
  for (let c = 0; c < cols; c++) for (let r = 0; r < 9; r++) {
    const x = gx + c * cell, y = gy + r * cell;
    const h = createHash('md5').update(`${c},${r}`).digest()[0];
    b += sq(x, y, s, t.sq[0]) + sq(x, y, s, t.sq[h % 3], null).replace('/>', ` opacity=".5"/>`).replace('<rect', '<rect class="noise"');
    const li = Math.floor((c - 1) / 6), lc = (c - 1) % 6;
    if (c > 0 && lc < 5 && r > 0 && r < 8 && FONT[name[li]]?.[(r - 1) * 5 + lc] === '1') b += sq(x, y, s, t.sq[3], 0.8 + c * 0.05);
  }
  b += `<style>.noise{animation:noise 12s infinite both;opacity:0}@keyframes noise{0%,8%{opacity:.8}20%,88%{opacity:0}100%{opacity:.8}}</style>`;
  b += `<rect class="sweep" x="${gx}" y="${gy}" width="40" height="${9 * cell}" fill="#fff"/>`;
  let y = gy + 9 * cell + 44;
  for (const line of wrap(cfg.role, 58)) { b += txt(gx, y, line, { size: 22, weight: 700, fill: t.text, cls: 'fade', style: 'animation-delay:2.2s' }); y += 30; }
  b += sq(gx, y - 10, 12, t.sq[3]) + txt(gx + 22, y + 2, cfg.location, { size: 18, fill: t.dim });
  return card(theme, 1280, 420, b);
}

async function about(theme) {
  const t = THEMES[theme], n = cfg.about.length, h = 90 + n * 48;
  let b = title(t, 'about', 'git log --graph');
  b += `<path d="M40 76V${76 + (n - 1) * 48}" pathLength="1" stroke="${t.sq[3]}" stroke-width="3" class="draw"/>`;
  cfg.about.forEach((c, i) => {
    const y = 76 + i * 48, hash = createHash('sha1').update(c.message).digest('hex').slice(0, 7), d = `animation-delay:${(i * 0.6).toFixed(1)}s`;
    b += sq(32, y - 8, 16, i ? t.sq[2] : t.sq[3], i * 0.6);
    let x = 70;
    b += `<g class="fade" style="${d}">` + txt(x, y + 6, hash, { size: 17, fill: t.dim });
    x += 90;
    if (i === 0) { b += txt(x, y + 6, '(HEAD -> main)', { size: 17, fill: t.sq[3], weight: 700 }); x += 160; }
    b += txt(x, y + 6, clip(c.message, i ? 84 : 70), { size: 18, fill: t.text }) + txt(1250, y + 6, c.date, { size: 16, fill: t.dim, anchor: 'end' }) + '</g>';
  });
  return card(theme, 1280, h, b);
}

async function stack(theme) {
  const t = THEMES[theme], list = cfg.stack.slice(0, 16);
  let b = title(t, 'stack');
  list.forEach((name, i) => {
    const x = 29 + (i % 8) * 155, y = 56 + Math.floor(i / 8) * 145;
    b += `<g class="flip" style="animation-delay:${(i * 0.12).toFixed(2)}s"><rect x="${x}" y="${y}" width="137" height="130" rx="14" fill="${t.sq[0]}"/>${icon(name, x + 44, y + 24, 48, t.sq[3])}${txt(x + 68, y + 108, name, { size: 17, fill: t.text, anchor: 'middle' })}</g>`;
  });
  return card(theme, 1280, 70 + Math.ceil(list.length / 8) * 145, b);
}

async function stats(theme) {
  const t = THEMES[theme];
  const items = [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const max = Math.log(Math.max(...items.map(i => i[1]), 1) + 1);
  let b = title(t, 'stats');
  items.forEach(([label, v], i) => {
    const x = 50 + i * 114, blocks = v ? Math.max(1, Math.round(Math.log(v + 1) / max * 9)) : 0;
    for (let k = 0; k < blocks; k++) b += sq(x + 18, 326 - k * 26, 34, t.sq[k > 5 ? 4 : k > 2 ? 3 : 2], i * 0.25 + k * 0.1, 'drop', 6).replace('height="34"', 'height="22"');
    b += txt(x + 35, 326 - blocks * 26 + 12, v, { size: 22, weight: 700, fill: t.text, anchor: 'middle' }) + txt(x + 35, 378, label, { size: 16, fill: t.dim, anchor: 'middle' });
  });
  return card(theme, 630, 400, b, { sampleTag: true });
}

async function languages(theme) {
  const t = THEMES[theme];
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const total = all.reduce((n, l) => n + l[1], 0);
  let b = title(t, 'languages');
  if (!total) return card(theme, 630, 400, b + txt(315, 210, 'No public code yet', { fill: t.dim, anchor: 'middle' }));
  const top = all.slice(0, 5);
  if (all.length > 5) top.push(['Other', all.slice(5).reduce((n, l) => n + l[1], 0)]);
  // Largest remainder, so the grid is exactly 100 squares.
  const parts = top.map(([name, v]) => ({ name, exact: v / total * 100, n: Math.floor(v / total * 100) }));
  let left = 100 - parts.reduce((n, p) => n + p.n, 0);
  [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach(p => { if (left-- > 0) p.n++; });
  const colors = [t.sq[3], t.sq[4], t.sq[2], t.sq[1], t.dim, t.border];
  parts.flatMap((p, i) => Array(p.n).fill(i)).forEach((li, i) => { b += sq(30 + (i % 10) * 32, 56 + Math.floor(i / 10) * 32, 27, colors[li], i * 0.03); });
  parts.forEach((p, i) => { const y = 100 + i * 42; b += sq(374, y - 13, 16, colors[i]) + txt(400, y, p.name, { size: 18, fill: t.text }) + txt(600, y, p.n + '%', { size: 18, fill: t.dim, anchor: 'end' }); });
  return card(theme, 630, 400, b, { sampleTag: true });
}

const fmt = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
async function streak(theme) {
  const t = THEMES[theme], days = data.days;
  let best = [], run = [];
  for (const d of days) { run = d.count ? [...run, d] : []; if (run.length > best.length) best = run; }
  let cur = [];
  // A day with nothing yet today does not break the streak.
  for (let i = days.length - 1; i >= 0; i--) { if (days[i].count) cur.unshift(days[i]); else if (i !== days.length - 1) break; }
  const max = Math.max(...days.map(d => d.count), 1), inBest = new Set(best.map(d => d.date));
  const offset = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  let b = title(t, 'streak'), k = 0;
  days.forEach((d, i) => {
    const col = Math.floor((i + offset) / 7), row = (i + offset) % 7;
    const x = 30 + col * 23, y = 58 + row * 23;
    b += sq(x, y, 19, t.sq[d.count ? Math.min(4, Math.ceil(d.count / max * 4)) : 0], col * 0.04);
    if (inBest.has(d.date)) b += sq(x, y, 19, t.sq[4], 3 + k++ * Math.min(0.2, 4 / best.length)).replace('/>', ` stroke="${t.text}" stroke-width="1.5"/>`);
  });
  const range = l => l.length ? `${fmt(l[0].date)} to ${fmt(l.at(-1).date)}` : 'none yet';
  [['total contributions', data.total, 'last 12 months'], ['current streak', `${cur.length} days`, range(cur)], ['longest streak', `${best.length} days`, range(best)]].forEach(([label, v, sub], i) => {
    const x = 30 + i * 410;
    b += txt(x, 260, v, { size: 30, weight: 700, fill: t.text }) + txt(x, 286, label, { size: 17, fill: t.sq[3] }) + txt(x, 310, sub, { size: 14, fill: t.dim });
  });
  return card(theme, 1280, 330, b, { sampleTag: true, cycle: 14 });
}

async function projectsHead(theme) {
  const t = THEMES[theme];
  return card(theme, 1280, 72, sq(24, 30, 12, t.sq[3]) + txt(46, 42, 'projects', { fill: t.text, weight: 700 }) + txt(174, 42, 'ls ./featured', { size: 16, fill: t.dim }));
}
async function project(theme, p) {
  const t = THEMES[theme];
  let b = sq(24, 26, 16, t.sq[3], 0) + txt(52, 41, clip(p.name, 40), { size: 22, weight: 700, fill: t.text });
  wrap(p.description, 50).forEach((l, i) => { b += txt(24, 86 + i * 28, l, { size: 18, fill: t.dim, cls: 'fade', style: `animation-delay:${0.3 + i * 0.3}s` }); });
  b += sq(24, 164, 14, t.sq[2], 0.8) + txt(46, 177, p.language, { size: 16, fill: t.text });
  let x = 66 + p.language.length * 10;
  p.tags.forEach((tag, i) => { const w = tag.length * 10 + 22; b += `<g class="pop" style="animation-delay:${1 + i * 0.2}s"><rect x="${x}" y="157" width="${w}" height="29" rx="7" fill="${t.sq[0]}"/>${txt(x + w / 2, 177, tag, { size: 15, fill: t.text, anchor: 'middle' })}</g>`; x += w + 10; });
  return card(theme, 630, 210, b);
}

async function link(theme, l) {
  const t = THEMES[theme];
  // LinkedIn and Portfolio have no simple-icons logo, so they get drawn icons.
  const line = d => `<g transform="translate(46 30) scale(1.5)" fill="none" stroke="${t.sq[3]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
  const own = { LinkedIn: line('<rect x="2" y="2" width="20" height="20" rx="4"/><path d="M7 10v7M7 7v.1M11 17v-7M11 13c0-4 6-4 6 0v4"/>'), Portfolio: line('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20"/>') };
  return card(theme, 300, 96, `<g class="pop" style="animation-delay:.2s">${own[l.label] ?? icon(l.label, 46, 30, 36, t.sq[3])}</g>` + txt(98, 56, l.label, { size: 24, weight: 700, fill: t.text }));
}

async function footer(theme) {
  const t = THEMES[theme];
  let b = txt(30, 42, '$ git push origin main', { fill: t.text, weight: 700 });
  for (let i = 0; i < 50; i++) b += sq(30 + i * 24.4, 62, 20, t.sq[0]) + sq(30 + i * 24.4, 62, 20, t.sq[3], 0.5 + i * 0.08);
  b += txt(30, 116, 'Everything up-to-date', { size: 18, fill: t.dim, cls: 'fade', style: 'animation-delay:5s' });
  return card(theme, 1280, 140, b);
}

await mkdir(here('./cards/'), { recursive: true });
async function emit(name, fn) { for (const th of ['light', 'dark']) await writeFile(here(`./cards/${name}-${th}.svg`), await fn(th)); }
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const pic = (name, width, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const linked = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;

for (const [n, f] of Object.entries({ header, about, stack, stats, languages, streak, projects: projectsHead, footer })) await emit(n, f);
for (const p of cfg.projects) await emit('project-' + slug(p.name), th => project(th, p));
for (const l of cfg.links) await emit('link-' + slug(l.label), th => link(th, l));

const projectPics = cfg.projects.map(p => linked(p.url, pic('project-' + slug(p.name), '49%', `${p.name}: ${p.description}`)));
const readme = [
  pic('header', '100%', `${cfg.name}, ${cfg.role}, ${cfg.location}`),
  pic('about', '100%', 'About: ' + cfg.about.map(a => a.message).join('; ')),
  pic('stack', '100%', 'Stack: ' + cfg.stack.join(', ')),
  pic('stats', '49%', `GitHub stats: ${data.commits} commits, ${data.prs} pull requests, ${data.repos} repos`) + '\n' + pic('languages', '49%', 'Most used languages'),
  pic('streak', '100%', `Contribution streak: ${data.total} contributions in the last year`),
  pic('projects', '100%', 'Projects'),
  projectPics.join('\n'),
  cfg.links.map(l => linked(l.url, pic('link-' + slug(l.label), `${Math.min(23, Math.floor(96 / cfg.links.length))}%`, l.label))).join('\n'),
  pic('footer', '100%', 'git push origin main: everything up-to-date'),
].map(s => `<p align="center">\n${s}\n</p>`).join('\n\n') + '\n';
await writeFile(here('../README.md'), readme);

const page = th => `<section style="background:${th === 'dark' ? '#0d1117' : '#fff'};padding:24px"><div style="max-width:846px;margin:auto">${readme.replace(/<source[^>]*>/g, '').replace(/-light\.svg/g, `-${th}.svg`).replaceAll('profile/cards/', 'cards/')}</div></section>`;
await writeFile(here('./preview.html'), `<!doctype html><meta charset="utf-8"><title>Profile preview</title><body style="margin:0">${page('dark')}${page('light')}`);
console.log(`Rendered cards${data.sample ? ' (sample data)' : ''}.`);
