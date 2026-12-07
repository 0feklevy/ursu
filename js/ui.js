// Shared UI bits: icons, toast, confirm dialog, audio buttons, word tiles.
import { esc, ro } from "./util.js";
import { THEME_COLORS, THEMES, wordImage } from "./data.js";
import { speak } from "./audio.js";

const P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  home: P('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
  path: P('<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6H13a3 3 0 0 1 0 6M15.5 12H11a3 3 0 0 0 0 6h-2.5"/>'),
  book: P('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V5.5"/>'),
  cards: P('<rect x="3" y="6" width="14" height="14" rx="3"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>'),
  bolt: P('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>'),
  sound: P('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  close: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: P('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  flame: P('<path d="M12 22c4 0 7-2.8 7-7 0-3-2-5-3-7-1 1.5-2 2-3 2 0-3-1-6-4-8 0 4-4 6-4 11 0 5 3 9 7 9z"/>'),
  star: P('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  lock: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  eye: P('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  mic: P('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  exam: P('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>'),
  edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  trash: P('<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>'),
};
export const icon = (n) => ICONS[n] || "";

export function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind;
  t.setAttribute("role", "status");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

/** Accessible confirm dialog -> Promise<boolean>. */
export function confirmDialog(message, { ok = "אישור", cancel = "ביטול", danger = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "dlg";
    d.setAttribute("aria-label", message);
    d.innerHTML = `<form method="dialog"><p class="dlg-msg">${esc(message)}</p><div class="dlg-actions"><button class="btn ${danger ? "" : "good"}" value="ok">${esc(ok)}</button><button class="btn secondary" value="cancel" autofocus>${esc(cancel)}</button></div></form>`;
    d.addEventListener("close", () => { const r = d.returnValue === "ok"; d.remove(); resolve(r); });
    document.body.appendChild(d);
    d.showModal();
  });
}

export function audioBtn(text, label = "השמעה", extra = "") {
  return `<button type="button" class="icon-btn audio ${extra}" data-say="${esc(text)}" aria-label="${esc(label)}">${ICONS.sound}</button>`;
}
/** Romanian text with an audio button next to it. */
export function roWithAudio(text, cls = "") { return `<span class="ro-line">${ro(text, cls)}${audioBtn(text)}</span>`; }

const lemma = (w) => w.ro.replace(/^a\s+/, "");

/** Illustration, or a themed placeholder tile (never a broken image). */
export function wordTile(w, size = "md") {
  const c = THEME_COLORS[w.theme] || "#8E541E";
  const src = wordImage(w);
  const ph = `<span class="wtile-ph" aria-hidden="true">${ro(lemma(w).charAt(0).toUpperCase())}</span>`;
  return `<span class="wtile ${size}" style="--tc:${c}" data-letter="${esc(lemma(w).charAt(0).toUpperCase())}" title="${esc(THEMES[w.theme] || "")}">${src ? `<img class="wimg" src="${src}" alt="" loading="lazy" width="160" height="160">` : ph}</span>`;
}

// Global delegated handlers: audio buttons + image fallback.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-say]");
  if (b) { e.preventDefault(); speak(b.dataset.say); }
});
// While a slower replay plays, the matching audio buttons show a small "slow" badge.
let slowBadgeTimer = 0;
const clearSlowBadges = () => { for (const el of document.querySelectorAll("[data-say].is-slow")) el.classList.remove("is-slow"); };
document.addEventListener("hai:speak", (e) => {
  clearSlowBadges();
  clearTimeout(slowBadgeTimer);
  if (!e.detail.slow) return;
  slowBadgeTimer = setTimeout(clearSlowBadges, 6000);
  for (const el of document.querySelectorAll("[data-say]")) if (el.dataset.say === e.detail.text) el.classList.add("is-slow");
});
document.addEventListener("error", (e) => {
  const i = e.target;
  if (i && i.tagName === "IMG" && i.classList.contains("wimg")) {
    const tile = i.closest(".wtile");
    i.remove();
    if (tile) tile.insertAdjacentHTML("beforeend", `<span class="wtile-ph" aria-hidden="true" dir="ltr" lang="ro">${esc(tile.dataset.letter || "")}</span>`);
  }
}, true);
