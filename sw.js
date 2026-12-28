const CACHE = 'vocab-v221';
const LC_CACHE = 'noeon-lc-v1';
const FILES = ['./', './manifest.json', './icon-180-v3.png', './icon-512-v3.png', './icon-mask-512-v3.png', './favicon-32-v3.png', './favicon-192-v3.png',
  './lib/lc-core.js?v=3', './lib/hu.js?v=4', './lib/lc-ui.js?v=6', './lib/lc.css?v=2', './lib/supabase-2.45.4.js', './lib/591.supabase.js', './wixd-lat.woff2', './px-lat.woff2', './px-cyr.woff2', './wixd-cyr.woff2', './wixt-lat.woff2', './wixt-cyr.woff2'];
const OCR_CACHE = 'noeon-ocr-v1';
const EXTERNAL = [];
/* how long the app waits for the network before opening the saved copy (files other than the page itself) */
const WAIT_MS = 3000;

/* the page itself: opened from the saved copy AT ONCE (no waiting for the network, which was what made starting slow),
   and refreshed quietly in the background. A new release also brings a new cache (see CACHE), so the saved copy
   is always the latest one the phone has already downloaded. When a newer page arrives, the open app is told. */
/* the page is kept under './' (not './index.html'): some hosts (Cloudflare Pages) redirect /index.html to /, and a saved redirected answer cannot open a page */
const SHELL = './';
function tellClients() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(list => list.forEach(c => c.postMessage({ type: 'noeon-update' }))).catch(() => {});
}
/* the page carries its own version number (<meta name="app-ver">). Only a higher number is a release: the file stamps
   (ETag, Last-Modified) differ from server to server for one and the same page and must not be used for this. */
const verOf = r => r.clone().text().then(x => { const m = /name="app-ver" content="(\d+)"/.exec(x.slice(0, 4000)); return m ? +m[1] : 0; });
function refreshShell() {
  /* no-cache = ask the server "has it changed?" (a tiny answer when nothing changed) */
  return fetch(new Request(SHELL, { cache: 'no-cache' })).then(async res => {
    if (!res || !res.ok) return null;
    const c = await caches.open(CACHE);
    const old = await c.match(SHELL);
    const was = old ? await verOf(old) : 0, now = await verOf(res);
    if (old && now < was) return res;                 /* a server that still holds the previous release: keep the newer copy */
    await c.put(SHELL, res.clone());
    if (old && now > was) await tellClients();
    return res;
  }).catch(() => null);
}

self.addEventListener('install', e => {
  e.waitUntil(
    /* for some minutes after a release a few servers still hand out the previous one: never go back to a lower version
       (a deliberate rollback is published under a new, higher number) */
    caches.keys().then(ks => {
      const n = s => +((/^vocab-v(\d+)$/.exec(s) || [])[1] || 0);
      if (ks.some(k => n(k) > n(CACHE))) throw new Error('older release ignored');
      return caches.open(CACHE);
    })
      /* cache:'reload' — take the files from the server, not from the browser's short-term cache, so a new version is really new */
      .then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))
        .then(() => Promise.all(EXTERNAL.map(u => caches.match(u).then(hit => hit ? c.put(u, hit) : c.add(u)).catch(() => {})))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== OCR_CACHE && k !== LC_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* fresh from the network and saved for later */
function fetchAndKeep(req) {
  return fetch(req).then(res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* other sites (the cloud database, translation, dictionaries) go straight to the network, untouched.
     Only the sign-in / sync library is kept: its address carries an exact version, so a saved copy is always the same file. */
  if (url.origin !== location.origin) {
    if (EXTERNAL.some(u => req.url.startsWith(u))) {
      e.respondWith(
        caches.match(req).then(hit => hit || fetchAndKeep(req))
      );
    }
    return;
  }

  /* MC packs are addressed by their content version. Keep them across shell releases. */
  if (/\/lc\/[^/]+\.json$/.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(LC_CACHE), hit = await c.match(req);
      const fresh = () => fetch(req).then(res => { if (res.ok) e.waitUntil(c.put(req,res.clone())); return res; });
      if (!/\/index\.json$/.test(url.pathname)) return hit || fresh();
      const net = fresh();
      e.waitUntil(net.then(()=>{},()=>{}));
      if (!hit) return net;
      return Promise.race([net.then(r=>r.ok?r:hit,()=>hit),new Promise(resolve=>setTimeout(()=>resolve(hit),WAIT_MS))]);
    })());
    return;
  }

  // the offline text recogniser is large and never changes: keep it once, across releases
  if (/\/lib\/ocr\//.test(req.url)) {
    e.respondWith(
      caches.open(OCR_CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) c.put(req, res.clone());
        return res;
      })))
    );
    return;
  }

  /* fonts, icons and the PDF libraries do not change between versions: open the saved copy at once,
     refresh it in the background */
  if (/\/lib\//.test(url.pathname)) {          /* large; a new release brings a fresh copy anyway (new cache) */
    e.respondWith(caches.match(req).then(hit => hit || fetchAndKeep(req)));
    return;
  }
  /* word-formation texts: a file's address carries its version (?v=...), so a saved copy is always the right one */
  if (/\/wf\/[a-z0-9]+-\d+\.json$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetchAndKeep(req)));
    return;
  }
  if (/\.(woff2|png|svg|ico)$/.test(url.pathname)) {
    const fresh = fetchAndKeep(req);
    e.waitUntil(fresh.then(() => {}, () => {}));
    e.respondWith(caches.match(req).then(hit => hit || fresh));
    return;
  }

  if (req.mode === 'navigate' && /zvuk-test\.html$/.test(url.pathname)) return;   /* the sound check page opens as itself */
  /* opening the app: the saved page first (instant start), the network only in the background */
  if (req.mode === 'navigate') {
    e.respondWith(caches.match(SHELL).then(hit => {
      const fresh = refreshShell();
      e.waitUntil(fresh);
      if (hit) return hit;
      /* nothing saved yet (the very first visit): wait for the network */
      return fresh.then(r => r || fetch(req));
    }));
    return;
  }

  /* everything else of ours: network first, as before. If the network has not answered within WAIT_MS and a saved copy exists,
     open the saved copy; the network answer still arrives in the background and is saved for the next start. */
  const net = fetchAndKeep(req);
  e.waitUntil(net.then(() => {}, () => {}));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const give = r => { if (!done && r) { done = true; resolve(r); } };
    const fallback = () => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match(SHELL) : null));
    const timer = setTimeout(() => fallback().then(give), WAIT_MS);
    net.then(res => {
      clearTimeout(timer);
      /* the server is having trouble (5xx): a saved copy is better than an error page */
      if (res.status >= 500) fallback().then(r => give(r || res));
      else give(res);
    },
      () => { clearTimeout(timer); fallback().then(r => { if (r) give(r); else if (!done) { done = true; resolve(Response.error()); } }); });
  }));
});

/* ---- reminders: a push arrives, a tap on it opens the right screen ---- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title == null ? 'NOEON Words' : d.title, {
    body: d.body || '',
    icon: './icon-180-v3.png',
    badge: './favicon-192-v3.png',
    tag: d.tag || 'noeon',
    data: { go: d.go || 'td' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || 'td';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.indexOf(self.registration.scope) === 0);
    if (c) { c.postMessage({ type: 'noeon-go', go }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + '?go=' + encodeURIComponent(go));
  }));
});
