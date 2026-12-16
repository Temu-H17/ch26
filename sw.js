'use strict';
// Offline cache for the browser build. tools/build-web.cjs fills in the version and file list.
const CACHE='ch26-web-5262647cfa61';
const FILES=["./","./alpine.svg","./app.js","./cantons.js","./flags/ag.svg","./flags/ai.svg","./flags/ar.svg","./flags/be.svg","./flags/bl.svg","./flags/bs.svg","./flags/fr.svg","./flags/ge.svg","./flags/gl.svg","./flags/gr.svg","./flags/ju.svg","./flags/license.txt","./flags/lu.svg","./flags/ne.svg","./flags/nw.svg","./flags/ow.svg","./flags/sg.svg","./flags/sh.svg","./flags/so.svg","./flags/sz.svg","./flags/tg.svg","./flags/ti.svg","./flags/ur.svg","./flags/vd.svg","./flags/vs.svg","./flags/zg.svg","./flags/zh.svg","./fonts/inter.woff2","./fonts/inter_license.txt","./geography.js","./icon-192.png","./icon-512.png","./icon-mask.png","./icons-license.txt","./icons.js","./index.html","./language.js","./license-text.js","./manifest.webmanifest","./native.js","./postcard.js","./privacy.js","./seed.js","./style.css","./web.css","./web.js","./words.js"];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith('ch26-web-')&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return;
  event.respondWith(caches.match(request,{ignoreSearch:true}).then(hit=>hit||fetch(request)));
});
