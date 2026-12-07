// Offline support and speed. Pages: network first with a short wait. Scripts, styles, data, pictures: the saved
// copy first, refreshed in the background. Recordings: the saved copy first (they never change for the same id).
// "Save for offline" in the profile fills the same caches ahead of time (js/offline.js).
const SITE = "hai-site-v1";
const AUDIO = "hai-audio-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(["./", "index.html", "app.html"])).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("hai-") && k !== SITE && k !== AUDIO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/data/audio/")) {
    e.respondWith(
      caches.open(AUDIO).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Pages: fresh when the network answers quickly, otherwise the saved copy (slow or no connection).
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    e.respondWith(
      caches.open(SITE).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true });
        const net = fetch(req).then((res) => { if (res.ok && res.type === "basic") c.put(req, res.clone()); return res; });
        if (!hit) return net.catch(() => c.match("app.html"));
        const slow = new Promise((r) => setTimeout(() => r(hit), 2500));
        return Promise.race([net.catch(() => hit), slow]);
      })
    );
    return;
  }

  // Everything else (scripts, styles, course data, pictures, fonts): the saved copy at once, refreshed in the
  // background for the next visit. Pictures and fonts never change, so they are not fetched again.
  const fixed = /\/(img|fonts|sfx)\//.test(url.pathname);
  e.respondWith(
    caches.open(SITE).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit && fixed) return hit;
      const net = fetch(req).then((res) => { if (res.ok && res.type === "basic") c.put(req, res.clone()); return res; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })
  );
});
