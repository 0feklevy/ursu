import { soundOn, setSound, sfx, vibeOn, setVibe, vibeSupported, buzz } from "../sfx.js";
import { speakingOn, setSpeaking, speechSupported } from "../speech.js";
import { readiness } from "../readiness.js";
import * as store from "../store.js";
import * as sync from "../sync.js";
import { loadWords, loadCurriculum } from "../data.js";
import { ACHIEVEMENTS } from "../achievements.js";
import { checkAchievements } from "../achievements.js";
import { esc, fmt, dayKey, addDays, parseDay } from "../util.js";
import { icon, toast, confirmDialog } from "../ui.js";
import { examCountdown, daysText } from "./dashboard.js";
import * as offline from "../offline.js";

export { readiness };
export const AVATARS = ["bear_wave", "bear_happy", "bear_cheer", "bear_honey", "bear_read", "bear_think", "bear_teach", "bear_write", "bear_listen", "bear_speak", "bear_fire", "bear_trophy", "bear_diploma", "bear_point", "bear_sleep"];
const AV_NAME = { bear_wave: "מנופף", bear_happy: "שמח", bear_cheer: "מריע", bear_honey: "עם דבש", bear_read: "קורא", bear_think: "חושב", bear_teach: "מלמד", bear_write: "כותב", bear_listen: "מקשיב", bear_speak: "מדבר", bear_fire: "בלהבות", bear_trophy: "עם גביע", bear_diploma: "עם תעודה", bear_point: "מצביע", bear_sleep: "ישן", bear_head: "ראש" };

function heatmap(s) {
  const goal = s.profile.dailyGoal, t = store.today();
  const dow = parseDay(t).getDay(); // 0 = Sunday
  const start = addDays(t, -(dow + 7 * 11)); // Sunday, 12 weeks window
  let cells = "";
  for (let i = 0; i < 84; i++) {
    const k = addDays(start, i);
    if (k > t) { cells += `<i class="fut" aria-hidden="true"></i>`; continue; }
    const xp = s.days[k]?.xp || 0;
    const lv = xp <= 0 ? 0 : xp < goal / 2 ? 1 : xp < goal ? 2 : xp < goal * 2 ? 3 : 4;
    cells += `<i class="l${lv}" title="${k}: ${xp} נקודות"></i>`;
  }
  const active = Object.entries(s.days).filter(([k, d]) => k >= start && d.xp > 0).length;
  return `<div class="hm2" role="img" aria-label="מפת פעילות של 12 שבועות. ${active} ימי תרגול מתוך 84">${cells}</div><p class="note hm-legend">פחות <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> יותר</p>`;
}

export async function render(root) {
  const [cur, W] = await Promise.all([loadCurriculum(), loadWords()]);
  draw();
  function draw() {
    const s = store.get();
    const lv = store.levelInfo(s.xp.total);
    const acc = store.accuracy(s);
    const ex = examCountdown(s);
    const st = store.streak(s);
    const got = ACHIEVEMENTS.map((a) => ({ ...a, on: !!s.achievements[a.id] }));
    const ss = sync.getStatus();
    root.innerHTML = `<div class="page prof"><h1 tabindex="-1">הפרופיל שלי</h1>
    <section class="card id">
      <img class="avatar bear" src="img/bear/${esc(s.profile.avatar)}.svg" alt="" width="110" height="110">
      <div class="id-f"><label for="nm">שם (אופציונלי)</label><input id="nm" class="inp" maxlength="24" value="${esc(s.profile.name)}" autocomplete="nickname" placeholder="איך לקרוא לך?"></div>
    </section>

    <section class="card"><h2>הדוב שלי</h2><div class="avatars" role="radiogroup" aria-label="בחירת דוב">${AVATARS.map((a) => `<button type="button" class="av ${a === s.profile.avatar ? "sel" : ""}" role="radio" aria-checked="${a === s.profile.avatar}" aria-label="${AV_NAME[a]}" data-av="${a}"><img src="img/bear/${a}.svg" alt="" width="64" height="64" loading="lazy"></button>`).join("")}</div></section>

    <section class="stats-grid">
      <div class="stat card"><b>${fmt(st)}</b><span>רצף נוכחי (ימים)</span></div>
      <div class="stat card"><b>${fmt(Math.max(s.best, st))}</b><span>הרצף הטוב ביותר</span></div>
      <div class="stat card"><b>${fmt(s.xp.total)}</b><span>נקודות בסך הכול</span></div>
      <div class="stat card"><b>${acc === null ? "-" : acc + "%"}</b><span>דיוק</span></div>
      <div class="stat card"><b>${fmt(store.wordsLearned(s))}</b><span>מילים בכרטיסיות</span></div>
      <div class="stat card"><b>${fmt(Object.values(s.lessons).filter((l) => l.done).length)}</b><span>שיעורים הושלמו</span></div>
    </section>

    <section class="card"><h2>רמה ${lv.level}</h2><div class="meter" role="progressbar" aria-label="התקדמות לרמה הבאה" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${lv.pct}"><i style="width:${lv.pct}%"></i></div><p class="note">${fmt(s.xp.total - lv.from)} מתוך ${fmt(lv.to - lv.from)} נקודות לרמה ${lv.level + 1}</p></section>

    <section class="card"><h2>יעד יומי</h2><div class="goals" role="radiogroup" aria-label="יעד יומי בנקודות">${[10, 20, 30, 50].map((g) => `<button type="button" class="goal-b ${g === s.profile.dailyGoal ? "sel" : ""}" role="radio" aria-checked="${g === s.profile.dailyGoal}" data-goal="${g}"><b>${g}</b><span>נקודות</span></button>`).join("")}</div><p class="note">שיעור אחד נותן בערך 15 עד 25 נקודות.</p></section>

    <section class="card"><h2>המבחן</h2><p class="note">${ex === null ? "לא נקבע תאריך מבחן." : ex >= 0 ? `${ex === 0 ? "המבחן היום" : `עוד ${daysText(ex)} למבחן`}.` : "התאריך שנקבע עבר."} את התאריך, המדריך והערכת המוכנות מוצאים בעמוד המבחן.</p><a class="btn small secondary" href="#/exam">לעמוד המבחן</a></section>

    <section class="card"><h2>פעילות ב-12 השבועות האחרונים</h2>${heatmap(s)}</section>

    <section class="card"><h2>הישגים</h2><ul class="ach">${got.map((a) => `<li class="${a.on ? "on" : ""}"><span class="a-i">${icon(a.on ? "star" : "lock")}</span><span><b>${a.he}</b><small>${a.desc}</small></span></li>`).join("")}</ul></section>

    ${sync.enabled ? `<section class="card"><h2>סנכרון בענן</h2>${ss.signedIn ? `<p>מחוברים כ-<span dir="ltr">${esc(ss.email)}</span>. ${ss.status === "syncing" ? "מסנכרן..." : ss.status === "ok" ? "הסנכרון האחרון הצליח." : ss.status === "error" ? "הסנכרון נכשל, נסו שוב." : ""}</p><div class="row2"><button class="btn small" id="syncnow">סנכרון עכשיו</button><button class="btn small secondary" id="signout">התנתקות</button></div>` : `<p class="note">אפשר לשמור את ההתקדמות בענן ולהמשיך ממכשיר אחר. נשלח אליכם קישור כניסה לאימייל.</p><form id="signin" class="row2"><label class="sr-only" for="em">אימייל</label><input id="em" class="inp" type="email" dir="ltr" required placeholder="name@example.com" autocomplete="email"><button class="btn small">שליחת קישור</button></form>`}</section>` : ""}

    <section class="card"><h2>צלילים, רטט ודיבור</h2><div class="switches">
      <label class="switch-row"><input type="checkbox" id="snd" ${soundOn() ? "checked" : ""}> <span>צלילי משוב (תשובה נכונה, טעות, סיום שיעור)</span></label>
      <label class="switch-row"><input type="checkbox" id="vib" ${vibeOn() ? "checked" : ""} ${vibeSupported() ? "" : "disabled"}> <span>רטט${vibeSupported() ? " (קצר על תשובה נכונה, כפול על טעות)" : ""}</span></label>
      ${vibeSupported() ? "" : `<p class="note">המכשיר או הדפדפן הזה לא תומכים ברטט מהאתר.</p>`}
      <label class="switch-row"><input type="checkbox" id="spk" ${speakingOn() ? "checked" : ""}> <span>תרגילי דיבור עם מיקרופון</span></label>
      ${speechSupported() ? `<p class="note">האתר מקשיב דרך זיהוי הדיבור של הדפדפן ובודק אם אמרתם את המשפט. אין שמירה של הקלטות באתר.</p>` : `<p class="note">הדפדפן הזה לא תומך בזיהוי דיבור (למשל Firefox), ולכן תרגילי הדיבור מדולגים בלי פגיעה בנקודות.</p>`}</div></section>
    ${offline.supported() ? `<section class="card" id="offc"><h2>שימוש בלי אינטרנט</h2><p class="note" id="off-st" aria-live="polite">בודקים מה שמור בדפדפן…</p><div class="meter sm" id="off-m" hidden role="progressbar" aria-label="התקדמות השמירה" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i style="width:0%"></i></div><div class="row2"><button class="btn small" id="off-site">שמירת האתר</button><button class="btn small secondary" id="off-aud">שמירת ההקלטות</button><button class="btn small secondary" id="off-clr">מחיקת השמירה</button></div><p class="note">אחרי השמירה אפשר לתרגל גם בלי חיבור. ההקלטות תופסות כ-<bdi dir="ltr">95 MB</bdi>, ולכן כדאי לשמור אותן בוויפיי. גם כל הקלטה שכבר השמעתם נשמרת לבד.</p></section>` : ""}
    <section class="card"><h2>הנתונים שלי</h2><p class="note">ההתקדמות שמורה בדפדפן הזה בלבד. כדאי לייצא עותק מדי פעם, ואפשר לייבא אותו בדפדפן אחר.</p><div class="row2"><button class="btn small" id="exp">ייצוא התקדמות</button><button class="btn small secondary" id="imp">ייבוא התקדמות</button><input type="file" id="file" accept="application/json,.json" hidden><button class="btn small secondary danger" id="rst">איפוס הכול</button></div></section>

    <section class="card disc"><p class="note">Ursu הוא פרויקט עצמאי ואינו קשור ל-ILR. מבנה המבחן ומועדיו נקבעים על ידי הגוף המארגן, ויש לבדוק אותם באתר הרשמי.</p></section>
    </div>`;
    wire();
  }

  function wire() {
    const $ = (x) => root.querySelector(x);
    $("#nm").addEventListener("change", (e) => store.update((s) => { s.profile.name = e.target.value.trim().slice(0, 24); }));
    root.querySelectorAll("[data-av]").forEach((b) => (b.onclick = () => { store.update((s) => { s.profile.avatar = b.dataset.av; }); document.dispatchEvent(new Event("hai:avatar")); draw(); root.querySelector(`[data-av="${b.dataset.av}"]`)?.focus(); }));
    root.querySelectorAll("[data-goal]").forEach((b) => (b.onclick = () => { store.update((s) => { s.profile.dailyGoal = +b.dataset.goal; }); draw(); root.querySelector(`[data-goal="${b.dataset.goal}"]`)?.focus(); }));
    $("#snd").onchange = (e) => { setSound(e.target.checked); if (e.target.checked) sfx("correct"); };
    $("#vib").onchange = (e) => { setVibe(e.target.checked); if (e.target.checked) buzz("correct"); };
    $("#spk").onchange = (e) => setSpeaking(e.target.checked);
    $("#exp").onclick = () => {
      const blob = new Blob([store.exportJSON()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `hai-progress-${dayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast("הקובץ נשמר", "good");
    };
    $("#imp").onclick = () => $("#file").click();
    $("#file").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const text = await f.text();
        const data = store.parseImport(text);
        if (!(await confirmDialog("הייבוא יחליף את ההתקדמות שבדפדפן הזה. להמשיך?", { ok: "לייבא", cancel: "ביטול" }))) { e.target.value = ""; return; }
        store.replace(data);
        toast("ההתקדמות יובאה", "good"); draw();
      } catch (err) { toast("הקובץ לא תקין, ולכן לא יובא", "warn"); }
      e.target.value = "";
    });
    $("#rst").onclick = async () => {
      if (await confirmDialog("למחוק את כל ההתקדמות והפרופיל בדפדפן הזה? אי אפשר לבטל.", { ok: "למחוק הכול", cancel: "ביטול", danger: true })) { store.reset(); toast("ההתקדמות אופסה"); draw(); }
    };
    $("#signin")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try { await sync.signIn($("#em").value.trim()); toast("שלחנו קישור כניסה לאימייל", "good"); } catch (err) { toast("השליחה נכשלה", "warn"); }
    });
    $("#syncnow")?.addEventListener("click", () => sync.syncNow().then(draw));
    $("#signout")?.addEventListener("click", () => { sync.signOut(); draw(); });
    if (offline.supported()) wireOffline($);
  }

  function wireOffline($) {
    const st = $("#off-st"), m = $("#off-m"), bar = m.querySelector("i");
    const btns = ["#off-site", "#off-aud", "#off-clr"].map((x) => $(x));
    const show = async () => {
      const s = await offline.status();
      const net = navigator.onLine ? "" : "אין חיבור לאינטרנט כרגע. ";
      const site = s.site[1] && s.site[0] >= s.site[1] ? "האתר שמור" : s.site[0] ? `האתר שמור בחלקו (${fmt(s.site[0])} מתוך ${fmt(s.site[1])} קבצים)` : "האתר עוד לא נשמר";
      const aud = !s.audio[1] ? "" : s.audio[0] >= s.audio[1] ? ", כל ההקלטות שמורות" : `, ${fmt(s.audio[0])} מתוך ${fmt(s.audio[1])} הקלטות שמורות`;
      st.textContent = `${net}${site}${aud}.`;
      btns[0].disabled = !navigator.onLine || (s.site[1] > 0 && s.site[0] >= s.site[1]);
      btns[1].disabled = !navigator.onLine || !s.audio[1] || s.audio[0] >= s.audio[1];
      btns[1].hidden = !s.audio[1];
    };
    const run = async (job, label) => {
      btns.forEach((b) => (b.disabled = true));
      m.hidden = false;
      const prog = (d, n) => { const p = n ? Math.round((d / n) * 100) : 0; bar.style.width = `${p}%`; m.setAttribute("aria-valuenow", p); st.textContent = `${label} ${p}%`; };
      try { await job(prog); toast("נשמר לשימוש בלי אינטרנט", "good"); } catch { toast(navigator.onLine ? "חלק מהקבצים לא נשמרו. נסו שוב." : "החיבור נקטע. נסו שוב כשיש אינטרנט.", "warn"); }
      m.hidden = true;
      show();
    };
    btns[0].onclick = () => run(offline.saveSite, "שומרים את האתר…");
    btns[1].onclick = () => run(async (p) => { await offline.saveSite(); await offline.saveAudio(p); }, "שומרים את ההקלטות…");
    btns[2].onclick = async () => {
      if (await confirmDialog("למחוק את העותק השמור? ההתקדמות שלכם לא תימחק.", { ok: "למחוק", cancel: "ביטול" })) { await offline.clear(); toast("השמירה נמחקה"); show(); }
    };
    window.addEventListener("online", show, { once: true });
    window.addEventListener("offline", show, { once: true });
    show();
  }
}
