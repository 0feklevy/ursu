import * as store from "../store.js";
import { loadCurriculum, loadWords, KIND_HE } from "../data.js";
import { runExercises, SUPPORTED } from "../exercise.js";
import { esc, ro, he, mix, fmt } from "../util.js";
import { icon, audioBtn, roWithAudio, wordTile } from "../ui.js";
import { newCard } from "../srs.js";
import { checkAchievements } from "../achievements.js";

export const immersive = true;

export async function render(root, [id]) {
  const [cur, W] = await Promise.all([loadCurriculum(), loadWords()]);
  const lesson = cur.byId.get(id);
  if (!lesson) { root.innerHTML = `<div class="page"><h1 tabindex="-1">השיעור לא נמצא</h1><a class="btn" href="#/learn">חזרה למסלול</a></div>`; return; }
  const cards = lesson.cards || [];
  const words = (lesson.word_ids || []).map((w) => W.byId.get(w)).filter(Boolean);
  const exercises = (lesson.exercises || []).filter((e) => SUPPORTED.has(e.type));
  const pages = cards.map((c, i) => ({ kind: "card", c, i }));
  if (words.length) pages.push({ kind: "words" });
  let p = 0, runner = null;
  const exit = () => { runner?.stop(); location.hash = "#/learn"; };

  function intro() {
    const pg = pages[p];
    const last = p === pages.length - 1;
    let body = "";
    if (pg.kind === "card") {
      const c = pg.c;
      body = `<h1 tabindex="-1" class="card-title">${mix(c.title_he)}</h1><div class="prose">${paragraphs(c.body_he)}</div>${(c.examples || []).length ? `<ul class="examples">${c.examples.map((e) => `<li><span class="ro-line">${ro(e.ro)}${audioBtn(e.ro)}</span><span class="ex-he">${mix(e.he)}</span></li>`).join("")}</ul>` : ""}${c.table ? table(c.table) : ""}`;
    } else {
      body = `<h1 tabindex="-1" class="card-title">המילים בשיעור</h1><p class="note">הן יתווספו לכרטיסיות כשתסיימו את השיעור.</p><ul class="wlist">${words.slice(0, 16).map((w) => `<li>${wordTile(w, "sm")}<span class="wl-ro">${roWithAudio(w.ro)}</span><span class="wl-he">${mix(w.he)}</span></li>`).join("")}</ul>${words.length > 16 ? `<p class="note">ועוד ${words.length - 16} מילים.</p>` : ""}`;
    }
    root.innerHTML = `<div class="run intro"><header class="run-top"><button type="button" class="icon-btn" data-exit aria-label="יציאה">${icon("close")}</button><div class="prog" role="progressbar" aria-label="כרטיסי הסבר" aria-valuemin="1" aria-valuemax="${pages.length}" aria-valuenow="${p + 1}"><i style="width:${Math.round(((p + 1) / pages.length) * 100)}%"></i></div><span class="run-count" aria-hidden="true">${p + 1}/${pages.length}</span></header><div class="run-body"><div class="ex">${body}</div></div><footer class="run-foot" data-state="idle"><div class="row2">${p > 0 ? `<button class="btn secondary" data-prev>הקודם</button>` : ""}<button class="btn ${last ? "good" : ""}" data-next>${last ? (exercises.length ? "לתרגילים" : "סיום") : "הבא"}</button></div></footer></div>`;
    root.querySelector("[data-exit]").onclick = exit;
    root.querySelector("[data-prev]")?.addEventListener("click", () => { p--; intro(); });
    root.querySelector("[data-next]").onclick = () => { if (last) practice(); else { p++; intro(); } };
    root.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  let gained = 0;
  function practice() {
    if (!exercises.length) return done({ total: 0, firstTotal: 0, firstOk: 0 });
    runner = runExercises(root, exercises, {
      onResult: ({ ex, ok, first, uncounted }) => {
        if (uncounted) return;
        store.award({ xp: first && ok ? 1 : 0, answers: first ? 1 : 0, correct: first && ok ? 1 : 0 });
        if (first && ok) gained++;
      },
      onFinish: done,
      onExit: exit,
    });
  }

  function done(r) {
    const pct = r.firstTotal ? Math.round((r.firstOk / r.firstTotal) * 100) : 100;
    const firstTime = !store.get().lessons[lesson.id]?.done;
    const bonus = firstTime ? 8 + (pct === 100 ? 2 : 0) : 3;
    let added = 0;
    store.award({ xp: bonus, lessons: 1 });
    store.update((s) => {
      const L = (s.lessons[lesson.id] ||= { done: false, best: 0, count: 0, at: "" });
      L.done = true; L.best = Math.max(L.best, pct); L.count++; L.at = store.today();
      for (const w of words) if (!s.words[w.id]) { s.words[w.id] = newCard(); added++; }
    });
    checkAchievements();
    const nextL = cur.lessons.find((l) => !store.get().lessons[l.id]?.done && l.id !== lesson.id && (l.exercises?.length || l.cards?.length));
    const total = gained + bonus;
    root.innerHTML = `<div class="run done"><div class="run-body"><div class="ex center"><img class="bear" src="img/bear/${pct >= 80 ? "bear_cheer" : "bear_happy"}.svg" alt="" width="200" height="200"><h1 tabindex="-1">${pct >= 80 ? "סיימתם את השיעור!" : "השיעור הושלם"}</h1><p class="lead">${mix(lesson.title_he)}</p><div class="sum"><div class="stat"><b>+${fmt(total)}</b><span>נקודות</span></div><div class="stat"><b>${r.firstTotal ? pct + "%" : "-"}</b><span>דיוק</span></div><div class="stat"><b>${added}</b><span>מילים חדשות בכרטיסיות</span></div></div>${pct < 70 && r.firstTotal ? `<p class="note">כדאי לחזור על השיעור פעם נוספת. שאלות שטעיתם בהן חוזרות בהמשך.</p>` : ""}</div></div><footer class="run-foot"><div class="row2">${nextL ? `<a class="btn good" href="#/lesson/${nextL.id}">לשיעור הבא</a>` : ""}<a class="btn secondary" href="#/learn">למסלול</a></div></footer></div>`;
    root.querySelector("h1").focus({ preventScroll: true });
  }

  if (pages.length) intro(); else practice();
}

function paragraphs(t) {
  return String(t || "").split(/\n{2,}|\n/).filter(Boolean).map((x) => `<p>${mix(x)}</p>`).join("");
}
function table(t) {
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${t.headers.map((h) => `<th scope="col">${mix(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${mix(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
