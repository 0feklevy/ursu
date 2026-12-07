import * as store from "./store.js";
import { loadCurriculum } from "./data.js";
import { toast } from "./ui.js";
import { today } from "./store.js";
import { sfx } from "./sfx.js";

export const ACHIEVEMENTS = [
  { id: "first_lesson", he: "שיעור ראשון", desc: "סיימתם שיעור אחד", test: (s) => lessonsDone(s) >= 1 },
  { id: "lessons_10", he: "עשרה שיעורים", desc: "סיימתם 10 שיעורים", test: (s) => lessonsDone(s) >= 10 },
  { id: "lessons_30", he: "שלושים שיעורים", desc: "סיימתם 30 שיעורים", test: (s) => lessonsDone(s) >= 30 },
  { id: "words_25", he: "25 מילים", desc: "הוספתם 25 מילים לכרטיסיות", test: (s) => Object.keys(s.words).length >= 25 },
  { id: "words_100", he: "מאה מילים", desc: "הוספתם 100 מילים לכרטיסיות", test: (s) => Object.keys(s.words).length >= 100 },
  { id: "streak_3", he: "שלושה ימים ברצף", desc: "תרגלתם שלושה ימים רצופים", test: (s) => s.best >= 3 },
  { id: "streak_7", he: "שבוע ברצף", desc: "תרגלתם שבעה ימים רצופים", test: (s) => s.best >= 7 },
  { id: "streak_30", he: "חודש ברצף", desc: "תרגלתם 30 ימים רצופים", test: (s) => s.best >= 30 },
  { id: "goal", he: "יעד יומי", desc: "הגעתם ליעד היומי", test: (s) => Object.values(s.days).some((d) => d.xp >= s.profile.dailyGoal) },
  { id: "xp_500", he: "500 נקודות", desc: "צברתם 500 נקודות", test: (s) => s.xp.total >= 500 },
  { id: "xp_2000", he: "2,000 נקודות", desc: "צברתם 2,000 נקודות", test: (s) => s.xp.total >= 2000 },
  { id: "perfect", he: "שיעור בלי טעויות", desc: "סיימתם שיעור עם 100%", test: (s) => Object.values(s.lessons).some((l) => l.best >= 100) },
  { id: "reviews_50", he: "50 חזרות", desc: "חזרתם על 50 כרטיסיות", test: (s) => s.stats.reviews >= 50 },
  { id: "quiz_perfect", he: "חידון מושלם", desc: "ענו נכון על כל שאלות החידון", test: (s) => s.stats.perfectQuizzes >= 1 },
  { id: "exam_date", he: "יש תאריך", desc: "קבעתם תאריך מבחן", test: (s) => !!s.profile.examDate },
];
const lessonsDone = (s) => Object.values(s.lessons).filter((l) => l.done).length;

export function earned(s = store.get()) { return ACHIEVEMENTS.filter((a) => s.achievements[a.id]); }

/** Persist newly earned achievements and announce them. */
export function checkAchievements() {
  const s = store.get();
  const fresh = ACHIEVEMENTS.filter((a) => !s.achievements[a.id] && a.test(s));
  if (!fresh.length) return;
  store.update((st) => { fresh.forEach((a) => (st.achievements[a.id] = today())); }, { silent: true });
  fresh.forEach((a, i) => setTimeout(() => { toast(`הישג חדש: ${a.he}`, "good"); sfx("achievement"); }, i * 600));
}
