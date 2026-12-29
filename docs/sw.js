const version='wxw-library-v39';
const scope=self.registration.scope;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// Only public shell assets and previously opened lesson text. Never cache sign-in or user records.
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  const published='https://vakyler230502-creator.github.io/wxw-korean-learning/';
  const shared=(scope==='https://wxwshaco.web.app/'||scope==='https://ys20phgg.web.app/') && url.href.startsWith(published) && /^(?:library\.json|prompts\.json|data\/[a-f0-9]{24}\.json)$/.test(url.href.slice(published.length).split('?')[0]);
  if(!shared&&!url.href.startsWith(scope))return;
  const path=url.href.slice(shared?published.length:scope.length).split('?')[0];
  if(!/^(?:index\.html|admin\.html|(?:sync|web|reader|backend|connect|admin)\.js|(?:account|style|home)\.css|icon(?:128|192|512)\.png|(?:cloud|scene)\.svg|shaco\.jpg|manifest\.webmanifest|(?:firebase-config|library|prompts)\.json|data\/[a-f0-9]{24}\.json)?$/.test(path))return;
  if(url.searchParams.has('link'))return;
  if(path==='shaco.jpg'){e.respondWith(caches.open(version).then(async cache=>{const found=await cache.match(e.request);if(found)return found;const response=await fetch(e.request);if(response.ok)await cache.put(e.request,response.clone()).catch(()=>{});return response}));return}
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

