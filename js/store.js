// Local-first progress store. Versioned schema in localStorage.
import { dayKey, addDays } from "./util.js";

export const SCHEMA_VERSION = 1;
export const KEY = "hai.progress";
const listeners = new Set();

export function defaultState() {
  return {
    v: SCHEMA_VERSION,
    updatedAt: 0,
    profile: { name: "", avatar: "bear_wave", examDate: "", dailyGoal: 20 },
    xp: { total: 0 },
    days: {},        // "YYYY-MM-DD" -> { xp, answers, correct, lessons, reviews }
    best: 0,         // best streak ever
    stats: { answers: 0, correct: 0, reviews: 0, quizzes: 0, perfectQuizzes: 0 },
    lessons: {},     // lessonId -> { done, best (0-100), count, at }
    words: {},       // wordId -> { ease, interval, reps, lapses, due, last }
    achievements: {}, // id -> day earned
    custom: {}       // own word cards: id ("c_...") -> { id, ro, he, ex_ro, ex_he, at }
  };
}

/** Bring any older/partial object up to the current schema. Throws on garbage. */
export function migrate(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("not an object");
  const d = defaultState();
  const s = { ...d, ...o };
  s.profile = { ...d.profile, ...(o.profile || {}) };
  s.xp = { ...d.xp, ...(o.xp || {}) };
  s.stats = { ...d.stats, ...(o.stats || {}) };
  for (const k of ["days", "lessons", "words", "achievements", "custom"]) if (!o[k] || typeof o[k] !== "object") s[k] = {};
  if (typeof s.xp.total !== "number") s.xp.total = 0;
  s.v = SCHEMA_VERSION;
  return s;
}

let state;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.warn("Ursu: could not read saved progress, starting fresh", e); }
  return defaultState();
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { console.warn("Ursu: could not save progress", e); }
}

export function get() { return state || (state = load()); }

/** Mutate state inside fn, then save and notify. */
export function update(fn, { silent = false } = {}) {
  fn(get());
  state.updatedAt = Date.now();
  persist();
  if (!silent) listeners.forEach((f) => f(state));
}
export function subscribe(f) { listeners.add(f); return () => listeners.delete(f); }

export function replace(newState) {
  state = migrate(newState);
  state.updatedAt = Date.now();
  persist();
  listeners.forEach((f) => f(state));
}
export function reset() { replace(defaultState()); }

export function exportJSON() {
  return JSON.stringify({ app: "hai-romana-web", exportedAt: new Date().toISOString(), data: get() }, null, 2);
}
export function parseImport(text) {
  const o = JSON.parse(text);
  const data = o && o.app === "hai-romana-web" ? o.data : o;
  if (!data || typeof data !== "object" || !("xp" in data || "words" in data || "lessons" in data)) throw new Error("not an Ursu progress file");
  return migrate(data);
}
export function importJSON(text) { replace(parseImport(text)); }

/** Merge two states (used by cloud sync): union of progress, newer profile wins. */
export function merge(a, b) {
  const [older, newer] = (a.updatedAt || 0) <= (b.updatedAt || 0) ? [a, b] : [b, a];
  const out = migrate(JSON.parse(JSON.stringify(newer)));
  out.profile = { ...older.profile, ...newer.profile };
  for (const [k, v] of Object.entries(older.days)) {
    const n = out.days[k];
    out.days[k] = !n ? v : { xp: Math.max(n.xp || 0, v.xp || 0), answers: Math.max(n.answers || 0, v.answers || 0), correct: Math.max(n.correct || 0, v.correct || 0), lessons: Math.max(n.lessons || 0, v.lessons || 0), reviews: Math.max(n.reviews || 0, v.reviews || 0) };
  }
  for (const [k, v] of Object.entries(older.lessons)) {
    const n = out.lessons[k];
    if (!n || (v.best || 0) > (n.best || 0)) out.lessons[k] = { ...(n || {}), ...v, done: true, count: Math.max(n?.count || 0, v.count || 0) };
  }
  for (const [k, v] of Object.entries(older.words)) {
    const n = out.words[k];
    if (!n || (v.last || "") > (n.last || "")) out.words[k] = v;
  }
  for (const [k, v] of Object.entries(older.achievements)) if (!out.achievements[k]) out.achievements[k] = v;
  for (const [k, v] of Object.entries(older.custom || {})) if (!out.custom[k]) out.custom[k] = v;
  out.xp.total = Math.max(a.xp.total, b.xp.total, Object.values(out.days).reduce((s, d) => s + (d.xp || 0), 0));
  out.best = Math.max(a.best || 0, b.best || 0);
  for (const k of Object.keys(out.stats)) out.stats[k] = Math.max(a.stats[k] || 0, b.stats[k] || 0);
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  return out;
}

// ---------- derived values ----------
export const today = () => dayKey();

export function streak(s = get()) {
  const t = today();
  let k = s.days[t]?.xp > 0 ? t : addDays(t, -1);
  let n = 0;
  while (s.days[k]?.xp > 0) { n++; k = addDays(k, -1); }
  return n;
}
export function xpToday(s = get()) { return s.days[today()]?.xp || 0; }

export function levelInfo(xp) {
  // Level n starts at 60*n*(n-1) XP: 0, 120, 360, 720, ...
  let n = 1;
  while (xp >= 60 * (n + 1) * n) n++;
  const from = 60 * n * (n - 1), to = 60 * (n + 1) * n;
  return { level: n, from, to, pct: Math.round(((xp - from) / (to - from)) * 100) };
}

export function accuracy(s = get()) {
  return s.stats.answers ? Math.round((s.stats.correct / s.stats.answers) * 100) : null;
}
export const wordsLearned = (s = get()) => Object.keys(s.words).length;

/** Record XP and practice stats for today. */
export function award({ xp = 0, answers = 0, correct = 0, lessons = 0, reviews = 0 } = {}) {
  update((s) => {
    const k = today();
    const d = (s.days[k] ||= { xp: 0, answers: 0, correct: 0, lessons: 0, reviews: 0 });
    d.xp += xp; d.answers += answers; d.correct += correct; d.lessons += lessons; d.reviews += reviews;
    s.xp.total += xp;
    s.stats.answers += answers; s.stats.correct += correct; s.stats.reviews += reviews;
    s.best = Math.max(s.best, streak(s));
  });
}

// ---------- own word cards ----------
const clean = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function addCustom({ ro, he, ex_ro = "", ex_he = "" }) {
  const id = "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  update((s) => {
    s.custom[id] = { id, ro: clean(ro, 80), he: clean(he, 80), ex_ro: clean(ex_ro, 200), ex_he: clean(ex_he, 200), at: today() };
    s.words[id] = { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: today(), last: "" }; // scheduled by the SRS from today
  });
  return id;
}
export function updateCustom(id, { ro, he, ex_ro = "", ex_he = "" }) {
  update((s) => { if (s.custom[id]) Object.assign(s.custom[id], { ro: clean(ro, 80), he: clean(he, 80), ex_ro: clean(ex_ro, 200), ex_he: clean(ex_he, 200) }); });
}
export function removeCustom(id) { update((s) => { delete s.custom[id]; delete s.words[id]; }); }
