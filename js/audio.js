// speak(text): the course recordings (tools/build_audio.py -> data/audio/<id>.aac, data/audio.json {ids})
// first, a long text as a chain of sentence clips, and the Web Speech API (ro-RO) only when there is no recording.
// The clip id is sha1("<speaker>|<text with collapsed spaces>") cut to 16 hex digits, as in the app.
let ids = null, loading = null, voices = [], hinted = false, current = null, token = 0;
// Playing the same text again within REPLAY_MS comes out slower, then normal again (Duolingo-style).
const REPLAY_MS = 12000;
const SLOW_RATE = 0.72;
let last = null;
export let lastWasSlow = false;

function loadIds() {
  return (loading ||= fetch("data/audio.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((m) => (ids = new Set(Array.isArray(m?.ids) ? m.ids : []))));
}
function refreshVoices() { if ("speechSynthesis" in window) voices = speechSynthesis.getVoices(); }
if ("speechSynthesis" in window) {
  refreshVoices();
  speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
}
const roVoice = () => voices.find((v) => /^ro([-_]|$)/i.test(v.lang)) || null;
export const hasRomanianVoice = () => !!roVoice() || (ids?.size ?? 0) > 0;

const norm = (t) => String(t).replace(/\s+/g, " ").trim();
const SENT = /(?<=[.!?…])\s+(?=[A-ZĂÂÎȘȚ„"«(0-9-])/u;
const sentences = (t) => norm(t).split(SENT).map(norm).filter(Boolean);

async function clipId(text, speaker = "F") {
  if (!crypto?.subtle) return null;
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(`${speaker}|${norm(text)}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

/** Paths of the recordings for this text (one clip, or one per sentence), or null for the device voice. */
async function clipsFor(text, speaker) {
  const set = await loadIds();
  if (!set.size) return null;
  for (const sp of speaker === "F" ? ["F"] : [speaker, "F"]) {
    const id = await clipId(text, sp);
    if (id && set.has(id)) return [`data/audio/${id}.aac`];
  }
  const parts = sentences(text);
  if (parts.length > 1) {
    const out = [];
    for (const p of parts) {
      const id = await clipId(p, speaker === "F" ? "F" : speaker);
      const alt = speaker === "F" ? null : await clipId(p, "F");
      if (id && set.has(id)) out.push(`data/audio/${id}.aac`);
      else if (alt && set.has(alt)) out.push(`data/audio/${alt}.aac`);
      else return null;
    }
    return out;
  }
  return null;
}

function hint() {
  if (hinted) return;
  hinted = true;
  const t = document.createElement("div");
  t.className = "toast warn";
  t.setAttribute("role", "status");
  t.textContent = "לא נמצא קול רומני במכשיר, ולכן ייתכן שההשמעה לא תישמע נכון. אפשר להוסיף קול רומני בהגדרות המערכת.";
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 7000);
}

function playChain(paths, slow, my) {
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      if (my !== token || i >= paths.length) return resolve(true);
      current = new Audio(paths[i++]);
      current.preservesPitch = true;
      current.playbackRate = slow ? SLOW_RATE : 1;
      current.onended = () => setTimeout(step, i < paths.length ? 180 : 0);
      current.onerror = () => resolve(i > 1);
      current.play().catch(() => resolve(false));
    };
    step();
  });
}

export async function speak(text, { rate = 0.9, slow = false, autoSlow = true, speaker = "F" } = {}) {
  const now = Date.now();
  const busy = !!(current && !current.paused) || ("speechSynthesis" in window && speechSynthesis.speaking);
  if (autoSlow && !slow && last && last.text === text && (busy || now - last.at < REPLAY_MS)) slow = !last.slow;
  last = { text, at: now, slow };
  lastWasSlow = slow;
  document.dispatchEvent(new CustomEvent("hai:speak", { detail: { text, slow } }));
  stop(false);
  const my = ++token;
  const paths = await clipsFor(text, speaker);
  if (my !== token) return false;
  if (paths && (await playChain(paths, slow, my))) return true;
  if (my !== token) return false;
  if (!("speechSynthesis" in window)) { hint(); return false; }
  refreshVoices();
  const v = roVoice();
  if (!v) hint();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ro-RO";
  if (v) u.voice = v;
  u.rate = slow ? rate * 0.65 : rate;
  speechSynthesis.speak(u);
  return !!v;
}

export function stop(forget = true) {
  if (forget) last = null;
  token++;
  try { current?.pause(); current = null; if ("speechSynthesis" in window) speechSynthesis.cancel(); } catch (e) {}
}
