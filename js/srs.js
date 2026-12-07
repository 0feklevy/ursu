// SM-2 style spaced repetition. Grades: 0 again, 1 hard, 2 good, 3 easy.
import { addDays, dayKey } from "./util.js";

export const GRADES = [
  { id: 0, he: "שוב", cls: "g0" },
  { id: 1, he: "קשה", cls: "g1" },
  { id: 2, he: "טוב", cls: "g2" },
  { id: 3, he: "קל", cls: "g3" },
];

export function newCard(day = dayKey()) {
  return { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: day, last: "" };
}

/** Pure: returns the next state of a card for a grade. */
export function schedule(card, grade, day = dayKey()) {
  let { ease, interval, reps, lapses } = { ...newCard(day), ...card };
  if (grade === 0) {
    reps = 0; lapses++; ease = Math.max(1.3, ease - 0.2); interval = 0;
  } else {
    if (grade === 1) {
      ease = Math.max(1.3, ease - 0.15);
      interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    } else if (grade === 2) {
      interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(interval * ease);
    } else {
      ease += 0.15;
      interval = reps === 0 ? 3 : reps === 1 ? 6 : Math.round(interval * ease * 1.3);
    }
    reps++;
    interval = Math.max(1, interval);
  }
  return { ease: +ease.toFixed(2), interval, reps, lapses, due: addDays(day, interval), last: day };
}

export function preview(card, grade) {
  const n = schedule(card, grade).interval;
  return n === 0 ? "עוד מעט" : n === 1 ? "מחר" : `${n} ימים`;
}

export const isDue = (card, day = dayKey()) => card.due <= day;
