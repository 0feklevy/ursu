import * as store from "./store.js";
import { addDays } from "./util.js";

/** Rough, transparent estimate from practice data. Not a prediction of an exam score. */
export function readiness(s, totals) {
  const lessons = totals.lessons ? Object.values(s.lessons).filter((l) => l.done).length / totals.lessons : 0;
  const words = totals.words ? Math.min(1, Object.keys(s.words).length / 1500) : 0;
  const strong = Object.values(s.words).filter((c) => c.interval >= 7).length;
  const memory = Math.min(1, strong / 600);
  const acc = s.stats.answers >= 20 ? s.stats.correct / s.stats.answers : null;
  const t = store.today();
  const active = Array.from({ length: 28 }, (_, i) => s.days[addDays(t, -i)]?.xp > 0).filter(Boolean).length / 28;
  const parts = [
    { he: "שיעורים שהושלמו", v: lessons, w: 0.4 },
    { he: "מילים שנלמדו", v: words, w: 0.15 },
    { he: "מילים שנקלטו היטב", v: memory, w: 0.15 },
    { he: "דיוק בתשובות", v: acc === null ? 0 : acc * Math.min(1, s.stats.answers / 150), w: 0.2, na: acc === null },
    { he: "עקביות ב-28 הימים האחרונים", v: active, w: 0.1 },
  ];
  const score = Math.round(parts.reduce((a, p) => a + p.v * p.w, 0) * 100);
  return { score, parts };
}
