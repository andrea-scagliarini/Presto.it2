// Service worker: rete prima, cache come ripiego (il sito resta consultabile offline)
const CACHE = 'presto-v6';
const SHELL = [
    './', 'index.html', 'annunci.json',
    'resources/css/home.css', 'resources/js/common.js', 'resources/js/home.js', 'resources/js/annunci.js', 'resources/js/messaggi.js', 'resources/js/annuncio.js', 'resources/js/venditore.js', 'resources/js/confronta.js', 'resources/js/miei-annunci.js',
    'resources/views/annunci.html', 'resources/views/messaggi.html', 'resources/views/annuncio.html', 'resources/views/venditore.html', 'resources/views/confronta.html', 'resources/views/miei-annunci.html', 'resources/fonts/inter.woff2', 'resources/img/img/favicon.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
    // le immagini non cambiano: prima la cache (caricamento istantaneo alle visite successive)
    if (request.destination === 'image') {
        event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => {
            if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); }
            return response;
        })));
        return;
    }
    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html')))
    );
});
