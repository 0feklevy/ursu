// Offline support and speed. Pages: network first with a short wait. Scripts, styles, data, pictures: the saved
// copy first, refreshed in the background. Recordings: the saved copy first (they never change for the same id).
// "Save for offline" in the profile fills the same caches ahead of time (js/offline.js).
const SITE = "hai-site-98f0419270";
const AUDIO = "hai-audio-v4";

// A new worker waits until the page asks for it ({type: "SKIP_WAITING"}, from the "יש גרסה חדשה" notice), so a
// running session is never switched under the learner. The very first install has nothing to wait for.
// On install it also refreshes the saved scripts, styles and data, so that after "רענון" every file is from one version.
const stale = /\.(js|css|json|html)$/;
async function refreshSaved() {
  const c = await caches.open(SITE);
  await c.addAll(["./", "index.html", "app.html"].map((u) => new Request(u, { cache: "reload" }))).catch(() => {});
  const keys = await c.keys();
  await Promise.all(keys.filter((k) => stale.test(new URL(k.url).pathname) && !/config\.json$/.test(k.url)).map((k) =>
    fetch(new Request(k.url, { cache: "reload" })).then((r) => (r.ok && r.type === "basic" ? c.put(k, r) : null)).catch(() => {})));
}
self.addEventListener("install", (e) => {
  // Each build has its own cache name and fingerprinted script names, so the new worker can take over at once:
  // an open page keeps its already loaded script, and the next page load gets one consistent version.
  e.waitUntil(refreshSaved().catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener("message", (e) => { if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });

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

  // config.json (remote switches, newest version): always from the network, the saved copy only when offline.
  if (url.pathname.endsWith("/config.json")) {
    e.respondWith(fetch(req).catch(() => caches.match(req).then((h) => h || Response.error())));
    return;
  }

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
  // Clean addresses (/app, /privacy) are the same files as app.html and privacy.html, so both share one saved copy.
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    const last = url.pathname.slice(url.pathname.lastIndexOf("/") + 1);
    const key = last && !last.includes(".") ? url.origin + url.pathname + ".html" : url.origin + url.pathname;
    e.respondWith(
      caches.open(SITE).then(async (c) => {
        const hit = await c.match(key, { ignoreSearch: true });
        const net = fetch(req).then((res) => { if (res.ok && res.type === "basic" && !res.redirected) c.put(key, res.clone()); return res; });
        if (!hit) return net.catch(() => c.match("app.html"));
        const slow = new Promise((r) => setTimeout(() => r(hit), 2500));
        return Promise.race([net.catch(() => hit), slow]);
      })
    );
    return;
  }

  // Everything else (scripts, styles, course data, pictures, fonts): the saved copy at once, refreshed in the
  // background for the next visit. Pictures and fonts never change, so they are not fetched again.
  // (Sound effects can change between versions, so they are refreshed like scripts.)
  const fixed = /\/(img|fonts)\//.test(url.pathname);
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
