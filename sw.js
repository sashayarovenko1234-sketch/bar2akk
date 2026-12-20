const CACHE_PREFIX = 'liqueur-atlas:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + 'v38';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './js/vendor/gsap-3.13.0.min.js',
  './js/lounge.js?v=38',
  './js/salon.js?v=38',
  './css/salon.css?v=38',
  './css/lounge.css?v=38',
  './assets/atlas-lounge.webp',
  './assets/fonts/manrope.woff',
  './js/night.js?v=35',
  './css/night.css?v=35',
  './assets/stone.webp',
  './js/three-studio.js?v=38',
  './js/bottle-profiles.js?v=38',
  './js/vendor/three.module.min.js',
  './css/styles.css?v=35',
  './data/catalog.json?v=38',
  './data/expansion.json?v=38',
  './js/app.js?v=38',
  './js/bar-tools.js?v=38',
  './js/vendor/chart-4.4.1.min.js',
  './js/vendor/atlas-icons.min.js',
  './assets/fonts/inter-cyrillic.woff2',
  './assets/fonts/inter-latin.woff2',
  './assets/fonts/cormorant-garamond-cyrillic.woff2',
  './assets/fonts/cormorant-garamond-latin.woff2',
  './assets/bottle_jagermeister.webp',
  './assets/bottle_kahlua.webp',
  './assets/bottle_malibu.webp',
  './assets/bottle_disaronno.webp',
  './assets/bottle_midori.webp',
  './assets/bottle_molinari-sambuca.webp',
  './assets/bottle_frangelico.webp',
  './assets/bottle_st-germain.webp',
  './assets/bottle_bacardi-carta-blanca.webp',
  './assets/bottle_tanqueray-london-dry.webp',
  './assets/bottle_jameson.webp',
  './assets/bottle_hennessy-vs.webp',
  './assets/cocktails/atlas-kahlua-03.webp',
  './assets/cocktails/atlas-midori-04.webp',
  './assets/cocktails/negroni-classic.webp',
  './assets/cocktails/margarita.webp',
  './assets/apple-touch-icon.png',
  './assets/icon-512.png',
  './assets/jagermeister_front.webp',
  './assets/jagermeister_back.webp'
];

// Missing artwork must never block an update of the app shell.
const EXTRA_IMAGES = [
  './assets/bottle_absolut-vodka.webp',
  './assets/bottle_aperol.webp',
  './assets/bottle_baileys.webp',
  './assets/bottle_beefeater-gin.webp',
  './assets/bottle_bols-cassis.webp',
  './assets/bottle_bols-triple-sec.webp',
  './assets/bottle_campari.webp',
  './assets/bottle_cointreau.webp',
  './assets/bottle_espolon-blanco.webp',
  './assets/bottle_havana-club-3.webp',
  './assets/bottle_jack-daniels.webp',
  './assets/bottle_jim-beam-apple.webp',
  './assets/bottle_jim-beam-bourbon.webp',
  './assets/bottle_jim-beam-honey.webp',
  './assets/bottle_martini-rosso.webp',
  './assets/bottle_olmeca-gold.webp',
  './assets/bottle_olmeca-silver.webp',
  './assets/bottle_passoa.webp',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(EXTRA_IMAGES.map(url => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Only serve this app's paths (plus its explicitly versioned CDN assets).
  const isScoped = url.origin === self.location.origin && url.href.startsWith(self.registration.scope);
  const isAllowedCdn = ['cdn.jsdelivr.net', 'unpkg.com', 'fonts.gstatic.com'].includes(url.hostname);
  if (!isScoped && !isAllowedCdn) return;
  // Recipe photographs are cached on demand. No bulk download on first launch.
  const isImmutable = url.pathname.endsWith('.webp') ||
    isAllowedCdn;

  if (isImmutable) {
    // Cache-first for WebP images, fonts, and versioned CDN libraries
    event.respondWith(
      caches.match(event.request, { cacheName: CACHE_NAME }).then(cached => cached || fetch(event.request).then(resp => {
        if (resp && (resp.status === 200 || resp.type === 'opaque')) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, copy)).catch(() => {});
        }
        return resp;
      }))
    );
    return;
  }

  // A share URL may use tracking parameters even when the app shell is already cached.
  const scope = new URL(self.registration.scope);
  const isAtlasEntry = isScoped && (url.pathname === scope.pathname ||
    url.pathname === new URL('./index.html', scope).pathname);
  if (event.request.mode === 'navigate' && isAtlasEntry) {
    event.respondWith(
      fetch(event.request).then(resp => {
        if (!resp.ok) throw new Error('Atlas entry unavailable');
        return resp;
      }).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(event.request, { ignoreSearch: true })) ||
          (await cache.match('./index.html')) || Response.error();
      })
    );
    return;
  }

  // Stale-while-revalidate for app assets.
  event.respondWith(
    caches.match(event.request, { cacheName: CACHE_NAME }).then(cached => {
      const network = fetch(event.request).then(resp => {
        if (resp && resp.status === 200 && resp.type !== 'opaque') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => cached || Response.error());
      return event.request.mode === 'navigate' ? network : (cached || network);
    })
  );
});
