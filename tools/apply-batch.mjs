// Apply one audio batch: put the spoken script into the slide data, then build
// the per-slide timing table. Usage:
//   node tools/apply-batch.mjs --src <audio folder> --script a.json,b.json
import fs from 'fs';
import vm from 'vm';
import { execFileSync } from 'child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1]]);
  return a;
}, []));
if (!args.src || !args.script) { console.error('usage: node tools/apply-batch.mjs --src <folder> --script <json>'); process.exit(1); }

const DATA = 'assets/js/data-content.js';
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(DATA, 'utf8'), ctx);
const C = ctx.window.CMA;

const scriptFiles = String(args.script).split(',');
const script = [].concat(...scriptFiles.map(f => JSON.parse(fs.readFileSync(f, 'utf8')).slides));
const have = new Set(fs.readdirSync(args.src).map(f => f.replace(/\.[^.]+$/, '')));
const map = {}; script.forEach(s => { map[s.id] = s; });

let updated = 0, missingAudio = [];
C.units.forEach(u => u.subs.forEach(sub => sub.slides.forEach((sl, i) => {
  const id = sub.id + '-' + i, e = map[id];
  if (!e) return;
  if (!have.has(id)) { missingAudio.push(id); return; }
  sl[2] = e.text; sl[3] = e.sentences.slice(); updated++;
})));
const head = fs.readFileSync(DATA, 'utf8').split('\n')[0];
fs.writeFileSync(DATA, head + '\nwindow.CMA=' + JSON.stringify(C) + ';\n');
console.log('slides updated:', updated, '| script slides without audio:', missingAudio.length, missingAudio.slice(0, 5).join(', '));

const out = execFileSync('node', ['tools/slide-audio.mjs', '--src', args.src, '--out', 'assets/audio/slides'], { encoding: 'utf8' });
const lines = out.trim().split('\n');
const modes = {}; lines.forEach(l => { const m = l.match(/\|  (\w+)  \|/); if (m) modes[m[1]] = (modes[m[1]] || 0) + 1; });
console.log('timing modes:', JSON.stringify(modes));

// pacing sanity: speech seconds per character, flag sentences far from the slide median
const idx = JSON.parse(fs.readFileSync('assets/audio/slides/index.json', 'utf8')).slides;
let flags = [];
for (const [id, v] of Object.entries(idx)) {
  const sents = map[id] && map[id].sentences; if (!sents) continue;
  const st = [...v.starts, v.d];
  const rates = sents.map((s, i) => (st[i + 1] - st[i]) / Math.max(1, s.length));
  const med = rates.slice().sort((a, b) => a - b)[Math.floor(rates.length / 2)];
  rates.forEach((r, i) => { if (med > 0 && (r / med > 1.6 || r / med < 0.55)) flags.push(id + '#' + i + ' ' + (r / med).toFixed(2)); });
}
console.log('pacing outliers:', flags.length, flags.slice(0, 6).join(' | '));
