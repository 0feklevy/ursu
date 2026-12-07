import * as store from "../store.js";
import { loadWords, withCustom } from "../data.js";
import { ro, mix, fmt, shuffle, addDays } from "../util.js";
import { wordTile, audioBtn, icon } from "../ui.js";
import { GRADES, schedule, preview, newCard, isDue } from "../srs.js";
import { checkAchievements } from "../achievements.js";
import { sfx } from "../sfx.js";
import { daysText } from "./dashboard.js";

const SESSION = 20;

export async function render(root) {
  const s = store.get();
  const { list, byId } = withCustom(await loadWords(), s);
  const t = store.today();
  const mine = Object.entries(s.words);
  const due = mine.filter(([, c]) => isDue(c, t)).sort((a, b) => a[1].due.localeCompare(b[1].due));

  if (!mine.length) {
    root.innerHTML = `<div class="page center"><img class="bear" src="img/bear/bear_read.svg" alt="" width="170" height="170"><h1 tabindex="-1">כרטיסיות</h1><p class="lead">עוד אין כאן מילים. מילים נכנסות אחרי שמסיימים שיעור, ואפשר גם להתחיל עם כמה מילים בסיסיות.</p><div class="row2"><button class="btn good" id="seed">להוסיף 10 מילים בסיסיות</button><a class="btn secondary" href="#/learn">למסלול</a></div></div>`;
    root.querySelector("#seed").onclick = () => {
      const pool = list.filter((w) => w.level === "A1" && w.pos !== "phrase").sort((a, b) => !!b.img - !!a.img).slice(0, 10);
      store.update((st) => pool.forEach((w) => (st.words[w.id] ||= newCard())));
      checkAchievements(); render(root);
    };
    return;
  }
  if (!due.length) {
    const nextDue = mine.map(([, c]) => c.due).sort()[0];
    root.innerHTML = `<div class="page center"><img class="bear" src="img/bear/bear_happy.svg" alt="" width="170" height="170"><h1 tabindex="-1">אין חזרות כרגע</h1><p class="lead">החזרה הבאה: ${daysText(Math.max(0, Math.round((new Date(nextDue) - new Date(t)) / 864e5)))}. אפשר לתרגל עכשיו בכל זאת.</p><div class="row2"><button class="btn" id="extra">לתרגל ${Math.min(10, mine.length)} מילים בכל זאת</button><a class="btn secondary" href="#/quiz">לחידון מהיר</a></div></div>`;
    root.querySelector("#extra").onclick = () => session(root, shuffle(mine).slice(0, 10), byId);
    return;
  }
  const first = due.slice(0, SESSION);
  root.innerHTML = `<div class="page center"><img class="bear" src="img/bear/bear_teach.svg" alt="" width="170" height="170"><h1 tabindex="-1">כרטיסיות</h1><p class="lead">${fmt(due.length)} ${due.length === 1 ? "מילה מחכה" : "מילים מחכות"} לחזרה. בכל סבב ${fmt(Math.min(SESSION, due.length))} כרטיסיות.</p><button class="btn good" id="go">מתחילים</button></div>`;
  root.querySelector("#go").onclick = () => session(root, first, byId);
}

function session(root, entries, byId) {
  document.body.classList.add("immersive");
  const queue = entries.map(([id]) => id).filter((id) => byId.has(id));
  let total = queue.length, done = 0, again = 0, flipped = false, good = 0;
  const seenAgain = new Set();

  function card() {
    if (!queue.length) return finish();
    const id = queue[0], w = byId.get(id), c = store.get().words[id];
    flipped = false;
    root.innerHTML = `<div class="run fc"><header class="run-top"><button class="icon-btn" data-x aria-label="סיום הסבב">${icon("close")}</button><div class="prog" role="progressbar" aria-label="התקדמות הסבב" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${Math.round((done / total) * 100)}%"></i></div><span class="run-count" aria-hidden="true">${done}/${total}</span></header>
    <div class="run-body"><div class="ex center"><button type="button" class="flip" id="flip" aria-live="polite">
      <span class="face front">${wordTile(w, "lg")}<span class="ro-big" dir="ltr" lang="ro">${esc2(w.ro)}</span><span class="hint">לחצו כדי לראות את התרגום</span></span>
      <span class="face back" hidden><span class="he-big">${mix(w.he)}</span><span class="ro-sm" dir="ltr" lang="ro">${esc2(w.ro)}</span>${fcForms(w)}${w.ex_ro ? `<span class="fc-ex"><span dir="ltr" lang="ro">${esc2(w.ex_ro)}</span><span>${mix(w.ex_he || "")}</span></span>` : ""}</span></button>
      <p class="fc-audio">${audioBtn(w.ro, "השמעת המילה")}</p></div></div>
    <footer class="run-foot"><button class="btn block" id="show">הצגת התשובה</button><div class="grades" hidden>${GRADES.map((g) => `<button class="btn grade ${g.cls}" data-g="${g.id}"><span>${g.he}</span><small>${preview(c, g.id)}</small></button>`).join("")}</div></footer></div>`;
    const flip = () => {
      if (flipped) return; flipped = true;
      sfx("flip");
      root.querySelector(".front").hidden = true; root.querySelector(".back").hidden = false;
      root.querySelector("#show").hidden = true; root.querySelector(".grades").hidden = false;
      root.querySelector(".grades .g2").focus({ preventScroll: true });
    };
    root.querySelector("#flip").onclick = flip; root.querySelector("#show").onclick = flip;
    root.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => grade(+b.dataset.g)));
    root.querySelector("[data-x]").onclick = () => finish(true);
    root.onkeydown = (e) => {
      if (e.key === " " && !flipped) { e.preventDefault(); flip(); }
      else if (flipped && /^[1-4]$/.test(e.key)) grade(+e.key - 1);
    };
  }
  function grade(g) {
    const id = queue.shift();
    store.update((s) => { s.words[id] = schedule(s.words[id], g); }, { silent: true });
    store.award({ xp: g >= 2 ? 1 : 0, reviews: 1 });
    sfx(g >= 2 ? "tick" : "tap");
    if (g === 0) { again++; queue.push(id); total = Math.max(total, done + queue.length + 1); } else { done++; good++; }
    card();
  }
  function finish(early) {
    root.onkeydown = null;
    if (!early && good) sfx("complete");
    checkAchievements();
    const s = store.get(), t = store.today();
    const left = Object.values(s.words).filter((c) => isDue(c, t)).length;
    root.innerHTML = `<div class="page center"><img class="bear" src="img/bear/${early ? "bear_wave" : "bear_cheer"}.svg" alt="" width="180" height="180"><h1 tabindex="-1">${early ? "עצרנו כאן" : "סיימתם את הסבב!"}</h1><p class="lead">${fmt(good)} כרטיסיות עברו הלאה, ${fmt(again)} ${again === 1 ? "חזרה" : "חזרו"} לתור.</p><p class="note">${left ? `נשארו עוד ${fmt(left)} מילים לחזרה.` : "אין עוד חזרות להיום."}</p><div class="row2">${left ? `<a class="btn good" href="#/flashcards" id="again">סבב נוסף</a>` : ""}<a class="btn secondary" href="#/">לדף הבית</a></div></div>`;
    root.querySelector("#again")?.addEventListener("click", (e) => { e.preventDefault(); render(root); });
    root.querySelector("h1").focus({ preventScroll: true });
  }
  card();
}
const esc2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function fcForms(w) {
  if (w.pos === "adj" && w.forms) return `<span class="fc-forms" dir="ltr" lang="ro">${esc2(w.forms.join(" · "))}</span>`;
  if (w.pos === "noun" && (w.plural || w.def)) return `<span class="fc-forms" dir="ltr" lang="ro">${esc2([w.def, w.plural].filter(Boolean).join(" · "))}</span>`;
  if (w.pos === "verb" && w.present) return `<span class="fc-forms" dir="ltr" lang="ro">${esc2(w.present.slice(0, 3).join(" · "))}</span>`;
  return "";
}
