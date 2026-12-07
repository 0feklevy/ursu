// Exercise engine shared by lessons and the quiz.
// Supported: mcq, cloze, reform, listen_mcq, dialogue, tf, order, match, translate, dictation, conj, speak.
import { esc, ro, he, mix, shuffle, hasHebrew } from "./util.js";
import { checkText, strict } from "./text.js";
import { audioBtn, icon, confirmDialog } from "./ui.js";
import { speak } from "./audio.js";
import { sfx } from "./sfx.js";

export const SUPPORTED = new Set(["mcq", "cloze", "reform", "listen_mcq", "dialogue", "tf", "order", "match", "translate", "dictation", "conj", "speak"]);
const TENSE = { prezent: "prezent (הווה)", perfect_compus: "perfect compus (עבר מורכב)", imperfect: "imperfect (עבר מתמשך)", viitor: "viitor (עתיד)", conditional: "condițional (תנאי)", conjunctiv: "conjunctiv", imperativ: "imperativ (ציווי)" };
const OK_MSG = ["נכון!", "מצוין!", "יפה מאוד!", "בול!", "כל הכבוד!"];
const rand = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- builders: (ex, el, api) -> controller { check(), lock() } ----------
// check() -> { ok, almost?, correct: html shown when wrong }

function choiceBuilder(ex, el, { options, answer, head, after }) {
  el.innerHTML = `${head}<div class="opts" role="radiogroup" aria-label="אפשרויות">${options.map((o, i) => `<button type="button" class="opt" role="radio" aria-checked="false" data-i="${i}"><kbd class="k" aria-hidden="true">${i + 1}</kbd><span class="ot">${mix(o)}</span></button>`).join("")}</div>${after || ""}`;
  let sel = -1, locked = false;
  const btns = [...el.querySelectorAll(".opt")];
  const pick = (i) => {
    if (locked) return;
    sel = i;
    btns.forEach((b, j) => { b.classList.toggle("sel", j === i); b.setAttribute("aria-checked", j === i); });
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
    const sentence = esc(ex.ro).replace("___", '<span class="blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>');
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
      return `<div class="dl ${l.speaker === "A" ? "a" : "b"}"><span class="who">${esc(l.speaker)}</span><div class="bubble"><span dir="ltr" lang="ro">${esc(l.ro).replace("___", '<span class="blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>')}</span>${!blank && l.he ? `<small>${he(l.he)}</small>` : ""}</div></div>`;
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
    const pick = (b) => { if (locked) return; sel = b.dataset.v === "1"; btns.forEach((x) => { x.classList.toggle("sel", x === b); x.setAttribute("aria-checked", x === b); }); el.api.setReady(true); };
    btns.forEach((b) => b.addEventListener("click", () => pick(b)));
    el.keyHandler = (e) => { if (e.key === "1") { pick(btns[0]); return true; } if (e.key === "2") { pick(btns[1]); return true; } };
    const ans = ex.answer_bool ?? ex.answer;
    return { check() { locked = true; btns.forEach((b) => { b.disabled = true; const v = b.dataset.v === "1"; if (v === ans) b.classList.add("right"); else if (v === sel) b.classList.add("wrong"); }); return { ok: sel === ans, correct: ans ? "נכון" : "לא נכון" }; } };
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
    let a = null, errors = 0, done = 0, resolveFn;
    el.addEventListener("click", (e) => {
      const b = e.target.closest(".mt"); if (!b || b.disabled) return;
      const side = b.parentElement.dataset.side;
      if (a && a.parentElement.dataset.side === side) { a.classList.remove("sel"); a = b; b.classList.add("sel"); return; }
      if (!a) { a = b; b.classList.add("sel"); return; }
      const first = a; a = null; first.classList.remove("sel");
      if (first.dataset.i === b.dataset.i) {
        [first, b].forEach((x) => { x.classList.add("right"); x.disabled = true; });
        sfx("match");
        if (++done === pairs.length) { el.api.setReady(true); el.api.autoCheck(); }
      } else {
        errors++;
        sfx("wrong");
        [first, b].forEach((x) => { x.classList.add("wrong"); setTimeout(() => x.classList.remove("wrong"), 500); });
      }
    });
    return { check() { return { ok: errors === 0, correct: "", noRetry: true, note: errors ? `היו ${errors} טעויות בהתאמה.` : "" }; } };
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
    el.innerHTML = `<h2 class="q">אמרו בקול</h2><p class="sentence big" dir="ltr" lang="ro">${esc(ex.ro)}</p>${ex.he ? `<p class="q-he">${he(ex.he)}</p>` : ""}<p class="listen">${audioBtn(ex.ro, "השמעה", "big")}</p><p class="note">הקריאו את המשפט בקול, ואז המשיכו. האתר לא מקליט ולא בודק הגייה.</p>`;
    el.api.setReady(true);
    return { check() { return { ok: true, uncounted: true, correct: "" }; } };
  },
};

// ---------- runner ----------
export function runExercises(root, list, { onResult, onFinish, onExit, title = "" }) {
  const items = list.filter((e) => SUPPORTED.has(e.type)).map((ex) => ({ ex, retry: false }));
  let queue = items.slice(), pos = 0, phase = "idle", ctrl = null, ready = false, firstTotal = 0, firstOk = 0, cur = null;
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
  function show() {
    if (pos >= queue.length) return finish();
    cur = queue[pos]; phase = "idle"; ready = false;
    foot.dataset.state = "idle"; fb.innerHTML = ""; main.disabled = true; main.textContent = "בדיקה"; main.className = "btn block";
    exEl.innerHTML = ""; exEl.className = "ex t-" + cur.ex.type;
    exEl.api = { setReady, autoCheck: () => setTimeout(() => check(), 250), press: () => press() };
    exEl.keyHandler = null;
    ctrl = B[cur.ex.type](cur.ex, exEl);
    paintProgress();
    exEl.scrollTop = 0; window.scrollTo?.(0, 0);
    if (cur.retry) exEl.insertAdjacentHTML("afterbegin", `<p class="retry-note">עוד פעם, כדי שיישאר</p>`);
  }
  function check() {
    if (phase !== "idle" || !ready) return;
    const r = ctrl.check();
    phase = "checked";
    const first = !cur.retry && !r.uncounted;
    if (first) { firstTotal++; if (r.ok) firstOk++; }
    onResult?.({ ex: cur.ex, ok: r.ok, almost: !!r.almost, first, uncounted: !!r.uncounted });
    const st = r.ok ? (r.almost ? "almost" : "ok") : "bad";
    if (!r.noRetry) sfx(r.ok ? "correct" : "wrong");
    foot.dataset.state = st;
    let msg = "";
    if (st === "ok") msg = `<strong>${rand(OK_MSG)}</strong>`;
    else if (st === "almost") msg = `<strong>כמעט! שימו לב לסימנים</strong><span>הכתיב הנכון: ${r.correct}</span>`;
    else msg = `<strong>לא בדיוק</strong>${r.correct ? `<span>התשובה הנכונה: ${r.correct}</span>` : ""}`;
    if (r.note) msg += `<span>${esc(r.note)}</span>`;
    if (cur.ex.explain_he) msg += `<p class="expl">${mix(cur.ex.explain_he)}</p>`;
    fb.innerHTML = msg;
    if (!r.ok && !cur.retry && !r.noRetry) queue.push({ ex: cur.ex, retry: true });
    main.disabled = false; main.textContent = pos + 1 >= queue.length ? "סיום" : "המשך";
    main.className = "btn block " + (st === "bad" ? "" : "good");
    main.focus({ preventScroll: true });
  }
  function next() { pos++; show(); }
  function press() { if (phase === "idle") check(); else if (phase === "checked") next(); }
  function finish() {
    phase = "done";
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
  return { stop() { phase = "done"; } };
}
