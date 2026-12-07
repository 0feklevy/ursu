import * as store from "../store.js";
import { loadWords, THEMES, POS, GENDER } from "../data.js";
import { searchKey } from "../text.js";
import { esc, ro, mix, fmt } from "../util.js";
import { wordTile, roWithAudio, audioBtn, toast } from "../ui.js";
import { newCard } from "../srs.js";
import { checkAchievements } from "../achievements.js";

const F = { q: "", theme: "", level: "", mine: false };
const PAGE = 48;

export async function render(root) {
  const { list } = await loadWords();
  let shown = PAGE;
  root.innerHTML = `<div class="page"><h1 tabindex="-1">מילים</h1>
  <form class="filters" role="search" onsubmit="return false">
    <label class="sr-only" for="q">חיפוש</label><input id="q" type="search" class="inp" placeholder="חיפוש ברומנית או בעברית" value="${esc(F.q)}" autocomplete="off">
    <label class="sr-only" for="th">נושא</label><select id="th" class="inp"><option value="">כל הנושאים</option>${Object.entries(THEMES).map(([k, v]) => `<option value="${k}" ${F.theme === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <label class="sr-only" for="lv">רמה</label><select id="lv" class="inp"><option value="">כל הרמות</option>${["A1", "A2", "B1"].map((l) => `<option ${F.level === l ? "selected" : ""}>${l}</option>`).join("")}</select>
    <label class="chk"><input type="checkbox" id="mine" ${F.mine ? "checked" : ""}> רק מילים שלי</label>
  </form>
  <p class="note" id="count" aria-live="polite"></p>
  <div class="wgrid" id="grid"></div><div class="center"><button class="btn secondary" id="more" hidden>להציג עוד</button></div></div>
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
    grid.innerHTML = filtered.slice(0, shown).map((w) => `<button type="button" class="wcard" data-id="${w.id}">${wordTile(w)}<span class="wc-ro">${ro(w.ro)}</span><span class="wc-he">${mix(w.he)}</span>${s.words[w.id] ? `<span class="badge" title="בכרטיסיות">✓</span>` : ""}</button>`).join("") || `<p class="empty">לא נמצאו מילים. נסו חיפוש אחר.</p>`;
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
