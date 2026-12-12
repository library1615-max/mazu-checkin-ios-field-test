const CACHE = 'mazu-checkin-ios-field-v19';
const CACHE_PREFIX = 'mazu-checkin-';
const ASSETS = [
  './', './index.html', './journey-store.js', './arrival-audio.js', './journey-ui.js', './journey.css', './backup.css', './pilgrimage.js', './update-manager.js', './passport.js', './passport.css', './passport-cover.css', './passport-cover-image.css', './version.json',
  './temple_data.json', './manifest.webmanifest', './audio/arrival-ring.wav',
  './audio/christmas-cathedral-carol-bells.mp3', './audio/christmas-snowy-music-box.mp3', './audio/christmas-santa-workshop-jingle.mp3',
  './audio/christmas-cozy-fireplace-piano.mp3', './audio/christmas-orchestral-sleigh-ride.mp3', './audio/chime-success.mp3', './icons/mazu-q-192.png',
  './icons/mazu-q-512.png', './images/flag.jpg', './images/passport-cover.png', './images/stamps/placeholder.svg',
  './images/stamps/stamp-manifest.json',
  './images/stamps/temple_01.webp', './images/stamps/temple_02.webp', './images/stamps/temple_03.webp', './images/stamps/temple_04.webp', './images/stamps/temple_05.webp',
  './images/stamps/temple_06.webp', './images/stamps/temple_07.webp', './images/stamps/temple_08.webp', './images/stamps/temple_09.webp', './images/stamps/temple_10.webp',
  './images/stamps/temple_11.webp', './images/stamps/temple_12.webp', './images/stamps/temple_13.webp', './images/stamps/temple_14.webp', './images/stamps/temple_15.webp',
  './images/stamps/temple_16.webp', './images/stamps/temple_17.webp', './images/stamps/temple_18.webp', './images/stamps/temple_19.webp', './images/stamps/temple_20.webp',
  './images/stamps/temple_21.webp', './images/stamps/temple_22.webp', './images/stamps/temple_23.webp', './images/stamps/temple_24.webp', './images/stamps/temple_25.webp',
  './images/stamps/temple_26.webp', './images/stamps/temple_27.webp', './images/stamps/temple_28.webp', './images/stamps/temple_29.webp', './images/stamps/temple_30.webp',
  './images/stamps/temple_31.webp', './images/stamps/temple_32.webp', './images/stamps/temple_33.webp', './images/stamps/temple_34.webp', './images/stamps/temple_35.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (new URL(event.request.url).pathname.endsWith('/version.json')) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
