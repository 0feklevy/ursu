// Lazy content loading + indexes.
import { searchKey } from "./text.js";

let wordsP, currP;
const json = (f) => fetch(`data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

export const THEMES = {
  basics: "יסודות", people: "אנשים", home_city: "בית ועיר", travel: "נסיעות", shopping: "קניות",
  work_study: "עבודה ולימודים", food_health: "אוכל ובריאות", leisure_media: "פנאי ותקשורת",
  society_env: "חברה וסביבה", verbs: "פעלים", functional: "מילות שימוש", adjectives: "תארים",
};
export const THEME_COLORS = {
  basics: "#E5A53A", people: "#DC6248", home_city: "#8E541E", travel: "#58738B", shopping: "#B8860B",
  work_study: "#74904B", food_health: "#C4472C", leisure_media: "#6B7FA0", society_env: "#5B8A72",
  verbs: "#A0522D", functional: "#7A6A58", adjectives: "#C77B30",
};
export const POS = { noun: "שם עצם", verb: "פועל", adj: "תואר", adv: "תואר פועל", pron: "כינוי", prep: "מילת יחס", conj: "מילת חיבור", num: "מספר", phrase: "ביטוי", interj: "קריאה", other: "אחר" };
export const GENDER = { m: "זכר", f: "נקבה", n: "ניטרלי" };
export const KIND_HE = { lesson: "שיעור", dialogue: "דיאלוג", reading: "קריאה", listening: "האזנה", writing: "כתיבה", speaking: "דיבור", grammar: "דקדוק", review: "חזרה", checkpoint: "שער", exam: "סימולציה" };

/** An own card as a word object the views understand. */
export function customWord(c) {
  return { id: c.id, ro: c.ro, he: c.he, ex_ro: c.ex_ro || "", ex_he: c.ex_he || "", pos: "other", level: "", theme: "", custom: true };
}
/** The course words plus the user's own cards (fresh each call, so edits show at once). */
export function withCustom(W, s) {
  const mine = Object.values(s.custom || {}).map(customWord);
  const list = mine.length ? [...W.list, ...mine] : W.list;
  const byId = new Map(W.byId);
  for (const w of mine) byId.set(w.id, w);
  return { list, byId, mine };
}

// The exam section (workshop + simulations) is kept out of the language path.
export const EXAM_UNITS = new Set(["u4", "u5"]);
export const isExamLesson = (l) => EXAM_UNITS.has(l._unit?.id);

export function loadWords() {
  return (wordsP ||= json("words.json").then((d) => {
    const list = d.words;
    const byId = new Map(list.map((w) => [w.id, w]));
    for (const w of list) w._k = searchKey(w.ro) + " " + searchKey((w.he || "") + " " + (w.alts_he || []).join(" "));
    return { list, byId };
  }));
}

let guideP;
/** The exam guide topics (data/guide.json). Never rejects: an empty list when the file is missing. */
export function loadGuide() {
  return (guideP ||= json("guide.json").then((d) => (Array.isArray(d?.guide) ? d.guide : [])).catch(() => []));
}

export function loadCurriculum() {
  return (currP ||= json("curriculum.json").then((d) => {
    const lessons = [];
    for (const u of d.units) for (const s of u.sections) for (const l of s.lessons) { l._unit = u; l._section = s; lessons.push(l); }
    return { units: d.units, lessons, byId: new Map(lessons.map((l) => [l.id, l])) };
  }));
}

export function wordImage(w) {
  const key = w.img || null;
  return key ? `img/words/${key}.webp` : null;
}
