// Hash router + app shell.
import * as store from "./store.js";
import * as sync from "./sync.js";
import { initThemeToggle } from "./theme.js";
import { icon } from "./ui.js";
import { esc } from "./util.js";
import { register as registerOffline } from "./offline.js";

const ROUTES = {
  "": () => import("./views/dashboard.js"),
  learn: () => import("./views/learn.js"),
  lesson: () => import("./views/lesson.js"),
  words: () => import("./views/words.js"),
  flashcards: () => import("./views/flashcards.js"),
  quiz: () => import("./views/quiz.js"),
  practice: () => import("./views/practice.js"),
  exam: () => import("./views/exam.js"),
  profile: () => import("./views/profile.js"),
};
const NAV = [
  ["", "home", "בית"], ["learn", "path", "מסלול"], ["words", "book", "מילים"],
  ["practice", "bolt", "תרגול"], ["exam", "exam", "מבחן"], ["profile", "user", "פרופיל"],
];
// Which nav item lights up for routes that live inside another section.
const NAV_OF = { flashcards: "practice", quiz: "practice", lesson: "learn" };

const shell = document.getElementById("app");
shell.innerHTML = `<header class="app-top"><a class="brand" href="#/" aria-label="Ursu, דף הבית"><img src="img/brand/logo_mark.svg" alt="" width="38" height="38"><span dir="ltr">Ursu</span></a><nav class="app-nav" aria-label="ניווט ראשי">${NAV.map(([r, i, t]) => `<a href="#/${r}" data-r="${r}">${icon(i)}<span>${t}</span></a>`).join("")}</nav><div class="top-r"><a class="chip pill" id="top-streak" href="#/profile" aria-label="רצף"></a><button class="icon-btn" id="theme-toggle" type="button"></button></div></header><main id="view" class="view" tabindex="-1"></main>`;
initThemeToggle(document.getElementById("theme-toggle"));
const view = document.getElementById("view");

function paintTop() {
  const s = store.get();
  const st = store.streak(s);
  const el = document.getElementById("top-streak");
  el.innerHTML = `${icon("flame")}<b>${st}</b>`;
  el.setAttribute("aria-label", `רצף של ${st} ימים`);
}
store.subscribe(paintTop);
paintTop();

let token = 0;
async function route() {
  const my = ++token;
  const h = location.hash.replace(/^#\/?/, "");
  if (h.includes("access_token=")) return; // sync.js handles it
  const [name = "", ...params] = h.split("/");
  const key = name in ROUTES ? name : "";
  const paintNav = (navKey) => document.querySelectorAll(".app-nav a").forEach((a) => {
    const on = a.dataset.r === navKey;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  paintNav(NAV_OF[key] || key);
  document.body.classList.remove("immersive");
  document.title = "Ursu | תרגול רומנית";
  view.innerHTML = `<div class="page center"><p class="note">רגע, טוענים...</p></div>`;
  try {
    const mod = await ROUTES[key]();
    if (my !== token) return;
    view.innerHTML = "";
    if (mod.navKey) { const nk = await mod.navKey(params.map(decodeURIComponent)); if (my !== token) return; if (nk) paintNav(nk); }
    if (mod.immersive) document.body.classList.add("immersive");
    await mod.render(view, params.map(decodeURIComponent));
    if (my !== token) return;
    const h1 = view.querySelector("h1");
    if (h1) h1.focus({ preventScroll: true }); else view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page center"><h1 tabindex="-1">משהו השתבש</h1><p>לא הצלחנו לטעון את העמוד. נסו לרענן.</p><a class="btn" href="#/">לדף הבית</a></div>`;
  }
}
window.addEventListener("hashchange", route);
sync.init();
registerOffline();
route();
if (!location.hash) history.replaceState(null, "", "#/");
