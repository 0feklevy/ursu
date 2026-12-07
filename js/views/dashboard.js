import * as store from "../store.js";
import { loadCurriculum, KIND_HE, isExamLesson } from "../data.js";
import { mix, fmt, daysBetween, esc } from "../util.js";
import { icon } from "../ui.js";
import { isDue } from "../srs.js";

/** The first lesson not done yet. scope: "course" (the language path), "exam" (workshop and simulations) or "all". */
export function nextLesson(cur, scope = "course") {
  const s = store.get();
  return cur.lessons.find((l) => (scope === "all" || (scope === "exam") === isExamLesson(l)) && !s.lessons[l.id]?.done && ((l.cards?.length || 0) + (l.exercises?.length || 0) > 0)) || null;
}
export function dueCount(s = store.get()) {
  const t = store.today();
  return Object.values(s.words).filter((c) => isDue(c, t)).length;
}
export function examCountdown(s = store.get()) {
  if (!s.profile.examDate) return null;
  return daysBetween(store.today(), s.profile.examDate);
}
export function daysText(n) {
  if (n === 0) return "היום";
  if (n === 1) return "מחר";
  if (n === 2) return "מחרתיים";
  return `${fmt(n)} ימים`;
}

export async function render(root) {
  const cur = await loadCurriculum();
  const s = store.get();
  const hr = new Date().getHours();
  const hello = hr >= 5 && hr < 11 ? "בוקר טוב" : hr >= 11 && hr < 17 ? "צהריים טובים" : hr >= 17 && hr < 21 ? "ערב טוב" : "לילה טוב";
  const name = s.profile.name.trim();
  const goal = s.profile.dailyGoal, xp = store.xpToday(s), st = store.streak(s);
  const reached = xp >= goal;
  const left = Math.max(0, goal - xp);
  const next = nextLesson(cur);
  const nextExam = nextLesson(cur, "exam");
  const due = dueCount(s);
  const ex = examCountdown(s);
  const lv = store.levelInfo(s.xp.total);
  const done = Object.values(s.lessons).filter((l) => l.done).length;
  const pose = reached ? "bear_cheer" : st >= 3 ? "bear_fire" : "bear_wave";
  const first = s.xp.total === 0 && !done;

  root.innerHTML = `<div class="page dash">
  <section class="hello card">
    <img class="bear" src="img/bear/${pose}.svg" alt="" width="150" height="150">
    <div>
      <h1 tabindex="-1">${hello}${name ? `, ${esc(name)}` : ""}</h1>
      <p class="lead">${first ? "יאללה, מתחילים. שיעור ראשון לוקח כמה דקות." : reached ? "היעד היומי הושלם. כל תרגול נוסף הוא בונוס." : st > 0 && xp === 0 ? "תרגול קטן היום ישמור על הרצף." : `עוד ${fmt(left)} נקודות ליעד היומי.`}</p>
    </div>
  </section>

  <section class="stats3" aria-label="סיכום">
    <div class="stat card"><span class="si flame">${icon("flame")}</span><b>${fmt(st)}</b><span>ימי רצף</span></div>
    <div class="stat card"><span class="si star">${icon("star")}</span><b>${fmt(s.xp.total)}</b><span>נקודות, רמה ${lv.level}</span></div>
    <div class="stat card"><span class="si book">${icon("book")}</span><b>${fmt(done)}</b><span>שיעורים הושלמו</span></div>
  </section>

  <section class="card goal">
    <div class="goal-head"><h2>היעד היומי</h2><span class="chip">${fmt(Math.min(xp, 9999))} מתוך ${fmt(goal)} נקודות</span></div>
    <div class="meter" role="progressbar" aria-label="התקדמות ליעד היומי" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(xp, goal)}"><i style="width:${Math.min(100, Math.round((xp / goal) * 100))}%"></i></div>
  </section>

  <div class="two">
    <section class="card cont">
      <h2>${done ? "להמשיך מאיפה שעצרתם" : "השיעור הראשון"}</h2>
      ${next ? `<p class="cont-t">${mix(next.title_he)}</p><p class="note">${mix(next._unit.title_he)} · ${mix(next._section.title_he)} · ${KIND_HE[next.kind] || "שיעור"}</p><a class="btn block" href="#/lesson/${next.id}">${done ? "להמשיך" : "מתחילים"}</a>` : `<p>סיימתם את כל שיעורי המסלול. ${nextExam ? "הצעד הבא הוא סדנת המבחן." : "אפשר לחזור לכל שיעור, ולתרגל מילים בכרטיסיות."}</p><a class="btn block" href="#/${nextExam ? "exam" : "learn"}">${nextExam ? "לסדנת המבחן" : "למסלול"}</a>`}
    </section>
    <section class="card rev">
      <h2>חזרות להיום</h2>
      ${Object.keys(s.words).length === 0 ? `<p>מילים שתלמדו בשיעורים יתווספו לכרטיסיות כאן. אפשר גם להוסיף מילים ידנית.</p><a class="btn block secondary" href="#/words">לרשימת המילים</a>` : due ? `<p class="cont-t">${fmt(due)} ${due === 1 ? "מילה מחכה" : "מילים מחכות"} לחזרה</p><a class="btn block good" href="#/flashcards">לכרטיסיות</a>` : `<p>אין חזרות כרגע. חזרו מחר, או תרגלו בחידון.</p><a class="btn block secondary" href="#/quiz">לחידון מהיר</a>`}
    </section>
  </div>

  <section class="card exam">
    ${ex === null ? `<h2>מתי המבחן?</h2><p>קבעו תאריך בעמוד המבחן, ותראו כאן ספירה לאחור.</p><a class="btn small secondary" href="#/exam">למבחן</a>` : ex >= 0 ? `<h2>עד המבחן</h2><p class="big-n">${ex === 0 ? "היום" : fmt(ex)}</p>${ex > 0 ? `<p class="note">${ex === 1 ? "יום אחד" : "ימים"} לפי התאריך שקבעתם</p>` : ""}<a class="btn small secondary" href="#/exam">לעמוד המבחן</a>` : `<h2>תאריך המבחן עבר</h2><p>אפשר לעדכן תאריך חדש בעמוד המבחן.</p><a class="btn small secondary" href="#/exam">למבחן</a>`}
  </section>
  </div>`;
}
