(function(){
'use strict';
var KEY='cma1_state_v1', PASS=90;
var S=load(), UNITS=window.CMA.units, ORDER=[];
UNITS.forEach(function(u,ui){u.subs.forEach(function(s){ORDER.push({ui:ui,id:s.id,u:u,s:s});});});

function load(){
  try{var r=localStorage.getItem(KEY);if(r){var o=JSON.parse(r)||{};o.passed=o.passed||{};o.attempts=o.attempts||{};o.settings=o.settings||{};return o;}}catch(e){}
  return {passed:{},attempts:{},last:null,settings:{voiceLang:'ar',rate:1,lang:'both',review:false},bank:null};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function bank(){return S.bank||window.QBANK||{questions:[]};}
function qsFor(id){return (bank().questions||[]).filter(function(q){return String(q.s)===String(id);});}
function idxOf(id){for(var i=0;i<ORDER.length;i++){if(ORDER[i].id===id)return i;}return -1;}
function isPassed(id){var p=S.passed[id];return !!(p&&p.score>=PASS);}
function isUnlocked(id){if(S.settings.review)return true;var i=idxOf(id);if(i<=0)return true;return isPassed(ORDER[i-1].id);}
function findSub(id){var i=idxOf(id);return i<0?null:ORDER[i];}
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function $(id){return document.getElementById(id);}
function el(tag,cls,html){var d=document.createElement(tag);if(cls)d.className=cls;if(html!=null)d.innerHTML=html;return d;}

/* ---------- navigation ---------- */
var CUR={view:'home',unit:0,sub:null};
function show(v){
  CUR.view=v;
  ['home','unit','handout','lesson','quiz','progress','settings'].forEach(function(n){
    $('view-'+n).classList.toggle('active',n===v);
  });
  document.querySelectorAll('.tabs button').forEach(function(b){
    b.setAttribute('aria-selected',b.dataset.view===v?'true':'false');
  });
  if(v==='home')renderHome();
  if(v==='progress')renderProgress();
  if(v==='settings')renderSettings();
  window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('.tabs button').forEach(function(b){b.onclick=function(){stopSpeak();show(b.dataset.view);};});
document.querySelectorAll('[data-back]').forEach(function(b){b.onclick=function(){stopSpeak();show(b.dataset.back);};});
$('btnContinue').onclick=function(){var nxt=nextTarget();if(nxt)openLesson(nxt);};

function nextTarget(){
  for(var i=0;i<ORDER.length;i++){if(!isPassed(ORDER[i].id))return ORDER[i].id;}
  return ORDER.length?ORDER[ORDER.length-1].id:null;
}
function stats(){
  var total=ORDER.length,pass=0,sum=0;
  ORDER.forEach(function(o){var p=S.passed[o.id];if(p){pass++;sum+=p.score;}});
  return {total:total,pass:pass,pct:total?Math.round(pass*100/total):0,avg:pass?Math.round(sum/pass):0};
}

/* ---------- home ---------- */
function renderHome(){
  var st=stats();
  $('hPct').textContent=st.pct+'%';
  $('homeBar').style.width=st.pct+'%';
  $('homeSubs').textContent=st.pass+' من '+st.total+' جزء';
  $('subCount').textContent=st.total;
  var box=$('unitsList');box.innerHTML='';
  UNITS.forEach(function(u,ui){
    var tot=u.subs.length,done=0;u.subs.forEach(function(s){if(isPassed(s.id))done++;});
    var firstUnlocked=u.subs.some(function(s){return isUnlocked(s.id);});
    var d=el('div','unit'+(firstUnlocked?'':' locked'));
    d.innerHTML='<div class="num">'+u.id+'</div><div class="t"><b>'+esc(u.ar)+'</b>'+
      '<div class="ar" dir="ltr" style="text-align:right">'+esc(u.en)+'</div>'+
      '<div class="meta"><span class="badge">'+done+'/'+tot+' جزء</span><span class="badge gold">وزن '+esc(u.weight)+'</span>'+
      (done===tot?'<span class="badge ok">خلصت</span>':'')+'</div>'+
      '<div class="bar"><i style="width:'+(tot?Math.round(done*100/tot):0)+'%"></i></div></div>';
    d.onclick=function(){openUnit(ui);};
    box.appendChild(d);
  });
}

/* ---------- unit ---------- */
function openUnit(ui){
  CUR.unit=ui;var u=UNITS[ui];
  $('unitHead').innerHTML='<div class="card"><div class="row between"><h2 style="font-size:17px;margin:0">Study Unit '+u.id+'</h2><span class="badge gold">وزن '+esc(u.weight)+'</span></div>'+
    '<p style="margin:6px 0 2px;font-weight:600">'+esc(u.ar)+'</p>'+
    '<p class="small" dir="ltr" style="text-align:right;margin:0">'+esc(u.en)+'</p>'+
    (u.intro?'<p class="small" style="margin-top:8px">'+esc(u.intro)+'</p>':'')+
    ((window.HANDOUTS&&window.HANDOUTS.handouts&&window.HANDOUTS.handouts[String(u.id)])?'<button class="btn ghost wide" style="margin-top:10px" id="btnHandout">📄 ملزمة الوحدة — طباعة أو PDF</button>':'')+'</div>';
  var bh=$('btnHandout');if(bh)bh.onclick=function(){openHandout(u.id);};
  var box=$('subList');box.innerHTML='';
  u.subs.forEach(function(s){
    var un=isUnlocked(s.id),p=S.passed[s.id],qs=qsFor(s.id).length;
    var d=el('div','sub'+(p?' done':'')+(un?'':' locked'));
    d.innerHTML='<div class="ico">'+(p?'✓':(un?'▶':'🔒'))+'</div><div class="t"><b>'+esc(s.id)+' · '+esc(s.ar)+'</b>'+
      '<span dir="ltr">'+esc(s.en)+'</span><br><span>'+s.slides.length+' سلايد · '+qs+' سؤال'+(p?' · أعلى درجة '+p.score+'%':'')+'</span></div>';
    d.onclick=function(){if(!un){alert('الجزء ده مقفول. لازم تجيب 90% في الجزء اللي قبله ('+ORDER[idxOf(s.id)-1].id+').');return;}openLesson(s.id);};
    box.appendChild(d);
  });
  show('unit');
}

/* ---------- handout ---------- */
function openHandout(uid){
  var H=window.HANDOUTS&&window.HANDOUTS.handouts&&window.HANDOUTS.handouts[String(uid)];
  if(!H)return;
  var L2='ABCDE',o='';
  o+='<div class="card hd">'+
     '<div class="row between"><span class="badge">Study Unit '+H.unit+'</span><span class="badge gold">وزن '+esc(H.weight)+'</span></div>'+
     '<h2 style="font-size:18px;margin:8px 0 2px">ملزمة الوحدة '+H.unit+' — '+esc(H.title)+'</h2>'+
     '<p class="small" dir="ltr" style="text-align:right;margin:0">'+esc(H.en)+'</p>'+
     '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">'+
       '<a class="btn sm" href="assets/handouts/u'+('0'+H.unit).slice(-2)+'.pdf" target="_blank" rel="noopener">⬇ نزّل PDF</a>'+
       '<button class="btn ghost sm" id="btnPrint">🖨 اطبع</button></div></div>';
  o+='<div class="card hd"><h3 style="margin:0 0 8px;font-size:16px">١) المصطلحات والتعريفات</h3>'+
     '<table class="hdt"><thead><tr><th style="width:22%">Term</th><th style="width:40%">Definition</th><th>بالعربي</th></tr></thead><tbody>'+
     H.terms.map(function(t){return '<tr><td class="term"><span dir="ltr">'+esc(t.t)+'</span></td><td class="def" dir="ltr">'+esc(t.def)+'</td><td>'+esc(t.ar)+'</td></tr>';}).join('')+
     '</tbody></table></div>';
  o+='<div class="card hd"><h3 style="margin:0 0 8px;font-size:16px">٢) الخلاصة بالعربي</h3>'+
     H.summary.map(function(sm){var g=H.quiz.filter(function(q){return q.sub===sm.sub;})[0]||{ar:''};
       return '<div class="smblock"><b>'+esc(sm.sub)+' · '+esc(g.ar)+'</b><p style="margin:4px 0 10px">'+esc(sm.text)+'</p></div>';}).join('')+'</div>';
  o+='<div class="card hd"><h3 style="margin:0 0 8px;font-size:16px">٣) أسئلة مراجعة</h3>'+
     H.quiz.map(function(g){return '<div class="qgroup"><p class="tiny" style="margin:6px 0 4px"><b>'+esc(g.sub)+' · '+esc(g.ar)+'</b></p>'+
       g.qs.map(function(q,i){return '<div class="hq"><div class="qt">'+(i+1)+'. <span dir="ltr">'+esc(q.q)+'</span></div>'+
         '<ol class="hqo" dir="ltr">'+q.o.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol>'+
         '<div class="ans hide">الإجابة: <b dir="ltr">'+(L2[q.a]||q.a)+'</b>'+(q.w?' — '+esc(q.w):'')+'</div></div>';}).join('')+'</div>';}).join('')+
     '<button class="btn ghost wide" id="btnAns">أظهر الإجابات</button></div>';
  $('handoutBody').innerHTML=o;
  var bp=$('btnPrint');if(bp)bp.onclick=function(){window.print();};
  var ba=$('btnAns');if(ba)ba.onclick=function(){var hid=ba.textContent.indexOf('أظهر')>-1;document.querySelectorAll('#handoutBody .ans').forEach(function(d){d.classList.toggle('hide',!hid);});ba.textContent=hid?'اخفِ الإجابات':'أظهر الإجابات';};
  show('handout');
  window.scrollTo({top:0,behavior:'smooth'});
}

/* ---------- lesson + teacher ---------- */
var L={id:null,i:0};
var TC={lines:[],i:0,playing:false,timer:null,wd:null,seq:0};
var speech=window.speechSynthesis||null;
function voices(){try{return speech?speech.getVoices():[];}catch(e){return [];}}
function pickVoice(lang){
  var v=voices().filter(function(x){return (x.lang||'').toLowerCase().indexOf(lang)===0;});
  return v[0]||null;
}
function splitSent(t){
  t=String(t||'').trim();if(!t)return [];
  var parts=t.match(/[^.!?؟]+[.!?؟]+|[^.!?؟]+$/g)||[t];
  return parts.map(function(x){return x.trim();}).filter(Boolean);
}
var LATIN=/([A-Za-z][A-Za-z0-9&'\u2019\-\.\/]*(?:[ \t]+[A-Za-z][A-Za-z0-9&'\u2019\-\.\/]*)*)/g;
function termify(text){
  return esc(text).replace(LATIN,function(m){return '<bdi class="term" dir="ltr">'+m+'</bdi>'+'\u200F';});
}
function slideTerms(sl,s){
  var out=[],seen={};
  function add(w){
    w=String(w||'').replace(/[\.\/]+$/,'').trim();
    var k=w.toLowerCase();
    if(k.length<2||seen[k])return;
    seen[k]=1;out.push(w);
  }
  var src=(sl[3]&&sl[3].length?sl[3]:[sl[2]]).filter(function(t){
    var ar=(String(t).match(/[\u0600-\u06FF]/g)||[]).length, la=(String(t).match(/[A-Za-z]/g)||[]).length;
    return ar>la;
  }).join(' ');
  (src.match(LATIN)||[]).filter(function(w){return w.length<=42;}).forEach(add);
  if(s.terms)s.terms.forEach(function(t){add(t[0]);});
  return out.slice(0,7);
}
var AVATAR='<svg viewBox="0 0 64 64" aria-hidden="true">'+
 '<path d="M13 62c0-11 8.6-18 19-18s19 7 19 18z" fill="#0f3d2e"/>'+
 '<path d="M27 45l5 7 5-7" fill="#fffdf7"/>'+
 '<path d="M31 50h2v6h-2z" fill="#c9a227"/>'+
 '<circle cx="32" cy="24" r="13" fill="#f3c9a2"/>'+
 '<path d="M19 23c0-9 6.5-12.5 13-12.5S45 14 45 23c-4.2-3.6-8.5-4.6-13-4.6S23.2 19.4 19 23z" fill="#2f2a26"/>'+
 '<circle class="eye" cx="27" cy="24" r="1.7" fill="#2f2a26"/>'+
 '<circle class="eye" cx="37" cy="24" r="1.7" fill="#2f2a26"/>'+
 '<rect class="mouth" x="28" y="30" width="8" height="3.4" rx="1.7" fill="#8c3b2e"/>'+
 '</svg><span class="waves"><i></i><i></i><i></i></span>';

function openLesson(id){
  stopSpeak();L.id=id;L.i=0;
  var s=findSub(id).s;
  $('lessonBadge').textContent=s.id;
  $('lessonHead').innerHTML='<div class="card"><b style="font-size:16px">'+esc(s.ar)+'</b>'+
    '<div class="small" dir="ltr" style="text-align:right">'+esc(s.en)+'</div></div>';
  renderSlide();show('lesson');
}
function renderSlide(){
  var s=findSub(L.id).s,sl=s.slides[L.i];
  var pid=s.id+'-'+L.i,packLine=PACK.lines[pid]||null,packSent=PACK.sentences[pid]||null;
  TC.lines=(packSent&&packSent.length?packSent:(sl[3]&&sl[3].length?sl[3]:splitSent(sl[2]))).map(function(t){return {l:'ar',t:t};});
  TC.i=0;
  var terms=slideTerms(sl,s);
  var h='<div class="slide">'+
    '<div class="row between" style="margin-bottom:8px"><span class="tiny">سلايد '+(L.i+1)+' من '+s.slides.length+'</span><span class="badge">'+esc(s.id)+'</span></div>'+
    '<div class="teacher"><div class="avatar" id="av">'+AVATAR+'</div>'+
    '<div class="tinfo"><b>الأستاذ بيشرح</b><span class="ttag">مصري + المصطلح الإنجليزي</span><span id="tstat">'+TC.lines.length+' سطر · اضغط «شغّل الأستاذ»</span></div></div>'+
    '<h3>'+esc(sl[0])+'</h3>'+
    (terms.length?'<div class="terms">'+terms.map(function(t){return '<span class="term-chip">'+esc(t)+'</span>';}).join('')+'</div>':'')+
    (packLine?'<div class="srcq"><span class="srclabel">النص من الكتاب · Gleim</span><span dir="ltr" class="srctext">'+esc(packLine)+'</span></div>':(sl[4]?'<div class="srcq'+(sl[5]==='app'?' own':'')+'"><span class="srclabel">'+(sl[5]==='app'?'ملخص التطبيق بالإنجليزي — مش مقتبس من الكتاب':'النص من الكتاب · Gleim')+'</span><span dir="ltr" class="srctext">'+esc(sl[4])+'</span></div>':''))+
    '<div id="lines"></div>'+
    (!sl[4]&&S.settings.showEn&&sl[1]?'<div class="en" dir="ltr">'+esc(sl[1])+'</div>':'')+
    '</div>';
  $('slideBox').innerHTML=h;
  var box=$('lines');
  TC.lines.forEach(function(ln,k){
    var ar=(ln.t.match(/[\u0600-\u06FF]/g)||[]).length, la=(ln.t.match(/[A-Za-z]/g)||[]).length;
    var isEn=la>ar;
    var d=el('div','tline '+(isEn?'en':'ar'));
    d.setAttribute('dir',isEn?'ltr':'rtl');
    d.innerHTML=isEn?esc(ln.t):termify(ln.t);
    d.dataset.k=k;
    d.onclick=function(){jumpTo(k);};
    box.appendChild(d);
  });
  var d=$('dots');d.innerHTML='';
  s.slides.forEach(function(_,k){d.appendChild(el('i',k===L.i?'on':''));});
  $('btnPrev').disabled=L.i===0;
  $('btnNext').disabled=L.i>=s.slides.length-1;
  $('btnNext').textContent=L.i>=s.slides.length-1?'آخر سلايد':'التالي ←';
  $('btnPlay').textContent=TC.playing?'⏸ وقف':'▶ شغّل الأستاذ';
  var p=S.passed[s.id],qs=qsFor(s.id).length;
  var foot='<div class="card" style="margin-top:12px">'+
    '<div class="row between"><b style="font-size:15px">'+(p?'عدّيت الجزء ده ('+p.score+'%)':'اختبار الجزء')+'</b>'+
    (qs?'<span class="badge">'+qs+' سؤال</span>':'<span class="badge bad">مفيش أسئلة</span>')+'</div>';
  if(s.links&&s.links.length){
    foot+='<p class="small" style="margin:8px 0 4px">الجزء ده متربط بمواضيع اتشرحت في وحدات تانية:</p><div class="chips">'+
      s.links.map(function(l){var t=findSub(l);return t?'<a class="chip" href="#" data-goto="'+esc(l)+'">'+esc(l)+' · '+esc(t.s.ar)+'</a>':'';}).join('')+'</div>';
  }
  var akeys=slideAudioFilesFor(s.id);
  if(!akeys.length)akeys=audioKeysFor(s.id).map(audioUrl).filter(Boolean);
  if(akeys.length){foot+='<button class="btn ghost wide" style="margin-top:10px" id="btnAudio">⬇ نزّل صوت الجزء للأوفلاين ('+akeys.length+' ملف)</button>';}
  if(qs){foot+='<button class="btn wide" style="margin-top:10px" id="btnQuiz">'+(p?'عيد الأسئلة':'ابدأ الأسئلة ('+qs+')')+'</button>';}
  else{foot+='<p class="note" style="margin-top:10px">البنك الحالي مفيهوش أسئلة للجزء ده، فالجزء اللي بعده مفتوح.</p>';}
  foot+='</div>';
  $('lessonFoot').innerHTML=foot;
  var bq=$('btnQuiz');if(bq)bq.onclick=function(){openQuiz(s.id);};
  var ba=$('btnAudio');
  if(ba)ba.onclick=function(){
    var keys=akeys,done=0,miss=0;
    ba.disabled=true;ba.textContent='بنزّل… 0 من '+keys.length;
    keys.forEach(function(u){
      if(!u){done++;return;}
      var to=new Promise(function(_,rej){setTimeout(function(){rej(new Error('timeout'));},12000);});
      Promise.race([fetch(u),to]).then(function(){
        // a successful fetch is not proof it is stored: ask the cache,
        // and give the service worker a moment to finish writing it
        if(typeof caches==='undefined')return done++;
        return cacheStored(u,6).then(function(ok){if(ok)done++;else miss++;});
      }).catch(function(){miss++;}).then(function(){
        ba.textContent='بنزّل… '+(done+miss)+' من '+keys.length;
        if(done+miss>=keys.length){ba.disabled=false;ba.textContent=miss?('خلص، '+miss+' ملف مشي مش نزل'):'✓ الصوت محفوظ للأوفلاين';}
      });
    });
  };
  document.querySelectorAll('[data-goto]').forEach(function(a){a.onclick=function(e){e.preventDefault();stopSpeak();openLesson(a.dataset.goto);};});
}
function cacheStored(u,tries){
  return caches.match(u).then(function(hit){
    if(hit)return true;
    if(tries<=1)return false;
    return new Promise(function(r){setTimeout(r,250);}).then(function(){return cacheStored(u,tries-1);});
  });
}

/* ---------- private book pack (his device only) ---------- */
var PACK={lines:{},sentences:{},timings:{},urls:{},ready:false};
var PDB=null;
function packDb(){
  return new Promise(function(res,rej){
    if(PDB)return res(PDB);
    if(typeof indexedDB==='undefined')return rej(new Error('no idb'));
    var r=indexedDB.open('cma1_book',1);
    r.onupgradeneeded=function(){var db=r.result;
      if(!db.objectStoreNames.contains('lines'))db.createObjectStore('lines');
      if(!db.objectStoreNames.contains('audio'))db.createObjectStore('audio');};
    r.onsuccess=function(){PDB=r.result;res(PDB);};
    r.onerror=function(){rej(r.error);};
  });
}
function packPut(store,key,val){return packDb().then(function(db){return new Promise(function(res,rej){
  var t=db.transaction(store,'readwrite');t.objectStore(store).put(val,key);
  t.oncomplete=function(){res(true);};t.onerror=function(){rej(t.error);};});});}
function packAll(store){return packDb().then(function(db){return new Promise(function(res,rej){
  var t=db.transaction(store,'readonly'),o=t.objectStore(store),out={};
  o.openCursor().onsuccess=function(e){var c=e.target.result;if(c){out[c.key]=c.value;c.continue();}else res(out);};
  t.onerror=function(){rej(t.error);};});});}
function packLoad(){
  return Promise.all([packAll('lines'),packAll('audio')]).then(function(r){
    var meta=r[0].__meta||null;
    PACK.lines={};
    Object.keys(r[0]).forEach(function(k){if(k!=='__meta')PACK.lines[k]=r[0][k];});
    PACK.sentences=(meta&&meta.sentences)||{};
    PACK.timings=(meta&&meta.timings)||{};
    Object.keys(PACK.urls).forEach(function(k){try{URL.revokeObjectURL(PACK.urls[k]);}catch(e){}});
    PACK.urls={};
    Object.keys(r[1]).forEach(function(k){var b=r[1][k];if(b&&b.size!=null)PACK.urls[k]=URL.createObjectURL(b);});
    PACK.ready=Object.keys(PACK.lines).length>0;
    return PACK.ready;
  }).catch(function(){return false;});
}
function packInfoText(){
  var el2=$('packInfo');if(!el2)return;
  var n=Object.keys(PACK.lines).length,a=Object.keys(PACK.urls).length;
  el2.textContent=PACK.ready?('ملف الكتاب محمّل: '+n+' سطر و'+a+' تسجيل، على الجهاز ده بس.'):'ملف الكتاب مش محمّل. البرنامج شغال بشرحنا إحنا.';
}
function importPack(){
  var f=document.createElement('input');f.type='file';f.accept='.json,application/json';
  f.onchange=function(){
    var file=f.files&&f.files[0];if(!file)return;
    var r=new FileReader();
    r.onload=function(){
      var j=null;
      try{j=JSON.parse(r.result);}catch(e){alert('الملف مش JSON صحيح.');return;}
      if(!j||!j.lines){alert('الملف لازم يكون quotes.json اللي معاه السطور.');return;}
      packPut('lines','__meta',{sentences:j.sentences||{},timings:j.timings||{},source:j.source||''}).then(function(){
        return Promise.all(Object.keys(j.lines).map(function(k){return packPut('lines',k,j.lines[k]);}));
      }).then(function(){
        var f2=document.createElement('input');f2.type='file';f2.accept='audio/mpeg,.mp3';f2.multiple=true;
        f2.onchange=function(){
          var files=[].slice.call(f2.files||[]);
          Promise.all(files.map(function(file2){return packPut('audio',file2.name.replace(/\.mp3$/i,''),file2);}))
            .then(function(){return packLoad();}).then(function(){
              packInfoText();renderHome();if(CUR.view==='lesson')renderSlide();
              alert('اتحمّل ملف الكتاب: '+Object.keys(PACK.lines).length+' سطر'+(files.length?(', و'+files.length+' تسجيل'):'')+'.');
            });
        };
        f2.click();
      }).catch(function(){alert('حصلت مشكلة في التخزين على الجهاز.');});
    };
    r.readAsText(file);
  };
  f.click();
}
function clearPack(){
  if(!confirm('هتمسح ملف الكتاب من الجهاز ده؟ الشرح والصوت بتاعنا هيفضلوا زي ما هما.'))return;
  packDb().then(function(db){return new Promise(function(res,rej){
    var t=db.transaction(['lines','audio'],'readwrite');t.objectStore('lines').clear();t.objectStore('audio').clear();
    t.oncomplete=function(){res(true);};t.onerror=function(){rej(t.error);};});})
    .then(function(){return packLoad();}).then(function(){packInfoText();renderHome();if(CUR.view==='lesson')renderSlide();});
}

function audioKeysFor(id){
  var s=findSub(id).s,keys=[];
  s.slides.forEach(function(sl,i){(sl[3]&&sl[3].length?sl[3]:splitSent(sl[2])).forEach(function(_,j){keys.push(id+'-'+i+'-'+j);});});
  return keys;
}
function highlight(k){
  var box=$('lines');if(!box)return;
  var nodes=box.querySelectorAll('.tline'),cur=null,i;
  for(i=0;i<nodes.length;i++){
    var on=+nodes[i].dataset.k===k;
    nodes[i].classList.toggle('on',on);
    if(on)cur=nodes[i];
  }
  if(cur&&cur.scrollIntoView){try{cur.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){cur.scrollIntoView();}}
  var av=$('av'),st=$('tstat');
  if(av)av.classList.toggle('talking',TC.playing);
  if(st)st.textContent=(k+1)+' من '+TC.lines.length+(TC.playing?' · بيتكلم دلوقتي':'');
}
function stopSpeak(){
  TC.playing=false;TC.seq++;
  clearTimeout(TC.timer);clearTimeout(TC.wd);
  try{if(TC.au)TC.au.pause();}catch(e){}
  try{if(speech)speech.cancel();}catch(e){}
  var av=$('av');if(av)av.classList.remove('talking');
  if($('btnPlay'))$('btnPlay').textContent='▶ شغّل الأستاذ';
}
function togglePlay(){
  if(TC.playing){stopSpeak();highlight(TC.i);}
  else{TC.playing=true;$('btnPlay').textContent='⏸ وقف';speakLine(TC.i);}
}
var AUDIO={ok:false,files:{}};
function loadAudioIndex(){
  return fetch('assets/audio/index.json').then(function(r){return r.json();}).then(function(j){AUDIO.files=j.files||{};AUDIO.ok=true;}).catch(function(){});
}
function audioUrl(key){var e=AUDIO.files[key];return e?('assets/audio/'+e.f):null;}
var SLIDEAUDIO={files:{}};
function loadSlideAudioIndex(){
  return fetch('assets/audio/slides/index.json').then(function(r){return r.json();}).then(function(j){SLIDEAUDIO.files=j.slides||{};}).catch(function(){});
}
function slideAudioEntry(id,i){return SLIDEAUDIO.files[id+'-'+i]||null;}
function slideAudioFilesFor(id){
  var s=findSub(id).s,out=[];
  s.slides.forEach(function(_,i){var e=slideAudioEntry(id,i);if(e)out.push('assets/audio/slides/'+e.f);});
  return out;
}
function showSoundHint(){
  var h=document.getElementById('soundHint');if(!h)return;
  h.classList.remove('hide');
  var once=function(){h.classList.add('hide');document.removeEventListener('click',once);document.removeEventListener('touchstart',once);if(!TC.playing)togglePlay();};
  document.addEventListener('click',once,{once:false});
  document.addEventListener('touchstart',once,{once:false});
}
function hideSoundHint(){var h=document.getElementById('soundHint');if(h)h.classList.add('hide');}
function playFile(url,onEnd,onFail){
  var au=TC.au||(TC.au=new Audio());
  try{au.pause();}catch(e){}
  au.onended=onEnd;au.onerror=function(){onFail&&onFail();};
  au.src=url;au.playbackRate=+(S.settings.rate||1);
  if('preservesPitch' in au)au.preservesPitch=true;
  var p=null;
  try{p=au.play();}catch(e){onFail&&onFail();return;}
  if(p&&p.catch)p.catch(function(){TC.playing=false;if($('btnPlay'))$('btnPlay').textContent='▶ شغّل الأستاذ';showSoundHint();});
}
function deviceSpeak(text,go){
  if(!speech||typeof SpeechSynthesisUtterance==='undefined'){TC.wd=setTimeout(go,Math.max(2600,text.length*60));return;}
  var started=false;
  try{
    var u=new SpeechSynthesisUtterance(text);
    u.lang='ar-EG';u.rate=+(S.settings.rate||1);
    var v=pickVoice('ar');if(v)u.voice=v;
    u.onstart=function(){started=true;clearTimeout(TC.wd);TC.wd=setTimeout(go,1200+text.length*150);};
    u.onend=go;u.onerror=go;
    speech.speak(u);
    TC.wd=setTimeout(function(){if(!started)go();},1600);
  }catch(e){go();}
}
function speakSlideFrom(i,tok,sa){
  TC.i=i;highlight(i);hideSoundHint();
  var key=L.id+'-'+L.i, au=TC.au||(TC.au=new Audio()), starts=sa.starts||[0];
  function seekTo(k){try{au.currentTime=Math.max(0,(starts[k]||0)+0.02);}catch(e){}}
  if(TC.slideKey!==key){
    TC.slideKey=key;
    au.onended=function(){if(TC.slideKey===key&&TC.playing)nextSlideAuto();};
    au.onerror=function(){
      if(TC.slideKey!==key)return;
      SLIDEAUDIO.files[key]=null;TC.slideKey=null;
      if(TC.playing)speakLine(TC.i);
    };
    au.ontimeupdate=function(){
      if(TC.slideKey!==key||!TC.playing)return;
      var t=au.currentTime,k=0,j;
      for(j=0;j<starts.length;j++){if(t>=starts[j]-0.05)k=j;}
      if(k!==TC.i){TC.i=k;highlight(k);}
    };
    au.onloadedmetadata=function(){seekTo(i);};
    au.src=sa.pack?PACK.urls[key]:('assets/audio/slides/'+sa.f);
    if('preservesPitch' in au)au.preservesPitch=true;
  }else{seekTo(i);}
  au.playbackRate=+(S.settings.rate||1);
  var p=null;
  try{p=au.play();}catch(e){au.onerror();return;}
  if(p&&p.catch)p.catch(function(){TC.playing=false;if($('btnPlay'))$('btnPlay').textContent='▶ شغّل الأستاذ';showSoundHint();});
}
function speakLine(i){
  clearTimeout(TC.timer);clearTimeout(TC.wd);
  var tok=++TC.seq;
  if(!TC.playing)return;
  if(i>=TC.lines.length){nextSlideAuto();return;}
  var pk=L.id+'-'+L.i;
  if(PACK.urls[pk]&&PACK.timings[pk]&&PACK.timings[pk].starts){speakSlideFrom(i,tok,{pack:true,starts:PACK.timings[pk].starts,d:PACK.timings[pk].d,n:PACK.timings[pk].n||TC.lines.length});return;}
  var sa=slideAudioEntry(L.id,L.i);
  if(sa){speakSlideFrom(i,tok,sa);return;}
  TC.i=i;highlight(i);
  hideSoundHint();
  var ln=TC.lines[i],url=audioUrl(L.id+'-'+L.i+'-'+i);
  var done=false;
  function go(){
    if(done||tok!==TC.seq||!TC.playing)return;
    done=true;
    TC.timer=setTimeout(function(){if(tok===TC.seq)speakLine(i+1);},160);
  }
  if(url){playFile(url,go,function(){deviceSpeak(ln.t,go);});return;}
  deviceSpeak(ln.t,go);
}
function nextSlideAuto(){
  var n=findSub(L.id).s.slides.length;
  if(L.i<n-1){L.i++;renderSlide();TC.playing=true;$('btnPlay').textContent='⏸ وقف';speakLine(0);}
  else{stopSpeak();highlight(TC.i);}
}
function jumpTo(k){
  var was=TC.playing;
  TC.seq++;clearTimeout(TC.timer);clearTimeout(TC.wd);
  try{if(speech)speech.cancel();}catch(e){}
  TC.i=k;
  if(was){TC.playing=true;speakLine(k);}else{
    var sa=slideAudioEntry(L.id,L.i);
    if(sa&&TC.au&&TC.slideKey===L.id+'-'+L.i){try{TC.au.currentTime=Math.max(0,(sa.starts[k]||0)+0.02);}catch(e){}}
    highlight(k);
  }
}
$('btnPrev').onclick=function(){
  var p=TC.playing;stopSpeak();
  if(L.i>0){L.i--;renderSlide();if(p){TC.playing=true;$('btnPlay').textContent='⏸ وقف';speakLine(0);}}
};
$('btnNext').onclick=function(){
  var p=TC.playing;stopSpeak();
  var n=findSub(L.id).s.slides.length;
  if(L.i<n-1){L.i++;renderSlide();if(p){TC.playing=true;$('btnPlay').textContent='⏸ وقف';speakLine(0);}}
};
$('btnPlay').onclick=togglePlay;

/* ---------- quiz ---------- */
var QZ={id:null,qs:[],i:0,ans:[]};
function openQuiz(id){
  var qs=qsFor(id);
  QZ={id:id,qs:qs,i:0,ans:[]};
  $('quizBadge').textContent=id;
  renderQ();show('quiz');
}
function renderQ(){
  var s=findSub(QZ.id).s;
  if(QZ.i>=QZ.qs.length){renderScore();return;}
  var q=QZ.qs[QZ.i],o='';
  o+='<div class="row between" style="margin-bottom:8px"><span class="badge">سؤال '+(QZ.i+1)+' من '+QZ.qs.length+'</span><span class="tiny">'+esc(s.ar)+'</span></div>';
  o+='<div class="q"><div class="qt">'+esc(q.q)+'</div>';
  if(q.en)o+='<div class="en" dir="ltr" style="margin-bottom:10px">'+esc(q.en)+'</div>';
  q.o.forEach(function(op,ix){o+='<button class="opt" data-ix="'+ix+'">'+esc(op)+'</button>';});
  o+='<div id="qWhy"></div></div>';
  $('quizBox').innerHTML=o;
  document.querySelectorAll('#quizBox .opt').forEach(function(b){b.onclick=function(){answer(+b.dataset.ix);};});
}
function answer(ix){
  var q=QZ.qs[QZ.i],ok=ix===q.a;
  QZ.ans.push(ok?1:0);
  document.querySelectorAll('#quizBox .opt').forEach(function(b){
    var k=+b.dataset.ix;
    if(k===q.a)b.classList.add('right');
    if(k===ix&&!ok)b.classList.add('wrong');
    b.onclick=null;
  });
  var w='<div class="why"><b>'+(ok?'صح':'غلط')+'.</b> '+esc(q.w||'')+'</div>'+
    '<button class="btn wide" style="margin-top:10px" id="btnQNext">'+(QZ.i+1>=QZ.qs.length?'شوف النتيجة':'السؤال اللي بعده')+'</button>';
  $('qWhy').innerHTML=w;
  $('btnQNext').onclick=function(){QZ.i++;renderQ();};
}
function renderScore(){
  var correct=QZ.ans.reduce(function(a,b){return a+b;},0);
  var pct=Math.round(correct*100/QZ.qs.length);
  var ok=pct>=PASS;
  if(ok){S.passed[QZ.id]={score:Math.max(pct,(S.passed[QZ.id]||{}).score||0),at:Date.now()};}
  S.attempts[QZ.id]=(S.attempts[QZ.id]||0)+1;S.last=QZ.id;save();
  var o=findSub(QZ.id),nextId=null;
  for(var i=0;i<ORDER.length;i++){if(ORDER[i].id===QZ.id&&i+1<ORDER.length){nextId=ORDER[i+1].id;break;}}
  var h='<div class="card" style="text-align:center"><div class="score">'+pct+'%</div>'+
    '<p class="small">'+correct+' صح من '+QZ.qs.length+'</p>'+
    (ok?'<div class="note ok">عدّيت. الجزء اللي بعده اتفتح.</div>':'<div class="note bad">محتاج 90% عشان تفتح الجزء اللي بعده. راجع الشرح وجرب تاني.</div>')+
    '<div class="row" style="gap:8px;margin-top:6px">'+
    '<button class="btn ghost" id="btnRetry" style="flex:1">عيد الأسئلة</button>'+
    (ok&&nextId?'<button class="btn" id="btnGoNext" style="flex:1">الجزء اللي بعده</button>':'')+
    '</div></div>';
  $('quizBox').innerHTML=h;
  $('btnRetry').onclick=function(){openQuiz(QZ.id);};
  if($('btnGoNext'))$('btnGoNext').onclick=function(){openLesson(nextId);};
  renderHome();
}

/* ---------- progress ---------- */
function renderProgress(){
  var st=stats(),o='';
  o+='<div class="kv"><span>أجزاء خلصتها</span><b>'+st.pass+' من '+st.total+'</b></div>';
  o+='<div class="kv"><span>نسبة الإنجاز</span><b>'+st.pct+'%</b></div>';
  o+='<div class="kv"><span>متوسط الدرجات</span><b>'+st.avg+'%</b></div>';
  o+='<div class="kv"><span>بنك الأسئلة</span><b>'+((bank().questions||[]).length)+' سؤال</b></div>';
  $('progCard').innerHTML=o;
  var b=$('progUnits');b.innerHTML='';
  UNITS.forEach(function(u,ui){
    var tot=u.subs.length,done=0;u.subs.forEach(function(s){if(isPassed(s.id))done++;});
    var d=el('div','card');
    d.innerHTML='<div class="row between"><b style="font-size:14.5px">SU '+u.id+' · '+esc(u.ar)+'</b><span class="badge">'+done+'/'+tot+'</span></div>'+
      '<div class="bar"><i style="width:'+(tot?Math.round(done*100/tot):0)+'%"></i></div>'+
      '<div class="chips" style="margin-top:8px">'+u.subs.map(function(sb){var p=S.passed[sb.id];
        var st=p?'':'background:#f0efe9;border-color:#e0ddd0;color:#8b8a80';
        return '<span class="chip" style="'+st+'">'+esc(sb.id)+(p?' '+p.score+'%':'')+'</span>';}).join('')+'</div>';
    b.appendChild(d);
  });
}

/* ---------- settings ---------- */
function renderSettings(){
  var s=S.settings;
  if($('setShowEn'))$('setShowEn').checked=!!s.showEn;
  $('setRate').value=s.rate||1;$('rateVal').textContent=(s.rate||1).toFixed(1);
  $('setReview').checked=!!s.review;
  var b=bank();
  $('bankInfo').textContent='الشغال دلوقتي: '+(b.name||'البنك الأساسي')+' · '+(b.questions||[]).length+' سؤال · '+(b.source||'');
  var ar=voices().filter(function(v){return (v.lang||'').toLowerCase().indexOf('ar')===0;});
  $('voiceNote').textContent=ar.length?('صوت عربي متاح: '+ar[0].name):'مفيش صوت عربي متاح على الجهاز ده؛ لو القراءة العربية سكتت جرّب إنجليزي أو نزّل صوت عربي من إعدادات النظام.';
}
if($('setShowEn'))$('setShowEn').onchange=function(){S.settings.showEn=this.checked;save();if(CUR.view==='lesson'){stopSpeak();renderSlide();}};
$('setRate').oninput=function(){S.settings.rate=+this.value;$('rateVal').textContent=(+this.value).toFixed(1);save();};
$('setReview').onchange=function(){S.settings.review=this.checked;save();renderHome();};
$('btnReset').onclick=function(){if(confirm('هتمسح كل التقدم والدرجات. متأكد؟')){S={passed:{},attempts:{},last:null,settings:S.settings,bank:S.bank};save();renderHome();renderSettings();alert('اتمسح.');}};
$('bankFile').onchange=function(){
  var f=this.files&&this.files[0];if(!f)return;
  var r=new FileReader();
  r.onload=function(){
    try{
      var d=JSON.parse(r.result);
      var qs=Array.isArray(d)?d:(d.questions||[]);
      if(!qs.length||!qs[0].q||!qs[0].o)throw new Error('bad');
      qs.forEach(function(q,i){if(typeof q.a==='string')q.a='ABCD'.indexOf(q.a.toUpperCase());if(typeof q.a!=='number')q.a=0;q.s=String(q.s||'');});
      S.bank={name:f.name,source:'ملف مستورد',questions:qs};save();
      renderSettings();renderHome();alert('اتحمّل '+qs.length+' سؤال.');
    }catch(e){alert('الملف مش بصيغة صح. لازم JSON فيه questions وكل سؤال فيه q و o و a.');}
  };
  r.readAsText(f);
};
$('btnBankReset').onclick=function(){S.bank=null;save();renderSettings();renderHome();alert('رجعت للبنك الأساسي.');};

/* ---------- boot ---------- */
if(speech&&speech.onvoiceschanged){speech.onvoiceschanged=function(){if(CUR.view==='settings')renderSettings();};}
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});}
loadAudioIndex();loadSlideAudioIndex();
packLoad().then(function(){packInfoText();renderHome();});
$('btnPackLoad').onclick=importPack;
$('btnPackClear').onclick=clearPack;
})();
