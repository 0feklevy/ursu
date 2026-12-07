// Speaking practice: the browser's SpeechRecognition (webkitSpeechRecognition), ro-RO.
// Nothing is recorded or stored by the site. Chrome and Safari may send the audio to their own recognition service.
import { fold } from "./text.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = () => !!SR;
export const speakingOn = () => localStorage.getItem("hai.speaking") !== "off";
export function setSpeaking(on) { localStorage.setItem("hai.speaking", on ? "on" : "off"); }
export const PASS = 0.8;

const toks = (s) => fold(s).split(" ").filter(Boolean);
function lev(a, b) {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** Compare the target sentence with one heard transcript. Case, punctuation and diacritics do not matter. */
export function compareOne(target, heard) {
  const pool = toks(heard);
  const words = String(target).split(/\s+/).filter(Boolean);
  const marks = words.map((w) => {
    const f = toks(w)[0];
    if (!f) return { w, ok: true, skip: true };
    let i = pool.indexOf(f);
    if (i < 0 && f.length >= 5) i = pool.findIndex((p) => p.length >= 4 && lev(p, f) <= 1);
    if (i >= 0) { pool.splice(i, 1); return { w, ok: true }; }
    return { w, ok: false };
  });
  const real = marks.filter((m) => !m.skip);
  const hit = real.filter((m) => m.ok).length;
  return { marks, hit, total: real.length, score: real.length ? hit / real.length : 1 };
}
/** Best of the alternatives the recogniser offered. */
export function compare(target, alts) {
  let best = null;
  for (const a of alts.length ? alts : [""]) { const r = compareOne(target, a); if (!best || r.score > best.score) best = { ...r, heard: a }; }
  best.pass = best.score >= PASS;
  return best;
}

/** One listening turn. Returns {promise -> [transcripts], stop()}. Rejects with Error(code). */
export function listen(onInterim) {
  let rec, timer = 0;
  const promise = new Promise((resolve, reject) => {
    if (!SR) return reject(Object.assign(new Error("unsupported"), { code: "unsupported" }));
    let final = null, last = null, err = "";
    try {
      rec = new SR();
      rec.lang = "ro-RO";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 3;
      rec.onresult = (e) => {
        const r = e.results[e.results.length - 1];
        const alts = [...r].map((a) => a.transcript).filter(Boolean);
        if (!alts.length) return;
        last = alts;
        if (r.isFinal) final = alts;
        onInterim?.(alts[0]);
      };
      rec.onerror = (e) => { err = e.error || "error"; };
      rec.onend = () => {
        clearTimeout(timer);
        const got = final || last;
        if (got) resolve(got);
        else { const c = err && err !== "aborted" ? err : "no-speech"; reject(Object.assign(new Error(c), { code: c })); }
      };
      rec.start();
      timer = setTimeout(() => { try { rec.stop(); } catch (e) {} }, 10000);
    } catch (e) { reject(Object.assign(new Error("start-failed"), { code: "not-allowed" })); }
  });
  return { promise, stop() { try { rec?.stop(); } catch (e) {} } };
}
