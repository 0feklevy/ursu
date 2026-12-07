// "מבחן": everything about the exam itself (not the language): countdown, readiness, guide, workshop, simulations, exam day.
import * as store from "../store.js";
import { loadCurriculum, loadWords, loadGuide, isExamLesson } from "../data.js";
import { esc, he, mix, fmt } from "../util.js";
import { readiness } from "../readiness.js";
import { checkAchievements } from "../achievements.js";
import { nextLesson, examCountdown, daysText } from "./dashboard.js";
import { unitsHtml } from "./learn.js";

// Guide text is data: no semicolons or maqaf in visible text.
const clean = (t) => String(t ?? "").replace(/;/g, ",").replace(/־/g, "-");
const safeUrl = (u) => (/^https:\/\//i.test(String(u)) ? String(u) : "");
const DAY_SEC = "u5s3"; // the section "יום הבחינה"

function guideHtml(topics, s) {
  const checked = s.profile.checklist || {};
  return topics.map((t, ti) => {
    const isList = /checklist/.test(t.id || "") || /checklist/.test(t.symbol || "");
    const bullets = (t.bullets_he || []).map((b, i) => {
      const key = `${t.id}:${i}`;
      return isList
        ? `<li class="chk-li"><label class="chk"><input type="checkbox" data-ck="${esc(key)}" ${checked[key] ? "checked" : ""}> <span>${he(clean(b))}</span></label></li>`
        : `<li>${he(clean(b))}</li>`;
    }).join("");
    const links = (t.links || []).map((l) => ({ ...l, url: safeUrl(l.url) })).filter((l) => l.url).map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${he(clean(l.title_he || l.url))}<span class="sr-only"> (נפתח בלשונית חדשה)</span></a></li>`).join("");
    return `<details class="gd card" id="g-${esc(t.id)}" ${ti === 0 ? "open" : ""}><summary><span class="gd-n" aria-hidden="true">${ti + 1}</span><b>${he(clean(t.title_he))}</b></summary>
      <div class="gd-b">${t.body_he ? `<p>${he(clean(t.body_he))}</p>` : ""}${bullets ? `<ul class="${isList ? "ck" : "bl"}">${bullets}</ul>` : ""}${isList ? `<p class="note ck-n" aria-live="polite"></p>` : ""}${links ? `<ul class="gl">${links}</ul>` : ""}</div></details>`;
  }).join("");
}

export async function render(root) {
  const [cur, W, guide] = await Promise.all([loadCurriculum(), loadWords(), loadGuide()]);
  draw();

  function draw() {
    const s = store.get();
    const examUnits = cur.units.filter((u) => u.sections.flatMap((x) => x.lessons).some(isExamLesson));
    const all = examUnits.flatMap((u) => u.sections.flatMap((x) => x.lessons));
    const done = all.filter((l) => s.lessons[l.id]?.done).length;
    const next = nextLesson(cur, "exam");
    const ex = examCountdown(s);
    const rd = readiness(s, { lessons: cur.lessons.length, words: W.list.length });
    // "יום הבחינה" gets its own accordion; the other exam units keep their order.
    const daySec = examUnits.flatMap((u) => u.sections).find((x) => x.id === DAY_SEC);
    const rest = examUnits.map((u) => ({ ...u, sections: u.sections.filter((x) => x !== daySec) })).filter((u) => u.sections.length);
    const dayUnit = daySec ? { id: "day", title_he: daySec.title_he || "יום הבחינה", subtitle_he: daySec.goal_he || "", sections: [{ ...daySec, title_he: "השיעורים", goal_he: "" }] } : null;
    const units = [...rest, ...(dayUnit ? [dayUnit] : [])];
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
    // Highlight the next lesson inside whichever accordion holds it.
    const html = unitsHtml(units, s, next && { ...next, _unit: units.find((u) => u.sections.some((x) => x.lessons.some((l) => l.id === next.id))) });

    root.innerHTML = `<div class="page exam-pg"><h1 tabindex="-1">מבחן</h1>
    <p class="lead">כל מה שקשור למבחן עצמו: מדריך, סדנה, סימולציות ויום הבחינה.</p>

    <section class="card ex-hero" aria-labelledby="ex-h">
      <div class="ex-cd">${ex === null ? `<h2 id="ex-h">מתי המבחן?</h2><p class="note">קבעו תאריך, ותראו כאן ספירה לאחור.</p>` : ex >= 0 ? `<h2 id="ex-h">עד המבחן</h2><p class="big-n">${ex === 0 ? "היום" : fmt(ex)}</p><p class="note">${ex === 0 ? "בהצלחה!" : ex === 1 ? "יום אחד, מחר" : "ימים"}</p>` : `<h2 id="ex-h">תאריך המבחן עבר</h2><p class="note">אפשר לבחור תאריך חדש.</p>`}</div>
      <div class="exam-f"><label for="ed">תאריך המבחן</label><input id="ed" type="date" class="inp" value="${esc(s.profile.examDate)}"><p class="note">${ex !== null && ex > 0 ? `זה ${daysText(ex)} מהיום. ` : ""}את המועד הרשמי בודקים באתר הגוף המארגן.</p></div>
    </section>

    <section class="card"><h2>התקדמות במסלול המבחן</h2>
      <div class="rd"><div class="rd-n"><b>${fmt(done)}/${fmt(all.length)}</b></div><div class="meter" role="progressbar" aria-label="שיעורי מבחן שהושלמו" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div></div>
      ${next ? `<p class="cont-t">${mix(next.title_he)}</p><p class="note">${mix(next._unit.title_he)} · ${mix(next._section.title_he)}</p><a class="btn" href="#/lesson/${next.id}">${done ? "להמשיך בסדנה" : "מתחילים בסדנה"}</a>` : all.length ? `<p>סיימתם את כל שיעורי המבחן. אפשר לחזור לכל שיעור.</p>` : ""}
    </section>

    <section class="card"><h2>הערכת מוכנות <span class="chip warn">הערכה בלבד</span></h2>
      <div class="rd"><div class="rd-n"><b>${rd.score}%</b></div><div class="meter" role="progressbar" aria-label="הערכת מוכנות" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${rd.score}"><i style="width:${rd.score}%"></i></div></div>
      <ul class="rd-parts">${rd.parts.map((p) => `<li><span>${p.he}</span><span class="meter sm"><i style="width:${Math.round(p.v * 100)}%"></i></span><b>${p.na ? "עוד אין נתונים" : Math.round(p.v * 100) + "%"}</b></li>`).join("")}</ul>
      <p class="note">זו הערכה פנימית שמבוססת רק על מה שתרגלתם באתר. היא לא ציון, לא תחזית לתוצאות המבחן, ואינה קשורה לגוף רשמי כלשהו.</p></section>

    ${guide.length ? `<section aria-labelledby="gd-h"><h2 id="gd-h" class="sec-h">המדריך למבחן</h2><p class="note">מבנה, ניקוד, הרשמה, אסטרטגיה לכל מיומנות ותוכנית ל-28 הימים האחרונים. הפרטים נקבעים בהודעת המועד הרשמית.</p><div class="gds">${guideHtml(guide, s)}</div></section>` : ""}

    ${units.length ? `<section aria-labelledby="ws-h"><h2 id="ws-h" class="sec-h">סדנה, סימולציות ויום הבחינה</h2><div class="units">${html}</div></section>` : ""}
    </div>`;
    wire();
  }

  function wire() {
    root.querySelector("#ed").addEventListener("change", (e) => { store.update((s) => { s.profile.examDate = e.target.value; }); checkAchievements(); draw(); root.querySelector("#ed")?.focus(); });
    const count = () => root.querySelectorAll(".ck").forEach((ul) => {
      const boxes = ul.querySelectorAll("input"), n = [...boxes].filter((b) => b.checked).length;
      const out = ul.parentElement.querySelector(".ck-n");
      if (out) out.textContent = `${fmt(n)} מתוך ${fmt(boxes.length)} סומנו`;
    });
    root.querySelectorAll("[data-ck]").forEach((b) => b.addEventListener("change", () => {
      store.update((s) => { (s.profile.checklist ||= {})[b.dataset.ck] = b.checked; }, { silent: true });
      count();
    }));
    count();
  }
}
