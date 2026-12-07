// Exercise engine shared by lessons and the quiz.
// Supported: mcq, cloze, reform, listen_mcq, dialogue, tf, order, match, translate, dictation, conj, gap, speak.
import { esc, ro, he, mix, shuffle } from "./util.js";
import { checkText, strict } from "./text.js";
import { audioBtn, icon, confirmDialog } from "./ui.js";
import { speak, stop as stopAudio } from "./audio.js";
import { sfx } from "./sfx.js";
import { martin, clear as clearMartin } from "./bear.js";
import { speechSupported, speakingOn, listen, compare } from "./speech.js";

export const SUPPORTED = new Set(["mcq", "cloze", "reform", "listen_mcq", "dialogue", "tf", "order", "match", "translate", "dictation", "conj", "gap", "speak"]);
const TENSE = { prezent: "prezent (הווה)", perfect_compus: "perfect compus (עבר מורכב)", imperfect: "imperfect (עבר מתמשך)", viitor: "viitor (עתיד)", conditional: "condițional (תנאי)", conjunctiv: "conjunctiv", imperativ: "imperativ (ציווי)" };
const OK_MSG = ["נכון!", "מצוין!", "יפה מאוד!", "בול!", "כל הכבוד!"];
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const BLANK = '<span class="blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>';

// Field names the data may use for the explanation and for the Hebrew translation of the Romanian text.
const EXPL_KEYS = ["explain_he", "expl_he", "explanation_he", "why_he", "explain", "explanation"];
const TRANS_KEYS = ["translation_he", "tr_he", "ro_he", "statement_he", "audio_he", "source_he", "sentence_he"];
const first = (ex, keys) => { for (const k of keys) if (typeof ex[k] === "string" && ex[k].trim()) return ex[k].trim(); return ""; };
export const explanationOf = (ex) => first(ex, EXPL_KEYS);

/** { ro, he }: the Romanian sentence of the item (when it is not already obvious) and its Hebrew translation. */
export function translationOf(ex) {
  let r = "", h = first(ex, TRANS_KEYS);
  switch (ex.type) {
    case "cloze": r = String(ex.ro || "").replace("___", ex.options?.[ex.answer] ?? "___"); h ||= ex.he || ""; break;
    case "gap": r = String(ex.ro || ex.sentence_ro || "").replace("___", ex.answer_text ?? ""); h ||= ex.he || ex.hint_he || ""; break;
    case "translate": case "order": r = ex.ro || ""; h ||= ex.he || ""; break;
    case "dictation": case "speak": r = ex.ro || ""; h ||= ex.he || ""; break;
    case "tf": r = ex.statement_ro || ""; break;
    case "listen_mcq": r = ex.audio_ro || ""; break;
    case "reform": r = ex.source_ro || ""; break;
    case "mcq": r = ex.prompt_ro || ""; break;
    case "dialogue": { const l = (ex.lines || []).find((x) => String(x.ro).includes("___")); if (l) { r = l.ro.replace("___", ex.options?.[ex.answer] ?? "___"); h ||= l.he || ""; } break; }
    default: break;
  }
  return h ? { ro: r, he: h } : null;
}

/** Short html describing what was asked (for the lesson summary). */
export function promptOf(ex) {
  switch (ex.type) {
    case "mcq": return mix(ex.prompt_he || ex.prompt_ro || "");
    case "cloze": return ro(String(ex.ro || "").replace("___", "___"));
    case "gap": return ro(String(ex.ro || ex.sentence_ro || ""));
    case "reform": return ro(ex.source_ro || "");
    case "listen_mcq": return mix(ex.question_he || ex.audio_ro || "");
    case "dialogue": return mix("שיחה: " + (ex.lines?.[ex.lines.length - 1]?.ro || ""));
    case "tf": return mix(ex.statement_ro || "");
    case "order": case "translate": return he(ex.he || "");
    case "dictation": case "speak": return ro(ex.ro || "");
    case "conj": return `${ro(ex.verb)} · ${ro(ex.person)}`;
    case "match": return "התאמת זוגות";
    default: return "";
  }
}

// ---------- builders: (ex, el) -> controller { check() } ----------
// check() -> { ok, almost?, correct: html shown when wrong, uncounted?, noRetry?, title?, label?, note?, silent? }

function choiceBuilder(ex, el, { options, answer, head, after }) {
  el.innerHTML = `${head}<div class="opts" role="radiogroup" aria-label="אפשרויות">${options.map((o, i) => `<button type="button" class="opt" role="radio" aria-checked="false" data-i="${i}"><kbd class="k" aria-hidden="true">${i + 1}</kbd><span class="ot">${mix(o)}</span></button>`).join("")}</div>${after || ""}`;
  let sel = -1, locked = false;
  const btns = [...el.querySelectorAll(".opt")];
  const pick = (i) => {
    if (locked) return;
    sel = i;
    btns.forEach((b, j) => { b.classList.toggle("sel", j === i); b.setAttribute("aria-checked", j === i); });
    sfx("tap");
    el.api.setReady(true);
  };
  btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
  el.keyHandler = (e) => { const n = +e.key; if (n >= 1 && n <= btns.length) { pick(n - 1); return true; } };
  return {
    check() {
      locked = true;
      btns.forEach((b, j) => { b.disabled = true; if (j === answer) b.classList.add("right"); else if (j === sel) b.classList.add("wrong"); });
      return { ok: sel === answer, correct: mix(options[answer]) };
    },
  };
}

const B = {
  mcq(ex, el) {
    const head = `${ex.img ? `<div class="q-img">${ex.img}</div>` : ""}<h2 class="q">${mix(ex.prompt_he || "")}</h2>${ex.prompt_ro ? `<p class="q-ro">${ro(ex.prompt_ro)}</p>` : ""}${ex.prompt_audio ? `<p class="q-audio">${audioBtn(ex.prompt_audio, "השמעה")}</p>` : ""}`;
    return choiceBuilder(ex, el, { options: ex.options, answer: ex.answer, head });
  },
  cloze(ex, el) {
    const sentence = esc(ex.ro).replace("___", BLANK);
    const head = `<h2 class="q">השלימו את המשפט</h2><p class="sentence" dir="ltr" lang="ro">${sentence}</p>${ex.he ? `<p class="q-he">${he(ex.he)}</p>` : ""}`;
    const c = choiceBuilder(ex, el, { options: ex.options, answer: ex.answer, head });
    const inner = c.check;
    c.check = () => { const r = inner(); const b = el.querySelector(".blank"); if (b) b.textContent = ex.options[ex.answer]; return r; };
    return c;
  },
  reform(ex, el) {
    const head = `<h2 class="q">איזה משפט אומר בערך את אותו הדבר?</h2><p class="sentence" dir="ltr" lang="ro">${esc(ex.source_ro)}</p>`;
    return choiceBuilder(ex, el, { options: ex.options, answer: ex.answer, head });
  },
  listen_mcq(ex, el) {
    const head = `<h2 class="q">${mix(ex.question_he)}</h2><p class="listen">${audioBtn(ex.audio_ro, "השמעה", "big")}<button type="button" class="btn small secondary" data-show>${icon("eye")}<span>הצגת הטקסט</span></button></p><p class="sentence reveal" dir="ltr" lang="ro" hidden>${esc(ex.audio_ro)}</p>`;
    const c = choiceBuilder(ex, el, { options: ex.options, answer: ex.answer, head });
    el.querySelector("[data-show]").addEventListener("click", (e) => { el.querySelector(".reveal").hidden = false; e.currentTarget.remove(); });
    setTimeout(() => speak(ex.audio_ro), 150);
    return c;
  },
  dialogue(ex, el) {
    const lines = ex.lines.map((l) => {
      const blank = l.ro.includes("___");
      return `<div class="dl ${l.speaker === "A" ? "a" : "b"}"><span class="who">${esc(l.speaker)}</span><div class="bubble"><span dir="ltr" lang="ro">${esc(l.ro).replace("___", BLANK)}</span>${!blank && l.he ? `<small>${he(l.he)}</small>` : ""}</div></div>`;
    }).join("");
    const head = `<h2 class="q">בחרו את התשובה המתאימה לשיחה</h2><div class="dialog">${lines}</div>`;
    const c = choiceBuilder(ex, el, { options: ex.options, answer: ex.answer, head });
    const inner = c.check;
    c.check = () => { const r = inner(); const b = el.querySelector(".blank"); if (b) b.textContent = ex.options[ex.answer]; return r; };
    return c;
  },
  tf(ex, el) {
    el.innerHTML = `<h2 class="q">נכון או לא נכון?</h2>${ex.context_ro ? `<blockquote class="ctx">${mix(ex.context_ro)}</blockquote>` : ""}<p class="statement">${mix(ex.statement_ro)}</p><div class="opts two" role="radiogroup" aria-label="נכון או לא נכון"><button type="button" class="opt" role="radio" aria-checked="false" data-v="1"><kbd class="k" aria-hidden="true">1</kbd><span class="ot">נכון</span></button><button type="button" class="opt" role="radio" aria-checked="false" data-v="0"><kbd class="k" aria-hidden="true">2</kbd><span class="ot">לא נכון</span></button></div>`;
    const btns = [...el.querySelectorAll(".opt")];
    let sel = null, locked = false;
    const pick = (b) => { if (locked) return; sel = b.dataset.v === "1"; btns.forEach((x) => { x.classList.toggle("sel", x === b); x.setAttribute("aria-checked", x === b); }); sfx("tap"); el.api.setReady(true); };
    btns.forEach((b) => b.addEventListener("click", () => pick(b)));
    el.keyHandler = (e) => { if (e.key === "1") { pick(btns[0]); return true; } if (e.key === "2") { pick(btns[1]); return true; } };
    const ans = ex.answer_bool ?? ex.answer;
    return { check() { locked = true; btns.forEach((b) => { b.disabled = true; const v = b.dataset.v === "1"; if (v === ans) b.classList.add("right"); else if (v === sel) b.classList.add("wrong"); }); return { ok: sel === ans, correct: ans ? "נכון" : "לא נכון", fallbackExpl: ans ? "המשפט נכון." : "המשפט לא נכון." }; } };
  },
  order(ex, el) {
    const tokens = ex.ro.split(/\s+/).filter(Boolean);
    let order = shuffle(tokens.map((t, i) => ({ t, i })));
    if (tokens.length > 1) for (let n = 0; n < 5 && order.every((o, i) => o.i === i); n++) order = shuffle(order);
    el.innerHTML = `<h2 class="q">תרגמו לרומנית: סדרו את המילים</h2><p class="q-he">${he(ex.he)}</p><div class="answer-zone" dir="ltr" lang="ro" aria-label="התשובה שלכם" aria-live="polite"></div><div class="pool" dir="ltr" lang="ro"></div>`;
    const zone = el.querySelector(".answer-zone"), pool = el.querySelector(".pool");
    let chosen = [], locked = false;
    const draw = () => {
      zone.innerHTML = chosen.map((o) => `<button type="button" class="tile" data-i="${o.i}">${esc(o.t)}</button>`).join("");
      pool.innerHTML = order.filter((o) => !chosen.includes(o)).map((o) => `<button type="button" class="tile" data-i="${o.i}">${esc(o.t)}</button>`).join("");
      el.api.setReady(chosen.length === tokens.length);
      zone.classList.toggle("empty", !chosen.length);
    };
    const tap = (e) => {
      if (locked) return;
      const b = e.target.closest(".tile"); if (!b) return;
      const o = order.find((x) => x.i === +b.dataset.i);
      if (chosen.includes(o)) chosen = chosen.filter((x) => x !== o); else chosen.push(o);
      sfx("tap");
      draw();
    };
    zone.addEventListener("click", tap); pool.addEventListener("click", tap);
    draw();
    return { check() { locked = true; const s = chosen.map((o) => o.t).join(" "); const ok = strict(s) === strict(ex.ro); zone.classList.add(ok ? "right" : "wrong"); return { ok, correct: ro(ex.ro) }; } };
  },
  match(ex, el) {
    const pairs = ex.pairs;
    const L = pairs.map((p, i) => ({ i, t: p[0] }));
    const R = shuffle(pairs.map((p, i) => ({ i, t: p[1] })));
    el.innerHTML = `<h2 class="q">התאימו כל זוג</h2><div class="match"><div class="col" data-side="l">${L.map((x) => `<button type="button" class="mt" data-i="${x.i}">${mix(x.t)}</button>`).join("")}</div><div class="col" data-side="r">${R.map((x) => `<button type="button" class="mt" data-i="${x.i}">${mix(x.t)}</button>`).join("")}</div></div>`;
    let a = null, errors = 0, done = 0;
    el.addEventListener("click", (e) => {
      const b = e.target.closest(".mt"); if (!b || b.disabled) return;
      const side = b.parentElement.dataset.side;
      if (a && a.parentElement.dataset.side === side) { a.classList.remove("sel"); a = b; b.classList.add("sel"); sfx("tap"); return; }
      if (!a) { a = b; b.classList.add("sel"); sfx("tap"); return; }
      const f = a; a = null; f.classList.remove("sel");
      if (f.dataset.i === b.dataset.i) {
        [f, b].forEach((x) => { x.classList.add("right"); x.disabled = true; });
        sfx("match");
        if (++done === pairs.length) { el.api.setReady(true); el.api.autoCheck(); }
      } else {
        errors++;
        sfx("wrong");
        [f, b].forEach((x) => { x.classList.add("wrong"); setTimeout(() => x.classList.remove("wrong"), 500); });
      }
    });
    return { check() { return { ok: errors === 0, correct: "", noRetry: true, silent: true, note: errors ? `היו ${errors} טעויות בהתאמה.` : "" }; } };
  },
  text(ex, el, { head, accepted, show }) {
    el.innerHTML = `${head}<input class="ans" type="text" dir="ltr" lang="ro" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" aria-label="התשובה שלכם" placeholder="כתבו כאן ברומנית">`;
    const inp = el.querySelector(".ans");
    inp.addEventListener("input", () => el.api.setReady(inp.value.trim().length > 0));
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.api.press(); } });
    setTimeout(() => inp.focus({ preventScroll: true }), 50);
    return {
      check() {
        inp.readOnly = true;
        const r = checkText(inp.value, accepted);
        inp.classList.add(r === "wrong" ? "wrong" : "right");
        return { ok: r !== "wrong", almost: r === "almost", correct: ro(show), typed: inp.value.trim() };
      },
    };
  },
  translate(ex, el) {
    const head = `<h2 class="q">תרגמו לרומנית</h2><p class="q-he big">${he(ex.he)}</p>`;
    return B.text(ex, el, { head, accepted: [ex.ro, ...(ex.alts_ro || [])], show: ex.ro });
  },
  gap(ex, el) {
    const sentence = String(ex.ro || ex.sentence_ro || ex.prompt_ro || "");
    const answer = ex.answer_text ?? (typeof ex.answer === "string" ? ex.answer : "");
    const hint = ex.he || ex.hint_he || "";
    const head = `<h2 class="q">${ex.prompt_he ? mix(ex.prompt_he) : "השלימו במילה אחת"}</h2>${sentence ? `<p class="sentence" dir="ltr" lang="ro">${esc(sentence).replace("___", BLANK)}</p>` : ""}${hint ? `<p class="q-he">${he(hint)}</p>` : ""}`;
    return B.text(ex, el, { head, accepted: [answer, ...(ex.alts_ro || [])], show: answer });
  },
  dictation(ex, el) {
    const head = `<h2 class="q">שמעו וכתבו מה שנאמר</h2><p class="listen">${audioBtn(ex.ro, "השמעה", "big")}<button type="button" class="btn small secondary" data-slow>${icon("sound")}<span>לאט יותר</span></button></p>`;
    const c = B.text(ex, el, { head, accepted: [ex.ro], show: ex.ro });
    el.querySelector("[data-slow]").addEventListener("click", () => speak(ex.ro, { slow: true }));
    setTimeout(() => speak(ex.ro), 150);
    return c;
  },
  conj(ex, el) {
    const head = `<h2 class="q">הטו את הפועל</h2><p class="conj"><span dir="ltr" lang="ro" class="big">${esc(ex.verb)}</span><span class="chip">${he(TENSE[ex.tense] || ex.tense)}</span><span class="chip" dir="ltr" lang="ro">${esc(ex.person)}</span></p>`;
    return B.text(ex, el, { head, accepted: [ex.answer_text ?? ex.answer], show: ex.answer_text ?? ex.answer });
  },
  speak(ex, el) {
    const words = String(ex.ro).split(/\s+/).filter(Boolean);
    const can = speechSupported();
    el.innerHTML = `<h2 class="q">אמרו בקול</h2><p class="sentence big spk-target" dir="ltr" lang="ro">${words.map((w, i) => `<span class="w" data-i="${i}">${esc(w)}</span>`).join(" ")}</p>${ex.he ? `<p class="q-he">${he(ex.he)}</p>` : ""}<p class="listen">${audioBtn(ex.ro, "שמעו איך אומרים את זה", "big")}</p>
    <div class="spk">${can ? `<button type="button" class="mic" aria-pressed="false" aria-label="הקלטה: לחצו ואמרו את המשפט">${icon("mic")}</button>` : ""}<p class="mic-state" aria-live="polite">${can ? "לחצו על המיקרופון ואמרו את המשפט" : "הדפדפן הזה לא תומך בזיהוי דיבור (למשל Firefox). אפשר להקריא את המשפט בקול ולהמשיך, בלי פגיעה בנקודות."}</p><p class="heard" dir="ltr" lang="ro" aria-live="polite"></p>${can ? `<button type="button" class="btn small secondary" data-skip>דילוג על ההקלטה</button>` : ""}</div>
    <p class="note">${can ? "זיהוי הדיבור נעשה בדפדפן, ובחלק מהדפדפנים בשירות של יצרן הדפדפן. האתר עצמו לא שומר הקלטות." : ""}</p>`;
    const mic = el.querySelector(".mic"), stateEl = el.querySelector(".mic-state"), heardEl = el.querySelector(".heard"), skipBtn = el.querySelector("[data-skip]");
    const spans = [...el.querySelectorAll(".spk-target .w")];
    let L = null, res = null, tries = 0, skipped = !can, locked = false;
    if (!can) el.api.setReady(true);
    const finishLater = (msg) => { stateEl.textContent = msg; };
    async function go() {
      if (locked) return;
      if (L) { L.stop(); return; }
      stopAudio();
      spans.forEach((s) => s.classList.remove("hit", "miss"));
      heardEl.textContent = "";
      mic.classList.add("on"); mic.setAttribute("aria-pressed", "true");
      finishLater("מקשיבים... אמרו את המשפט");
      L = listen((t) => { heardEl.textContent = t; });
      const cur = L;
      try {
        const alts = await cur.promise;
        if (locked) return;
        res = compare(ex.ro, alts);
        tries++;
        res.marks.forEach((m, i) => spans[i]?.classList.add(m.ok ? "hit" : "miss"));
        heardEl.textContent = res.heard;
        finishLater(res.pass ? `נשמע טוב! זוהו ${res.hit} מתוך ${res.total} מילים.` : `זוהו ${res.hit} מתוך ${res.total} מילים. אפשר לנסות שוב או להמשיך.`);
        sfx(res.pass ? "tick" : "tap");
        el.api.setReady(true);
      } catch (err) {
        const c = err.code;
        if (c === "no-speech") finishLater("לא שמענו כלום. נסו שוב, קרוב יותר למיקרופון.");
        else if (c === "not-allowed" || c === "service-not-allowed") { skipped = true; finishLater("אין הרשאה למיקרופון. אפשר לאשר אותה בהגדרות האתר בדפדפן, או להמשיך בלי תרגול דיבור."); mic.disabled = true; el.api.setReady(true); }
        else if (c === "audio-capture") { skipped = true; finishLater("לא נמצא מיקרופון במכשיר. אפשר להמשיך בלי תרגול דיבור."); mic.disabled = true; el.api.setReady(true); }
        else { skipped = true; finishLater("זיהוי הדיבור לא זמין כרגע, ייתכן שאין חיבור. אפשר להמשיך בלי תרגול דיבור."); mic.disabled = true; el.api.setReady(true); }
      } finally {
        L = null; mic.classList.remove("on"); mic.setAttribute("aria-pressed", "false");
      }
    }
    mic?.addEventListener("click", go);
    skipBtn?.addEventListener("click", () => { L?.stop(); skipped = true; finishLater("מדלגים על ההקלטה, בלי פגיעה בנקודות."); el.api.setReady(true); el.api.press(); });
    return {
      check() {
        locked = true; L?.stop();
        if (skipped && !res) return { ok: true, uncounted: true, silent: true, title: can ? "דילגנו, בלי פגיעה בנקודות" : "המשיכו בלי הקלטה", correct: "" };
        if (res.pass) return { ok: true, title: "נשמע מצוין!", note: `זוהו ${res.hit} מתוך ${res.total} מילים.`, correct: "" };
        return { ok: true, almost: true, uncounted: true, silent: true, title: "כמעט. בפעם הבאה זה ייצא", label: "המשפט", correct: ro(ex.ro), note: `זוהו ${res.hit} מתוך ${res.total} מילים.` };
      },
    };
  },
};

// ---------- runner ----------
export function runExercises(root, list, { onResult, onFinish, onExit, moments = true, startLine = "יאללה, מתחילים!" }) {
  const canSpeak = speakingOn();
  const items = list.filter((e) => SUPPORTED.has(e.type) && (canSpeak || e.type !== "speak")).map((ex) => ({ ex, retry: false }));
  let queue = items.slice(), pos = 0, phase = "idle", ctrl = null, ready = false, firstTotal = 0, firstOk = 0, cur = null;
  let okRun = 0, badRun = 0, pending = null, lastMoment = -9, halfShown = false;
  const total0 = items.length;
  root.innerHTML = `<div class="run"><header class="run-top"><button type="button" class="icon-btn" data-act="close" aria-label="יציאה מהתרגול">${icon("close")}</button><div class="prog" role="progressbar" aria-label="התקדמות" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><span class="run-count" aria-hidden="true"></span></header><div class="run-body"><div class="ex" tabindex="-1"></div></div><footer class="run-foot" data-state="idle"><div class="fb" aria-live="assertive"></div><button type="button" class="btn block" data-act="main" disabled>בדיקה</button></footer></div>`;
  const $ = (s) => root.querySelector(s);
  const exEl = $(".ex"), foot = $(".run-foot"), fb = $(".fb"), main = $("[data-act=main]");
  const progI = $(".prog i"), prog = $(".prog"), count = $(".run-count");

  function setReady(b) { ready = b; if (phase === "idle") main.disabled = !b; }
  function paintProgress() {
    const pct = Math.round((pos / queue.length) * 100);
    progI.style.width = pct + "%"; prog.setAttribute("aria-valuenow", pct);
    count.textContent = `${Math.min(pos + 1, queue.length)}/${queue.length}`;
  }
  function moment() {
    if (!moments) return;
    let m = pending; pending = null;
    if (!m && pos === 0 && !cur.retry) m = { kind: "wave", text: startLine };
    if (!m && !halfShown && total0 >= 6 && pos >= Math.floor(total0 / 2) && !cur.retry) { halfShown = true; m = { kind: "think", text: "חצי דרך. ממשיכים בקצב הזה." }; }
    if (!m || (pos - lastMoment < 2 && pos > 0)) return;
    lastMoment = pos;
    if (m.sound) sfx(m.sound);
    martin(foot, m.kind, m.text);
  }
  function show() {
    if (pos >= queue.length) return finish();
    cur = queue[pos]; phase = "idle"; ready = false;
    clearMartin(foot);
    foot.dataset.state = "idle"; fb.innerHTML = ""; main.disabled = true; main.textContent = "בדיקה"; main.className = "btn block";
    exEl.innerHTML = ""; exEl.className = "ex t-" + cur.ex.type;
    exEl.api = { setReady, autoCheck: () => setTimeout(() => check(), 250), press: () => press() };
    exEl.keyHandler = null;
    ctrl = B[cur.ex.type](cur.ex, exEl);
    paintProgress();
    exEl.scrollTop = 0; window.scrollTo?.(0, 0);
    if (cur.retry) exEl.insertAdjacentHTML("afterbegin", `<p class="retry-note">עוד פעם, כדי שיישאר</p>`);
    moment();
  }
  function feedback(r, st) {
    let msg = "";
    if (r.title) msg = `<strong>${esc(r.title)}</strong>`;
    else if (st === "ok") msg = `<strong>${rand(OK_MSG)}</strong>`;
    else if (st === "almost") msg = `<strong>כמעט! שימו לב לסימנים</strong>`;
    else msg = `<strong>לא בדיוק</strong>`;
    if (r.correct) msg += `<span>${r.label || (st === "almost" ? "הכתיב הנכון" : "התשובה הנכונה")}: ${r.correct}</span>`;
    if (r.note) msg += `<span>${esc(r.note)}</span>`;
    const ex = cur.ex;
    const expl = explanationOf(ex) || r.fallbackExpl || "";
    if (expl) msg += `<p class="expl"><b>הסבר:</b> ${mix(expl)}</p>`;
    const t = translationOf(ex);
    if (t) msg += `<p class="trans"><b>תרגום:</b> ${t.ro && !/^(mcq|cloze|tf)$/.test(ex.type) ? `${ro(t.ro)} = ` : ""}${he(t.he)}</p>`;
    fb.innerHTML = msg;
  }
  function check() {
    if (phase !== "idle" || !ready) return;
    const r = ctrl.check();
    phase = "checked";
    const counted = !r.uncounted;
    const firstTry = !cur.retry && counted;
    if (firstTry) { firstTotal++; if (r.ok) firstOk++; }
    onResult?.({ ex: cur.ex, ok: r.ok, almost: !!r.almost, first: firstTry, uncounted: !!r.uncounted, correct: r.correct, note: r.note, typed: r.typed });
    const st = r.ok ? (r.almost ? "almost" : "ok") : "bad";
    if (!r.silent) sfx(r.ok ? "correct" : "wrong");
    if (counted) {
      if (r.ok) { okRun++; badRun = 0; if (okRun % 5 === 0) pending = { kind: "cheer", text: `${okRun} תשובות נכונות ברצף. כל הכבוד!`, sound: "streak" }; }
      else { badRun++; okRun = 0; if (badRun >= 2) { badRun = 0; pending = { kind: "oops", text: "שתי טעויות ברצף, זה בסדר. כך לומדים. עוד רגע זה יסתדר." }; } }
    }
    foot.dataset.state = st;
    feedback(r, st);
    if (!r.ok && !cur.retry && !r.noRetry) queue.push({ ex: cur.ex, retry: true });
    main.disabled = false; main.textContent = pos + 1 >= queue.length ? "סיום" : "המשך";
    main.className = "btn block " + (st === "bad" ? "" : "good");
    main.focus({ preventScroll: true });
  }
  function next() { pos++; show(); }
  function press() { if (phase === "idle") check(); else if (phase === "checked") next(); }
  function finish() {
    phase = "done";
    clearMartin(foot);
    stopAudio(false);
    sfx("complete");
    onFinish?.({ total: total0, firstTotal, firstOk });
  }
  main.addEventListener("click", press);
  root.addEventListener("keydown", (e) => {
    if (e.target.matches("input,textarea")) return;
    if (exEl.keyHandler && phase === "idle" && exEl.keyHandler(e)) { e.preventDefault(); return; }
    if (e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); press(); }
  });
  $("[data-act=close]").addEventListener("click", async () => {
    if (phase === "done") return onExit?.();
    if (await confirmDialog("לצאת באמצע? ההתקדמות בשיעור הזה לא תישמר.", { ok: "יציאה", cancel: "להמשיך לתרגל", danger: true })) onExit?.();
  });
  if (!queue.length) { finish(); return { stop() {} }; }
  show();
  return { stop() { phase = "done"; stopAudio(false); } };
}
