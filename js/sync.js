// Optional cloud sync via Supabase (REST + GoTrue magic link), no SDK and no third-party script.
// Disabled unless config.js has a project URL and anon key. See README.md.
import config from "../config.js";
import * as store from "./store.js";

const SESSION_KEY = "hai.sync.session";
const base = (config.SUPABASE_URL || "").replace(/\/+$/, "");
const anon = config.SUPABASE_ANON_KEY || "";
export const enabled = !!(base && anon);

const hdr = (token) => ({ apikey: anon, Authorization: `Bearer ${token || anon}`, "Content-Type": "application/json" });
let session = null;
let timer = null;
let status = "idle"; // idle | syncing | ok | error
let lastError = "";
const subs = new Set();
const emit = () => subs.forEach((f) => f(getStatus()));
export const onStatus = (f) => { subs.add(f); return () => subs.delete(f); };
export const getStatus = () => ({ enabled, signedIn: !!session, email: session?.email || "", status, error: lastError });

function saveSession(s) {
  session = s;
  try { s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY); } catch (e) {}
}
function jwtPayload(t) {
  try { return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { return {}; }
}
function toSession(o) {
  const p = jwtPayload(o.access_token);
  return { access_token: o.access_token, refresh_token: o.refresh_token, expires_at: o.expires_at || p.exp || Math.floor(Date.now() / 1000) + (o.expires_in || 3600), uid: p.sub, email: p.email || o.user?.email || "" };
}

/** Handle the magic-link redirect (#access_token=...). Returns true if a session was captured. */
function captureRedirect() {
  const h = location.hash;
  if (!h.includes("access_token=")) return false;
  const q = new URLSearchParams(h.replace(/^#\/?/, ""));
  if (!q.get("access_token")) return false;
  saveSession(toSession({ access_token: q.get("access_token"), refresh_token: q.get("refresh_token"), expires_in: +q.get("expires_in") || 3600 }));
  history.replaceState(null, "", location.pathname + location.search + "#/profile");
  return true;
}

async function ensureFresh() {
  if (!session) return false;
  if (session.expires_at - 60 > Date.now() / 1000) return true;
  const r = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: hdr(), body: JSON.stringify({ refresh_token: session.refresh_token }) });
  if (!r.ok) { saveSession(null); return false; }
  saveSession(toSession(await r.json()));
  return true;
}

export async function signIn(email) {
  if (!enabled) throw new Error("sync disabled");
  const redirect = encodeURIComponent(location.origin + location.pathname);
  const r = await fetch(`${base}/auth/v1/otp?redirect_to=${redirect}`, { method: "POST", headers: hdr(), body: JSON.stringify({ email, create_user: true }) });
  if (!r.ok) throw new Error("otp " + r.status);
}
export function signOut() { saveSession(null); emit(); }

export async function syncNow() {
  if (!enabled || !(await ensureFresh())) { emit(); return; }
  status = "syncing"; lastError = ""; emit();
  try {
    const url = `${base}/rest/v1/progress?user_id=eq.${session.uid}&select=data,updated_at`;
    const r = await fetch(url, { headers: hdr(session.access_token) });
    if (!r.ok) throw new Error("read " + r.status);
    const rows = await r.json();
    let merged = store.get();
    if (rows[0]?.data) merged = store.merge(store.get(), store.migrate(rows[0].data));
    store.replace(merged); // pull
    const w = await fetch(`${base}/rest/v1/progress?on_conflict=user_id`, {
      method: "POST", headers: { ...hdr(session.access_token), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: session.uid, data: store.get(), updated_at: new Date().toISOString() }),
    });
    if (!w.ok) throw new Error("write " + w.status);
    status = "ok";
  } catch (e) { status = "error"; lastError = String(e.message || e); }
  emit();
}

export function init() {
  if (!enabled) return;
  try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) { session = null; }
  if (captureRedirect()) syncNow();
  else if (session) syncNow();
  // debounce-push on local changes
  let skip = false;
  store.subscribe(() => {
    if (!session || skip || status === "syncing") return;
    clearTimeout(timer);
    timer = setTimeout(() => syncNow(), 4000);
  });
}
