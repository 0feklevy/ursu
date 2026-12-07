// Small helpers: escaping, Romanian-in-Hebrew wrapping, dates, shuffling.
const W = "[A-Za-z\\u00C0-\\u024F][A-Za-z\\u00C0-\\u024F0-9'’\\-]*";
const LATIN = new RegExp(`${W}(?:(?:[ ]*[/=+\\u2192][ ]*|[,.;:]?[ ]+|[ ]*\\([ ]*|\\)[,.;:]?[ ]*)${W})*`, "g");

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Romanian string -> isolated LTR span. */
export function ro(s, cls = "") {
  return `<span dir="ltr" lang="ro"${cls ? ` class="${cls}"` : ""}>${esc(s)}</span>`;
}

/** Hebrew text that may quote Romanian words: wraps the Latin runs in LTR spans. */
export function he(s) {
  s = String(s ?? "");
  let out = "", last = 0, m;
  LATIN.lastIndex = 0;
  while ((m = LATIN.exec(s))) {
    let run = m[0];
    // "ț = ts (țară, mulțumesc)" is one Latin phrase: keep its closing bracket inside the LTR run.
    const open = (run.match(/\(/g) || []).length - (run.match(/\)/g) || []).length;
    if (open > 0 && s[m.index + run.length] === ")") { run += ")"; LATIN.lastIndex++; }
    out += esc(s.slice(last, m.index)) + ro(run);
    last = m.index + run.length;
  }
  return out + esc(s.slice(last));
}

export const pad = (n) => String(n).padStart(2, "0");
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function parseDay(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
export function addDays(k, n) { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); }
export function daysBetween(a, b) { return Math.round((parseDay(b) - parseDay(a)) / 86400000); }

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const sample = (arr, n) => shuffle(arr).slice(0, n);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const fmt = (n) => Number(n).toLocaleString("he-IL");

const HEB = /[֐-׿]/;
/** Content string of unknown language: Hebrew (with embedded Romanian) or pure Romanian. */
export function mix(s) { s = String(s ?? ""); return HEB.test(s) ? he(s) : ro(s); }
export const hasHebrew = (s) => HEB.test(s);
