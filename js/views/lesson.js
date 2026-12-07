import * as store from "../store.js";
import { loadCurriculum, loadWords, isExamLesson } from "../data.js";
import { runExercises, SUPPORTED, promptOf } from "../exercise.js";
import { esc, ro, he, mix, fmt } from "../util.js";
import { icon, audioBtn, roWithAudio, wordTile } from "../ui.js";
import { newCard } from "../srs.js";
import { checkAchievements } from "../achievements.js";
import { sfx } from "../sfx.js";
import { bearSrc } from "../bear.js";
import { speakingOn, speechSupported } from "../speech.js";
import { nextLesson } from "./dashboard.js";

export const immersive = true;

/** Exam lessons (workshop, simulations, exam day) belong to the exam section, not the path. */
export async function navKey([id]) {
  const cur = await loadCurriculum();
  const l = cur.byId.get(id);
  return l && isExamLesson(l) ? "exam" : "learn";
}

/** A short example sentence from the lesson, for the generated speaking step. */
function pickSentence(lesson) {
  const pool = [...(lesson.sentences || []), ...(lesson.cards || []).flatMap((c) => c.examples || [])].filter((x) => x && typeof x.ro === "string");
  const n = (x) => x.ro.trim().split(/\s+/).length;
  return pool.find((x) => n(x) >= 3 && n(x) <= 9) || pool.find((x) => n(x) >= 2) || null;
}
const mmss = (ms) => { const t = Math.max(1, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

export async function render(root, [id]) {
  const [cur, W] = await Promise.all([loadCurriculum(), loadWords()]);
  const lesson = cur.byId.get(id);
  if (!lesson) { root.innerHTML = `<div class="page"><h1 tabindex="-1">השיעור לא נמצא</h1><a class="btn" href="#/learn">חזרה למסלול</a></div>`; return; }
  const exam = isExamLesson(lesson);
  const backHref = exam ? "#/exam" : "#/learn";
  const cards = lesson.cards || [];
  const words = (lesson.word_ids || []).map((w) => W.byId.get(w)).filter(Boolean);
  const exercises = (lesson.exercises || []).filter((e) => SUPPORTED.has(e.type));
  if (speakingOn() && speechSupported() && !exercises.some((e) => e.type === "speak")) {
    const sent = pickSentence(lesson);
    if (sent) exercises.push({ type: "speak", ro: sent.ro, he: sent.he || "", id: `${lesson.id}_spk`, generated: true });
  }
  const pages = cards.map((c, i) => ({ kind: "card", c, i }));
  if (words.length) pages.push({ kind: "words" });
  let p = 0, runner = null;
  const t0 = Date.now();
  const before = { level: store.levelInfo(store.get().xp.total).level, streak: store.streak() };
  const exit = () => { runner?.stop(); location.hash = backHref; };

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
  const mistakes = [];
  function practice() {
    if (!exercises.length) return done({ total: 0, firstTotal: 0, firstOk: 0 });
    runner = runExercises(root, exercises, {
      startLine: exam ? "בואו נתרגל את המבחן." : "יאללה, מתחילים!",
      onResult: ({ ex, ok, first, uncounted, correct, note }) => {
        if (uncounted) return;
        store.award({ xp: first && ok ? 1 : 0, answers: first ? 1 : 0, correct: first && ok ? 1 : 0 });
        if (first && ok) gained++;
        if (first && !ok && !mistakes.some((m) => m.ex === ex)) mistakes.push({ ex, correct, note });
      },
      onFinish: done,
      onExit: exit,
    });
  }

  function done(r) {
    const pct = r.firstTotal ? Math.round((r.firstOk / r.firstTotal) * 100) : 100;
    const firstTime = !store.get().lessons[lesson.id]?.done;
    const bonus = firstTime ? 8 + (pct === 100 ? 2 : 0) : 3;
    const learned = words.filter((w) => !store.get().words[w.id]);
    store.award({ xp: bonus, lessons: 1 });
    store.update((s) => {
      const L = (s.lessons[lesson.id] ||= { done: false, best: 0, count: 0, at: "" });
      L.done = true; L.best = Math.max(L.best, pct); L.count++; L.at = store.today();
      for (const w of words) if (!s.words[w.id]) s.words[w.id] = newCard();
    });
    checkAchievements();
    const after = { level: store.levelInfo(store.get().xp.total).level, streak: store.streak() };
    const leveled = after.level > before.level, streaked = after.streak > before.streak;
    if (leveled || streaked) setTimeout(() => sfx(leveled ? "levelup" : "streak"), 900);
    const nextL = nextLesson(cur, exam ? "exam" : "course") || nextLesson(cur, exam ? "course" : "exam");
    const target = nextL ? `#/lesson/${nextL.id}` : backHref;
    const total = gained + bonus;
    const rule = keyRule(cards);

    root.innerHTML = `<div class="run done sum-pg"><header class="run-top"><span class="sp"></span><button type="button" class="btn small secondary" data-skip>דלגו על הסיכום</button></header>
    <div class="run-body"><div class="ex">
      <div class="sum-h"><img class="bear" src="${pct >= 80 ? bearSrc("cheer") : "img/bear/bear_happy.svg"}" alt="" width="132" height="132"><div><h1 tabindex="-1">${pct >= 80 ? "סיימתם את השיעור!" : "השיעור הושלם"}</h1><p class="lead">${mix(lesson.title_he)}</p></div></div>
      <div class="sum"><div class="stat"><b>+${fmt(total)}</b><span>נקודות</span></div><div class="stat"><b>${r.firstTotal ? pct + "%" : "-"}</b><span>דיוק</span></div><div class="stat"><b dir="ltr">${mmss(Date.now() - t0)}</b><span>זמן</span></div></div>
      ${leveled ? `<p class="chip sun sum-chip">עליתם לרמה ${after.level}</p>` : ""}${streaked ? `<p class="chip sun sum-chip">רצף של ${fmt(after.streak)} ${after.streak === 1 ? "יום" : "ימים"}</p>` : ""}
      ${learned.length ? `<section class="sm-sec" aria-labelledby="s-w"><h2 id="s-w">מילים חדשות (${fmt(learned.length)})</h2><ul class="wlist">${learned.slice(0, 12).map((w) => `<li>${wordTile(w, "sm")}<span class="wl-ro">${roWithAudio(w.ro)}</span><span class="wl-he">${mix(w.he)}</span></li>`).join("")}</ul>${learned.length > 12 ? `<p class="note">ועוד ${learned.length - 12} מילים שנוספו לכרטיסיות.</p>` : `<p class="note">המילים נוספו לכרטיסיות.</p>`}</section>` : ""}
      ${rule ? `<section class="sm-sec" aria-labelledby="s-r"><h2 id="s-r">הכלל החשוב</h2><div class="rule card"><h3>${mix(rule.title)}</h3><p>${mix(rule.text)}</p>${rule.examples.length ? `<ul class="examples">${rule.examples.map((e) => `<li><span class="ro-line">${ro(e.ro)}${audioBtn(e.ro)}</span><span class="ex-he">${mix(e.he || "")}</span></li>`).join("")}</ul>` : ""}</div></section>` : ""}
      <section class="sm-sec" aria-labelledby="s-m"><h2 id="s-m">${mistakes.length ? "טעויות והתשובות הנכונות" : "בלי טעויות"}</h2>${mistakes.length ? `<ul class="miss">${mistakes.map((m) => `<li><span class="m-q">${promptOf(m.ex)}</span>${m.correct ? `<span class="m-a"><b>התשובה הנכונה:</b> ${m.correct}</span>` : ""}${m.note ? `<span class="note">${esc(m.note)}</span>` : ""}</li>`).join("")}</ul>` : `<p class="note">${r.firstTotal ? "כל התשובות הראשונות היו נכונות." : "בשיעור הזה לא היו שאלות."}</p>`}</section>
      ${pct < 70 && r.firstTotal ? `<p class="note">כדאי לחזור על השיעור פעם נוספת. שאלות שטעיתם בהן חוזרות בהמשך.</p>` : ""}
    </div></div>
    <footer class="run-foot"><div class="row2">${nextL ? `<a class="btn good" href="${target}">${exam === isExamLesson(nextL) ? "לשיעור הבא" : "לשיעור הבא במסלול אחר"}</a>` : ""}<a class="btn secondary" href="${backHref}">${exam ? "לעמוד המבחן" : "למסלול"}</a></div></footer></div>`;
    root.querySelector("[data-skip]").onclick = () => { location.hash = target; };
    root.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  if (pages.length) intro(); else practice();
}

/** The lesson's main rule: the first teach card, its first paragraph and a couple of examples. */
function keyRule(cards) {
  const c = cards.find((x) => x && x.title_he && x.body_he);
  if (!c) return null;
  const first = String(c.body_he).split(/\n+/).filter(Boolean)[0] || "";
  let text = first;
  if (text.length > 260) { const cut = text.slice(0, 260), i = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? ")); text = i > 80 ? cut.slice(0, i + 1) : cut.replace(/\s\S*$/, "") + "..."; }
  return { title: c.title_he, text, examples: (c.examples || []).slice(0, 2) };
}

function paragraphs(t) {
  return String(t || "").split(/\n{2,}|\n/).filter(Boolean).map((x) => `<p>${mix(x)}</p>`).join("");
}
function table(t) {
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${t.headers.map((h) => `<th scope="col">${mix(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${mix(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
