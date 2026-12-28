const CACHE_PREFIX='liqueur-atlas:'+self.registration.scope+':';
const CACHE_NAME=CACHE_PREFIX+'v47';
const MEDIA=CACHE_PREFIX+'photos-v38';
const CORE_ASSETS=[
  './','./index.html','./manifest.json?v=45',
  './js/vendor/atlas-icons.min.js',
  './css/styles.css?v=35','./css/night.css?v=35','./css/lounge.css?v=38','./css/salon.css?v=38','./css/smart.css?v=40','./css/velvet.css?v=42',
  './data/catalog.json?v=38','./data/expansion.json?v=45',
  './css/edition.css?v=45','./css/cinema.css?v=46','./js/pour.js?v=45',
  './js/night.js?v=46','./js/mobile.js?v=45','./js/pantry.js?v=45',
  ...['app','bar-tools','lounge','cinema','salon','smart','edition'].map(file=>'./js/'+file+'.js?v=47'),
  './assets/fonts/manrope.woff','./assets/fonts/inter-cyrillic.woff2','./assets/fonts/inter-latin.woff2',
  './assets/fonts/cormorant-garamond-cyrillic.woff2','./assets/fonts/cormorant-garamond-latin.woff2',
  './assets/atlas.svg',...['180','192','512'].map(n=>'./assets/atlas-'+n+'.png')
];
const panoramas=['sunset','oak','italia','atlas-patron-silver-02','atlas-kahlua-03','atlas-midori-04','negroni-classic','margarita','lounge'];
const covers=[
  ...[...panoramas,'cellar'].map(id=>'./assets/terrace/'+id+'.webp'),
  ...panoramas.map(id=>'./assets/room/'+id+'.webp'),
  ...['makers-mark','roku','chambord','patron-silver'].map(id=>'./assets/bottle_'+id+'.webp')
];
const newPortraits=['atlas-patron-silver-02','atlas-makers-mark-01','atlas-roku-01','atlas-chambord-02',
  'atlas-appleton-signature-01','atlas-laphroaig-10-01','aperol-spritz'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const app=await caches.open(CACHE_NAME);
    // The old HTML can still be fresh in the HTTP cache during an upgrade.
    // Fetch both entry points again so they reference the new versioned files.
    await app.addAll(CORE_ASSETS.map(url=>
      url==='./'||url==='./index.html'
        ? new Request(new URL(url,self.registration.scope),{cache:'reload'})
        : url
    ));
    const media=await caches.open(MEDIA);
    // Keep previously downloaded photos when upgrading the app shell.
    const keys=await caches.keys();
    const before=CACHE_PREFIX+'v38';
    if(keys.includes(before)){
      const previous=await caches.open(before);
      const images=(await previous.keys()).filter(req=>new URL(req.url).pathname.endsWith('.webp'));
      for(let i=0;i<images.length;i+=6)await Promise.allSettled(images.slice(i,i+6).map(async req=>{
        const stored=await previous.match(req);
        if(stored)await media.put(req,stored);
      }));
    }
    await Promise.allSettled(covers.map(async url=>{
      if(!await media.match(url))await media.add(url);
    }));
    // These seven thumbnails changed at their existing URLs. All higher
    // resolutions are cached on demand, never as a bulk catalog download.
    await Promise.allSettled(newPortraits.map(id=>media.add(new Request(
      new URL('./assets/cocktails/'+id+'.webp',self.registration.scope),{cache:'reload'}
    ))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const old=(await caches.keys()).filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME&&k!==MEDIA);
    await Promise.all(old.map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  const url=new URL(req.url),scope=new URL(self.registration.scope);
  const entry=url.pathname===scope.pathname||url.pathname===new URL('./index.html',scope).pathname;
  if(req.mode==='navigate'&&entry){
    event.respondWith(fetch(req,{cache:'no-cache'}).then(response=>{
      if(!response.ok)throw new Error('Offline');
      return response;
    }).catch(async()=>await (await caches.open(CACHE_NAME)).match('./index.html')||Response.error()));
    return;
  }
  if(req.mode==='navigate')return;
  // Versioned bundles, on-demand 3D, charts and large photographs need no repeat fetch.
  const photo=url.pathname.endsWith('.webp');
  const immutable=photo||url.searchParams.has('v')||/\.(woff2?|png)$/.test(url.pathname)||url.pathname.includes('/js/vendor/');
  const cache=caches.open(photo?MEDIA:CACHE_NAME);
  const hit=cache.then(c=>c.match(req));
  const result=hit.then(async cached=>{
    if(cached&&immutable)return {response:cached};
    try {
      const response=await fetch(req);
      if(!response.ok&&cached)return {response:cached};
      return {response,copy:response.status===200?response.clone():null};
    }catch(error){if(cached)return {response:cached};throw error;}
  });
  event.respondWith(result.then(({response})=>response));
  event.waitUntil(result.then(async({copy})=>{if(copy)await (await cache).put(req,copy);}).catch(()=>{}));
});
