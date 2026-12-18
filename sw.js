var CACHE='cma-p1-v28';
var ASSETS=[
  './','index.html','manifest.webmanifest',
  'assets/css/app.css',
  'assets/js/data-content.js','assets/js/data-questions.js','assets/js/data-handouts.js','assets/js/app.js',
  'assets/fonts/cairo-arabic.woff2','assets/fonts/cairo-latin.woff2',
  'assets/icons/icon-192.png','assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png','assets/icons/favicon-32.png'
];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
var CODE=/\/assets\/(js|css)\//;
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var req=e.request;
  if(req.mode==='navigate'){
    e.respondWith(fetch(req).then(function(res){
      var copy=res.clone();caches.open(CACHE).then(function(c){c.put('index.html',copy);}).catch(function(){});
      return res;
    }).catch(function(){return caches.match('index.html').then(function(h){return h||caches.match('./');});}));
    return;
  }
  if(/\/assets\/audio\/slides\/index\.json/.test(req.url)){
    e.respondWith(fetch(req,{cache:'reload'}).then(function(res){
      var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy);}).catch(function(){});
      return res;
    }).catch(function(){return caches.match(req);}));
    return;
  }
  if(req.url.indexOf('/assets/audio/')>=0){
    e.respondWith(caches.match(req).then(function(hit){
      if(hit)return hit;
      return fetch(req).then(function(res){
        var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy);}).catch(function(){});
        return res;
      });
    }));
    return;
  }
  if(CODE.test(req.url)){
    e.respondWith(fetch(req,{cache:'reload'}).then(function(res){
      var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy);}).catch(function(){});
      return res;
    }).catch(function(){return caches.match(req);}));
    return;
  }
  e.respondWith(caches.match(req).then(function(hit){
    var net=fetch(req).then(function(res){
      var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy);}).catch(function(){});
      return res;
    }).catch(function(){return hit;});
    return hit||net;
  }));
});
