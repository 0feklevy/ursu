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

export function loadWords() {
  return (wordsP ||= json("words.json").then((d) => {
    const list = d.words;
    const byId = new Map(list.map((w) => [w.id, w]));
    for (const w of list) w._k = searchKey(w.ro) + " " + searchKey((w.he || "") + " " + (w.alts_he || []).join(" "));
    return { list, byId };
  }));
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
