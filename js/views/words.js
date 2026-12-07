import * as store from "../store.js";
import { loadWords, THEMES, POS, GENDER } from "../data.js";
import { searchKey } from "../text.js";
import { esc, ro, he as heT, mix, fmt } from "../util.js";
import { wordTile, roWithAudio, audioBtn, toast, icon, confirmDialog } from "../ui.js";
import { newCard } from "../srs.js";
import { checkAchievements } from "../achievements.js";

const F = { q: "", theme: "", level: "", mine: false, tab: "all" };
const PAGE = 48;

export async function render(root, params = []) {
  const { list } = await loadWords();
  let shown = PAGE;
  if (params[0] === "mine") F.tab = "mine";
  const nOwn = () => Object.keys(store.get().custom || {}).length;
  root.innerHTML = `<div class="page"><h1 tabindex="-1">מילים</h1>
  <div class="seg" role="tablist" aria-label="תצוגת מילים"><button type="button" role="tab" id="t-all" aria-controls="p-all" aria-selected="${F.tab === "all"}">כל המילים</button><button type="button" role="tab" id="t-mine" aria-controls="p-mine" aria-selected="${F.tab === "mine"}">המילים שלי <span class="chip" id="own-n">${fmt(nOwn())}</span></button></div>
  <div id="p-all" role="tabpanel" aria-labelledby="t-all" ${F.tab === "all" ? "" : "hidden"}>
  <form class="filters" role="search" onsubmit="return false">
    <label class="sr-only" for="q">חיפוש</label><input id="q" type="search" class="inp" placeholder="חיפוש ברומנית או בעברית" value="${esc(F.q)}" autocomplete="off">
    <label class="sr-only" for="th">נושא</label><select id="th" class="inp"><option value="">כל הנושאים</option>${Object.entries(THEMES).map(([k, v]) => `<option value="${k}" ${F.theme === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <label class="sr-only" for="lv">רמה</label><select id="lv" class="inp"><option value="">כל הרמות</option>${["A1", "A2", "B1"].map((l) => `<option ${F.level === l ? "selected" : ""}>${l}</option>`).join("")}</select>
    <label class="chk"><input type="checkbox" id="mine" ${F.mine ? "checked" : ""}> רק מה שבכרטיסיות</label>
  </form>
  <p class="note" id="count" aria-live="polite"></p>
  <div class="wgrid" id="grid"></div><div class="center"><button class="btn secondary" id="more" hidden>להציג עוד</button></div></div>
  <div id="p-mine" role="tabpanel" aria-labelledby="t-mine" ${F.tab === "mine" ? "" : "hidden"}></div></div>
  <dialog class="dlg word-dlg" id="wd" aria-label="פרטי מילה"></dialog>`;
  const $ = (s) => root.querySelector(s), grid = $("#grid"), more = $("#more");
  let filtered = [];
  function apply() {
    const s = store.get();
    const k = searchKey(F.q);
    filtered = list.filter((w) => (!F.theme || w.theme === F.theme) && (!F.level || w.level === F.level) && (!F.mine || s.words[w.id]) && (!k || w._k.includes(k)));
    shown = PAGE; draw();
  }
  function draw() {
    const s = store.get();
    $("#count").textContent = `${fmt(filtered.length)} מילים`;
    grid.innerHTML = filtered.slice(0, shown).map((w) => `<button type="button" class="wcard" data-id="${w.id}">${wordTile(w)}<span class="wc-ro">${ro(w.ro)}</span><span class="wc-he">${mix(w.he)}</span>${s.words[w.id] ? `<span class="badge" title="בכרטיסיות">${icon("check")}</span>` : ""}</button>`).join("") || `<p class="empty">לא נמצאו מילים. נסו חיפוש אחר.</p>`;
    more.hidden = shown >= filtered.length;
  }
  $("#q").addEventListener("input", (e) => { F.q = e.target.value; apply(); });
  $("#th").addEventListener("change", (e) => { F.theme = e.target.value; apply(); });
  $("#lv").addEventListener("change", (e) => { F.level = e.target.value; apply(); });
  $("#mine").addEventListener("change", (e) => { F.mine = e.target.checked; apply(); });
  more.addEventListener("click", () => { shown += PAGE; draw(); });
  const dlg = $("#wd");
  grid.addEventListener("click", (e) => { const b = e.target.closest(".wcard"); if (b) openWord(dlg, list.find((w) => w.id === b.dataset.id), draw); });
  apply();
  const setTab = (t) => {
    F.tab = t;
    $("#t-all").setAttribute("aria-selected", t === "all"); $("#t-mine").setAttribute("aria-selected", t === "mine");
    $("#p-all").hidden = t !== "all"; $("#p-mine").hidden = t !== "mine";
    if (t === "mine") mineView($("#p-mine"), () => { $("#own-n").textContent = fmt(nOwn()); });
  };
  $("#t-all").onclick = () => setTab("all");
  $("#t-mine").onclick = () => setTab("mine");
  const tl = root.querySelector("[role=tablist]");
  tl.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const t = F.tab === "all" ? "mine" : "all"; setTab(t); $(`#t-${t}`).focus(); } });
  if (F.tab === "mine") setTab("mine");
}

// ---------- own cards ----------
function mineView(box, onChange) {
  let editing = null;
  const draw = (focus) => {
    const own = Object.values(store.get().custom || {}).sort((a, b) => (b.at || "").localeCompare(a.at || "") || b.id.localeCompare(a.id));
    const e = editing ? store.get().custom[editing] : null;
    box.innerHTML = `<p class="lead">הוסיפו מילים וביטויים משלכם. הם נכנסים לכרטיסיות ולחידון, ומתוזמנים לחזרה כמו כל מילה אחרת.</p>
    <form class="card cf" id="cf" novalidate aria-labelledby="cf-h"><h2 id="cf-h">${e ? "עריכת כרטיס" : "כרטיס חדש"}</h2>
      <div class="cf-g"><div><label for="c-ro">ברומנית</label><input id="c-ro" class="inp" dir="ltr" lang="ro" maxlength="80" required autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(e?.ro || "")}" placeholder="de exemplu: a închiria"></div>
      <div><label for="c-he">בעברית</label><input id="c-he" class="inp" maxlength="80" required autocomplete="off" value="${esc(e?.he || "")}" placeholder="לשכור"></div></div>
      <div class="cf-g"><div><label for="c-xr">משפט לדוגמה (לא חובה)</label><input id="c-xr" class="inp" dir="ltr" lang="ro" maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(e?.ex_ro || "")}"></div>
      <div><label for="c-xh">תרגום המשפט (לא חובה)</label><input id="c-xh" class="inp" maxlength="200" autocomplete="off" value="${esc(e?.ex_he || "")}"></div></div>
      <p class="form-err" id="c-err" role="alert"></p>
      <div class="row2"><button class="btn good" type="submit">${e ? "שמירה" : "הוספת כרטיס"}</button>${e ? `<button class="btn secondary" type="button" id="c-cancel">ביטול</button>` : ""}</div></form>
    ${own.length ? `<ul class="own" aria-label="הכרטיסים שלי">${own.map((c) => `<li class="own-i card" data-id="${esc(c.id)}"><div class="own-t"><span class="ro-line"><b>${ro(c.ro)}</b>${audioBtn(c.ro)}</span><span class="own-he">${heT(c.he)}</span>${c.ex_ro ? `<span class="own-ex">${ro(c.ex_ro)}${c.ex_he ? ` · ${heT(c.ex_he)}` : ""}</span>` : ""}</div><div class="own-a"><button type="button" class="icon-btn" data-edit="${esc(c.id)}" aria-label="עריכת ${esc(c.ro)}">${icon("edit")}</button><button type="button" class="icon-btn" data-del="${esc(c.id)}" aria-label="מחיקת ${esc(c.ro)}">${icon("trash")}</button></div></li>`).join("")}</ul>` : `<p class="empty">עוד אין כרטיסים משלכם. מלאו את הטופס כדי להתחיל.</p>`}`;
    const $ = (x) => box.querySelector(x);
    $("#cf").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const v = { ro: $("#c-ro").value, he: $("#c-he").value, ex_ro: $("#c-xr").value, ex_he: $("#c-xh").value };
      if (!v.ro.trim() || !v.he.trim()) { $("#c-err").textContent = "צריך למלא גם את המילה ברומנית וגם את התרגום בעברית."; ($("#c-ro").value.trim() ? $("#c-he") : $("#c-ro")).focus(); return; }
      if (editing) { store.updateCustom(editing, v); toast("הכרטיס עודכן", "good"); editing = null; }
      else { store.addCustom(v); toast("הכרטיס נוסף לכרטיסיות", "good"); checkAchievements(); }
      onChange(); draw("#c-ro");
    });
    $("#c-cancel")?.addEventListener("click", () => { editing = null; draw("#c-ro"); });
    box.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { editing = b.dataset.edit; draw("#c-ro"); $("#cf").scrollIntoView({ block: "center" }); }));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      const c = store.get().custom[b.dataset.del]; if (!c) return;
      if (await confirmDialog(`למחוק את הכרטיס "${c.ro}"? גם ההתקדמות שלו בכרטיסיות תימחק.`, { ok: "מחיקה", cancel: "ביטול", danger: true })) { store.removeCustom(c.id); if (editing === c.id) editing = null; toast("הכרטיס נמחק"); onChange(); draw(); }
    }));
    if (focus) $(focus)?.focus({ preventScroll: true });
  };
  draw();
}

const PERSONS = ["eu", "tu", "el/ea", "noi", "voi", "ei/ele"];
function forms(w) {
  let h = "";
  if (w.pos === "noun") {
    const bits = [];
    if (w.gender) bits.push(`<li><span>מין</span><b>${GENDER[w.gender] || ""}</b></li>`);
    if (w.def) bits.push(`<li><span>מיודע</span><b>${ro(w.def)}</b></li>`);
    if (w.plural) bits.push(`<li><span>רבים</span><b>${ro(w.plural)}</b></li>`);
    h = bits.length ? `<ul class="kv">${bits.join("")}</ul>` : "";
  } else if (w.pos === "adj" && w.forms) {
    const lab = ["זכר יחיד", "נקבה יחידה", "זכר רבים", "נקבה רבים"];
    h = `<ul class="kv">${w.forms.map((f, i) => `<li><span>${lab[i] || ""}</span><b>${ro(f)}</b></li>`).join("")}</ul>`;
  } else if (w.pos === "verb") {
    h = (w.present ? `<p class="kv-h">הווה</p><ul class="kv cols">${w.present.map((f, i) => `<li><span dir="ltr" lang="ro">${PERSONS[i]}</span><b>${ro(f)}</b></li>`).join("")}</ul>` : "") + `<ul class="kv">${w.participle ? `<li><span>פעול (participiu)</span><b>${ro(w.participle)}</b></li>` : ""}${w.subj3 ? `<li><span>conjunctiv</span><b>${ro(w.subj3)}</b></li>` : ""}${w.imper2 ? `<li><span>ציווי</span><b>${ro(w.imper2)}</b></li>` : ""}</ul>`;
  }
  return h;
}

function openWord(dlg, w, onChange) {
  if (!w) return;
  const known = !!store.get().words[w.id];
  dlg.innerHTML = `<div class="wd"><button class="icon-btn wd-x" aria-label="סגירה" data-close>×</button>
    <div class="wd-top">${wordTile(w, "lg")}<div><h2 class="wd-ro">${roWithAudio(w.ro)}</h2><p class="wd-he">${mix(w.he)}</p><p><span class="chip">${POS[w.pos] || ""}</span> <span class="chip">${w.level}</span> <span class="chip">${THEMES[w.theme] || ""}</span></p></div></div>
    ${w.alts_he?.length ? `<p class="note">עוד משמעויות: ${w.alts_he.map(mix).join(", ")}</p>` : ""}
    ${forms(w)}
    ${w.ex_ro ? `<div class="wd-ex"><span class="ro-line">${ro(w.ex_ro)}${audioBtn(w.ex_ro)}</span><span>${mix(w.ex_he || "")}</span></div>` : ""}
    ${w.note_he ? `<p class="wd-note">${mix(w.note_he)}</p>` : ""}
    <div class="dlg-actions"><button class="btn ${known ? "secondary" : "good"}" data-add ${known ? "disabled" : ""}>${known ? "כבר בכרטיסיות" : "הוספה לכרטיסיות"}</button><button class="btn secondary" data-close>סגירה</button></div></div>`;
  dlg.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => dlg.close()));
  dlg.querySelector("[data-add]").onclick = (e) => {
    store.update((s) => { s.words[w.id] ||= newCard(); });
    checkAchievements(); toast("נוסף לכרטיסיות", "good"); dlg.close(); onChange();
  };
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }, { once: true });
  dlg.showModal();
}
