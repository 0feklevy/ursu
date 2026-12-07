import * as store from "../store.js";
import { loadWords, withCustom } from "../data.js";
import { speakingOn, speechSupported } from "../speech.js";
import { bearSrc } from "../bear.js";
import { runExercises } from "../exercise.js";
import { shuffle, sample, fmt, ro, mix } from "../util.js";
import { wordTile } from "../ui.js";
import { checkAchievements } from "../achievements.js";
import { newCard } from "../srs.js";

export const immersive = false;

function distractors(w, all, n, key) {
  const seen = new Set([w[key]]);
  const same = shuffle(all.filter((x) => x.pos === w.pos && x.id !== w.id));
  const rest = shuffle(all.filter((x) => x.pos !== w.pos));
  const out = [];
  for (const x of [...same, ...rest]) { if (out.length >= n) break; if (!seen.has(x[key]) && x[key].length < 40) { seen.add(x[key]); out.push(x[key]); } }
  return out;
}
const firstHe = (w) => w.he.split(/[.,،;]/)[0].trim() || w.he;

function build(words, all) {
  return words.map((w, i) => {
    const kind = ["he2ro", "ro2he", "listen", "type", "ro2he", "he2ro"][i % 6];
    const heT = firstHe(w);
    if (kind === "type" && w.ro.split(" ").length <= 3 && w.pos !== "phrase") {
      return { type: "translate", he: heT, ro: w.ro, alts_ro: [w.ro.replace(/^a\s+/, "")], explain_he: `${w.ro} = ${heT}` };
    }
    const mk = (prompt, correct, key, extra = {}) => {
      const opts = shuffle([correct, ...distractors(w, all, 3, key)]);
      return { type: "mcq", prompt_he: prompt, options: opts, answer: opts.indexOf(correct), explain_he: `${w.ro} = ${w.he}`, ...extra };
    };
    if (kind === "listen") return { ...mk("מה שמעתם?", w.he, "he"), prompt_audio: w.ro };
    if (kind === "ro2he" || kind === "type") return { ...mk(`מה פירוש ${w.ro}?`, w.he, "he"), img: w.img ? wordTile(w, "md") : "" };
    return { ...mk(`איך אומרים ${heT} ברומנית?`, w.ro, "ro") };
  });
}

export async function render(root) {
  const s = store.get();
  const { list, byId } = withCustom(await loadWords(), s);
  const learned = Object.keys(s.words).map((id) => byId.get(id)).filter(Boolean);
  const pool = learned.length >= 4 ? learned : list.filter((w) => w.level === "A1" && w.pos !== "phrase").slice(0, 60);
  const fallback = learned.length < 4;
  root.innerHTML = `<div class="page center"><img class="bear" src="${bearSrc("think")}" alt="" width="170" height="170"><h1 tabindex="-1">חידון מהיר</h1><p class="lead">עשר שאלות מעורבות על מילים: תרגום, שמיעה, כתיבה ודיבור.</p>${fallback ? `<p class="note">עוד לא למדתם מספיק מילים, אז לקחנו מילים בסיסיות. אחרי כמה שיעורים החידון יתבסס על המילים שלכם.</p>` : ""}<button class="btn good" id="go">מתחילים</button></div>`;
  root.querySelector("#go").onclick = () => start(root, list, pool);
}

function start(root, all, pool) {
  let picks = [];
  while (picks.length < 10) picks = picks.concat(shuffle(pool));
  picks = picks.slice(0, 10);
  const exs = build(picks, all);
  const wordOf = new Map(exs.map((e, i) => [e, picks[i]]));
  // One speaking item per quiz (when the browser can listen and the learner has not turned speaking off).
  if (speakingOn() && speechSupported()) {
    const w = shuffle(picks).find((x) => x.ex_ro) || picks[0];
    const sp = { type: "speak", ro: w.ex_ro || w.ro, he: w.ex_ro ? w.ex_he : w.he };
    exs.splice(Math.max(1, exs.length - 3), 0, sp);
  }
  let ok = 0, n = 0;
  document.body.classList.add("immersive");
  runExercises(root, exs, {
    onResult: ({ ex, ok: good, first }) => {
      if (!first) return;
      n++; if (good) ok++;
      store.award({ xp: good ? 1 : 0, answers: 1, correct: good ? 1 : 0 });
      if (!good) { const w = wordOf.get(ex); if (w && store.get().words[w.id]) store.update((st) => { st.words[w.id].due = store.today(); }, { silent: true }); }
    },
    onFinish: () => {
      document.body.classList.remove("immersive");
      store.update((st) => { st.stats.quizzes++; if (ok === n && n >= 10) st.stats.perfectQuizzes++; });
      checkAchievements();
      root.innerHTML = `<div class="page center"><img class="bear" src="img/bear/${ok >= 8 ? "bear_trophy" : ok >= 5 ? "bear_cheer" : "bear_happy"}.svg" alt="" width="180" height="180"><h1 tabindex="-1">${fmt(ok)} מתוך ${fmt(n)}</h1><p class="lead">${ok === n ? "מושלם!" : ok >= 7 ? "יפה מאוד." : "יש מה לשפר, וזה בסדר. מילים שטעיתם בהן יחזרו בכרטיסיות."}</p><div class="row2"><button class="btn good" id="again">חידון נוסף</button><a class="btn secondary" href="#/">לדף הבית</a></div></div>`;
      root.querySelector("#again").onclick = () => start(root, all, pool);
      root.querySelector("h1").focus({ preventScroll: true });
    },
    onExit: () => { document.body.classList.remove("immersive"); location.hash = "#/"; },
  });
}
