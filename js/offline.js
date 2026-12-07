// "Save for offline" (profile): fills the service worker's caches ahead of time.
// offline.json lists every file of the site (tools/build_web.py), data/audio.json lists the recordings.
const SITE = "hai-site-v1";
const AUDIO = "hai-audio-v1";

export const supported = () => "serviceWorker" in navigator && "caches" in window;

export function register() {
  if (!supported() || location.protocol === "file:") return;
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

async function list(path, key) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) throw new Error(path);
  const j = await r.json();
  return Array.isArray(j?.[key]) ? j[key] : [];
}

/** How much is saved: {site: [saved, total], audio: [saved, total]} (totals are 0 when unknown). */
export async function status() {
  const out = { site: [0, 0], audio: [0, 0] };
  if (!supported()) return out;
  try {
    const files = await list("offline.json", "files");
    const c = await caches.open(SITE);
    const keys = new Set((await c.keys()).map((k) => new URL(k.url).pathname));
    const base = new URL(".", location.href).pathname;
    out.site = [files.filter((f) => keys.has(base + f)).length, files.length];
  } catch {}
  try {
    const ids = await list("data/audio.json", "ids");
    const n = (await (await caches.open(AUDIO)).keys()).length;
    out.audio = [Math.min(n, ids.length), ids.length];
  } catch {}
  return out;
}

async function fill(cacheName, urls, onProgress) {
  const c = await caches.open(cacheName);
  const have = new Set((await c.keys()).map((k) => new URL(k.url).href));
  const todo = urls.map((u) => new URL(u, location.href).href).filter((u) => !have.has(u));
  let done = urls.length - todo.length, failed = 0, i = 0;
  onProgress?.(done, urls.length);
  const worker = async () => {
    while (i < todo.length) {
      const u = todo[i++];
      try {
        const r = await fetch(u, { cache: "no-cache" });
        if (r.ok) await c.put(u, r); else failed++;
      } catch { failed++; }
      onProgress?.(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (failed) throw new Error(`${failed} failed`);
}

export async function saveSite(onProgress) {
  await fill(SITE, await list("offline.json", "files"), onProgress);
}

export async function saveAudio(onProgress) {
  const ids = await list("data/audio.json", "ids");
  await fill(AUDIO, ids.map((id) => `data/audio/${id}.aac`), onProgress);
}

export async function clear() {
  await caches.delete(SITE);
  await caches.delete(AUDIO);
}
