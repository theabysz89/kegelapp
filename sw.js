// =====================================================================
// SERVICE WORKER – makes the app installable and quick to open
// =====================================================================
// A service worker is a small script the browser keeps running in the
// background. It sits between the app and the internet and decides
// whether a file comes from the network or from a copy on the phone.
//
// Rules used here:
//  - Only files of THIS website are handled (index.html, fb.js, logo ...).
//    Everything else, especially Firebase (database + login), goes straight to the internet and is never touched or cached
//    here. So the kegel data is always live. (Firebase keeps its own
//    offline copy, see section 8 in index.html.)
//  - The page itself (index.html) is "network first": always try to load
//    the newest version; the stored copy is only used without internet, if
//    the server has a problem, or if there is no answer after 4 seconds
//    (poor signal; the new version is then stored for the next start).
//    That way changes pushed to GitHub show up on the next start.
//  - Only the start page is stored as "the page". Any other address opened
//    directly in the browser (a picture, README.md) is left alone; it used
//    to replace the stored start page, and the app no longer opened offline.
//  - Other files (fb.js, config.js, icons) are "stale-while-revalidate":
//    the stored copy is used at once and refreshed in the background.
//
// If you ever need to force every phone to throw away its stored copies,
// change the number in CACHE below (e.g. 'kegel-v2').
// =====================================================================
const CACHE = 'kegel-v15';
const WAIT = 4000; // how long to wait for the newest page before the stored one is shown (milliseconds)
const SHELL = ['./', 'index.html', 'config.js', 'fb.js', 'logo.svg', 'placeholder.svg', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/plus-jakarta-sans-latin.woff2', 'fonts/plus-jakarta-sans-latin-ext.woff2'];

// Install: store the app files once, so the app also opens without internet.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// Activate: delete stored copies of older versions (other CACHE names).
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Not ours (Firebase ...) or not a simple read: leave it alone.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // The page itself: network first, stored copy as fallback.
  if (req.mode === 'navigate') {
    const start = new URL(self.registration.scope).pathname;
    if (url.pathname !== start && url.pathname !== start + 'index.html') return;
    const stored = () => caches.match('./').then(r => r || caches.match('index.html'));
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
      return res;
    });
    e.respondWith(new Promise((answer, fail) => {
      const slow = setTimeout(() => stored().then(r => { if (r) answer(r); }), WAIT);
      // opaqueredirect = the server sends the browser to another address (e.g. http -> https): pass it on
      net.then(res => res.ok || res.type === 'opaqueredirect' ? res : stored().then(r => r || res))
        .catch(x => stored().then(r => { if (!r) throw x; return r; }))
        .then(answer, fail).finally(() => clearTimeout(slow));
    }));
    e.waitUntil(net.catch(() => {}));
    return;
  }

  // Other files: answer from storage at once, refresh in the background.
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
