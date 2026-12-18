// Build per-slide audio: one file per slide named <slide-id> (e.g. 1.1-0.mp3).
// Derives per-sentence start times from real silences in the file, falls back to
// proportional character share when the silence count does not match the sentence count.
import fs from 'fs';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1]]);
  return a;
}, []));
const SRC = args.src, OUT = args.out || 'assets/audio/slides', DATA = args.data || 'assets/js/data-content.js';
if (!SRC) { console.error('usage: node tools/slide-audio.mjs --src <folder> [--out dir] [--data data-content.js]'); process.exit(1); }

// sentence counts + text per slide, straight from the app data
global.window = {};
const dataSrc = fs.readFileSync(DATA, 'utf8');
new Function('window', dataSrc)(global.window);
const CMA = global.window.CMA;
const SENT = {};
const splitSent = t => String(t).replace(/\s+/g, ' ').split(/(?<=[.!?؟])\s+/).map(s => s.trim()).filter(Boolean);
CMA.units.forEach(u => u.subs.forEach(s => s.slides.forEach((sl, i) => {
  SENT[s.id + '-' + i] = (sl[3] && sl[3].length) ? sl[3] : splitSent(sl[2]);
})));

fs.mkdirSync(OUT, { recursive: true });
const probe = f => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).toString().trim());
const silences = f => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'silencedetect=noise=-32dB:d=0.16', '-f', 'null', '-'], { encoding: 'utf8' });
  return (r.stderr || '') + (r.stdout || '');
};

const files = fs.readdirSync(SRC).filter(f => /\.(mp3|wav|m4a|ogg|opus|aac|flac)$/i.test(f));
const index = {}; const report = [];
for (const f of files) {
  const id = f.replace(/\.[^.]+$/, '');
  const sentences = SENT[id];
  if (!sentences) { report.push([id, 'SKIP unknown slide id']); continue; }
  const src = path.join(SRC, f);
  const dur = probe(src);
  // speech segments: everything between detected silences
  const log = silences(src);
  const gaps = [];
  let gs = null;
  for (const line of log.split('\n')) {
    const a = line.match(/silence_start:\s*(-?[0-9.]+)/), b = line.match(/silence_end:\s*([0-9.]+)/);
    if (a) gs = Math.max(0, parseFloat(a[1]));
    if (b && gs !== null) { gaps.push([gs, parseFloat(b[1])]); gs = null; }
  }
  if (gs !== null) gaps.push([gs, dur]);
  const segs = [];
  let cur = 0;
  for (const [s0, e0] of gaps) { if (s0 - cur > 0.05) segs.push([cur, s0]); cur = Math.max(cur, e0); }
  if (dur - cur > 0.05) segs.push([cur, dur]);
  if (!segs.length) segs.push([0, dur]);

  const w = sentences.map(t => Math.max(6, t.replace(/[^\p{L}\p{N} ]/gu, '').length));
  const wsum = w.reduce((a, b) => a + b, 0);
  const speechTotal = segs.reduce((a, [x, y]) => a + (y - x), 0);
  const exp = w.map(x => (x / wsum) * speechTotal);

  let starts, mode;
  if (segs.length === sentences.length) {
    starts = segs.map(sg => sg[0]); mode = 'silence';
  } else if (segs.length > sentences.length) {
    const N = sentences.length, M = segs.length, cum = [0];
    segs.forEach(([x, y]) => cum.push(cum[cum.length - 1] + (y - x)));
    const cost = (k, i, j) => { const d = cum[j] - cum[i], e = exp[k]; return ((d - e) / e) ** 2; };
    const INF = 1e9;
    const dp = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(INF));
    const from = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(-1));
    dp[0][0] = 0;
    for (let k = 1; k <= N; k++) for (let j = k; j <= M - (N - k); j++)
      for (let i = k - 1; i < j; i++) {
        if (dp[k - 1][i] === INF) continue;
        const v = dp[k - 1][i] + cost(k - 1, i, j);
        if (v < dp[k][j]) { dp[k][j] = v; from[k][j] = i; }
      }
    const cut = [M];
    let j = M;
    for (let k = N; k >= 1; k--) { j = from[k][j]; cut.unshift(j); }
    starts = [];
    for (let k = 0; k < N; k++) starts.push(segs[cut[k]][0]);
    mode = 'aligned';
  } else {
    let acc = 0;
    starts = w.map(x => { const t = (acc / wsum) * dur; acc += x; return t; });
    mode = 'prop';
  }
  starts[0] = 0;
  const dest = path.join(OUT, f);
  if (path.resolve(src) !== path.resolve(dest)) fs.copyFileSync(src, dest);
  index[id] = { f, d: +dur.toFixed(3), n: sentences.length, starts: starts.map(t => +t.toFixed(3)), mode };
  report.push([id, dur.toFixed(1) + 's', sentences.length + ' sents', mode, segs.length + ' segs', 'starts ' + starts.map(t => t.toFixed(2)).join(',')]);
}
// merge into the existing index so a batch never drops the slides it did not touch
const idxPath = path.join(OUT, 'index.json');
let prev = {};
try { prev = JSON.parse(fs.readFileSync(idxPath, 'utf8')).slides || {}; } catch (e) {}
const merged = Object.assign({}, prev, index);
fs.writeFileSync(idxPath, JSON.stringify({ version: 1, slides: merged }, null, 1));
report.forEach(r => console.log(r.join('  |  ')));
console.log('\n' + Object.keys(index).length + ' slides written to ' + OUT);
