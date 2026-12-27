const version='wxw-library-v31';
const scope=self.registration.scope;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// Only public shell assets and previously opened lesson text. Never cache sign-in or user records.
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||!url.href.startsWith(scope))return;
  const path=url.href.slice(scope.length).split('?')[0];
  if(!/^(?:index\.html|(?:sync|web|reader|backend|connect)\.js|(?:account|style|home)\.css|icon(?:128|192|512)\.png|(?:cloud|scene)\.svg|manifest\.webmanifest|(?:firebase-config|library|prompts)\.json|data\/[a-f0-9]{24}\.json)?$/.test(path))return;
  if(url.searchParams.has('link'))return;
  const key=['library.json','prompts.json'].includes(path)?scope+path:url.href;
  e.respondWith((async()=>{
    const cache=await caches.open(version);
    try{
      const response=await fetch(e.request,path.startsWith('data/')?{}:{cache:'no-cache'});
      if(response.ok&&!response.redirected)await cache.put(key,response.clone()).catch(()=>{});
      return response;
    }catch(err){return (await cache.match(key))||Response.error()}
  })());
});
