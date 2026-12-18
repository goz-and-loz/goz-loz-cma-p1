// Build a printable handout PDF for one study unit from window.HANDOUTS.
// Usage: node tools/build-handout.mjs 1 [more ids...]
import fs from 'fs';
import vm from 'vm';
import { execFileSync } from 'child_process';

const ids = process.argv.slice(2).filter(a => /^\d+$/.test(a));
if (!ids.length) { console.error('usage: node tools/build-handout.mjs <unitId>...'); process.exit(1); }
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('assets/js/data-handouts.js', 'utf8'), ctx);
const H = ctx.window.HANDOUTS.handouts;
const font = 'file://' + process.cwd() + '/assets/fonts/cairo-arabic.woff2';

const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const L = ['A', 'B', 'C', 'D', 'E'];

function html(h) {
  const terms = h.terms.map(t => `<tr><td class="term"><span dir="ltr">${esc(t.t)}</span></td><td class="def" dir="ltr">${esc(t.def)}</td><td class="ar">${esc(t.ar)}</td></tr>`).join('');
  const summary = h.summary.map(s => `<div class="sblock"><div class="shead"><span class="sid" dir="ltr">${esc(s.sub)}</span> ${esc((h.quiz.find(q => q.sub === s.sub) || {}).ar || '')}</div><p>${esc(s.text)}</p></div>`).join('');
  const quiz = h.quiz.map(g => `<div class="qgroup"><h3><span class="sid" dir="ltr">${esc(g.sub)}</span> ${esc(g.ar)}</h3>` +
    g.qs.map((q, i) => `<div class="q"><div class="qt">${i + 1}. <span dir="ltr">${esc(q.q)}</span></div><ol class="opts">${q.o.map(o => `<li dir="ltr">${esc(o)}</li>`).join('')}</ol></div>`).join('') + '</div>').join('');
  const key = h.quiz.map(g => `<div class="keyrow"><b dir="ltr">${esc(g.sub)}</b>: ` +
    g.qs.map((q, i) => `${i + 1}-${L[q.a] || q.a}`).join(' · ') + '</div>').join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>
@font-face{font-family:Cairo;src:url('${font}') format('woff2');font-weight:400 800}
*{box-sizing:border-box}
body{font-family:Cairo,sans-serif;margin:0;color:#17241f;line-height:1.7;font-size:11.5pt}
.sheet{padding:16mm 14mm}
header{border-bottom:3px solid #0f3d2e;padding-bottom:8px;margin-bottom:14px}
.brand{font-size:9pt;color:#6b7a72;letter-spacing:.5px}
h1{font-size:20pt;margin:2px 0 4px;color:#0f3d2e}
.sub{font-size:10pt;color:#6b7a72;direction:ltr;text-align:right}
h2{font-size:13pt;color:#0f3d2e;border-inline-start:5px solid #c9a227;padding-inline-start:8px;margin:18px 0 8px}
table{width:100%;border-collapse:collapse;font-size:9.5pt}
th,td{border:1px solid #e4dcc8;padding:5px 7px;vertical-align:top}
th{background:#f4f1e6;font-size:9.5pt}
td.term{font-weight:700;white-space:nowrap;color:#0f3d2e}
td.def{font-size:9pt;line-height:1.45}
td.ar{font-size:9.5pt;background:#fcfaf3;line-height:1.55}
.sblock{margin-bottom:8px;break-inside:avoid}
.shead{font-weight:700;color:#155c43;margin-bottom:2px}
.sid{background:#eef4ef;border:1px solid #d5e3da;border-radius:6px;padding:0 6px;font-size:9pt;color:#155c43}
p{margin:0 0 6px}
.qgroup{break-inside:avoid;margin-bottom:10px}
.qgroup h3{font-size:11pt;color:#155c43;margin:10px 0 6px}
.q{margin-bottom:7px;break-inside:avoid}
.qt{font-weight:600;font-size:10pt}
.opts{margin:3px 0 0;padding-inline-start:20px;direction:ltr;text-align:left;font-size:9.5pt}
.key{border-top:2px dashed #c9a227;margin-top:14px;padding-top:8px;font-size:10pt}
.keyrow{margin-bottom:3px}
.foot{margin-top:14px;font-size:8.5pt;color:#6b7a72;border-top:1px solid #e4dcc8;padding-top:6px}
@page{size:A4;margin:0}
</style></head><body><div class="sheet">
<header><div class="brand">جوز ولوز · CMA Part 1 · Gleim 2023</div><h1>ملزمة الوحدة ${h.unit} — ${esc(h.title)}</h1><div class="sub">${esc(h.en)} · ${esc(h.weight)}</div></header>
<h2>١) المصطلحات والتعريفات</h2>
<table><thead><tr><th style="width:19%">Term</th><th style="width:39%">Definition</th><th style="width:42%">بالعربي</th></tr></thead><tbody>${terms}</tbody></table>
<h2>٢) الخلاصة بالعربي</h2>${summary}
<h2>٣) أسئلة مراجعة</h2>${quiz}
<div class="key"><b>مفتاح الإجابة:</b>${key}</div>
<div class="foot">الملزمة ملخص من إعداد التطبيق لشرح الوحدة. المصطلحات والتعريفات بالعربي والإنجليزي من صياغة التطبيق، والاقتباسات القصيرة من الكتاب مذكورة على شرائح الشرح.</div>
</div></body></html>`;
}

for (const id of ids) {
  const h = H[id];
  if (!h) { console.error('no handout data for unit ' + id); continue; }
  const tmp = `/tmp/handout-u${id}.html`;
  fs.writeFileSync(tmp, html(h));
  const out = `assets/handouts/u${String(id).padStart(2, '0')}.pdf`;
  fs.mkdirSync('assets/handouts', { recursive: true });
  execFileSync('google-chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${out}`, 'file://' + tmp], { stdio: 'ignore' });
  console.log('wrote', out, Math.round(fs.statSync(out).size / 1024) + ' KB');
}
