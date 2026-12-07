import * as store from "../store.js";
import { loadCurriculum, KIND_HE } from "../data.js";
import { mix, fmt } from "../util.js";
import { icon } from "../ui.js";
import { nextLesson } from "./dashboard.js";

export async function render(root) {
  const cur = await loadCurriculum();
  const s = store.get();
  const next = nextLesson(cur);
  const unitHtml = cur.units.map((u) => {
    const ls = u.sections.flatMap((x) => x.lessons);
    const dn = ls.filter((l) => s.lessons[l.id]?.done).length;
    const open = next && next._unit === u;
    return `<details class="unit card" ${open ? "open" : ""}><summary><span class="u-t"><b>${mix(u.title_he)}</b><small>${mix(u.subtitle_he || "")}</small></span><span class="u-p chip">${fmt(dn)}/${fmt(ls.length)}</span></summary>
      ${u.sections.map((sec) => `<div class="sec"><h3>${mix(sec.title_he)}</h3>${sec.goal_he ? `<p class="note">${mix(sec.goal_he)}</p>` : ""}<ol class="lessons">${sec.lessons.map((l) => {
        const d = s.lessons[l.id];
        const empty = !((l.cards?.length || 0) + (l.exercises?.length || 0));
        const cls = d?.done ? "done" : next && next.id === l.id ? "next" : "";
        return `<li class="${cls}">${empty ? `<span class="lrow off"><span class="dot">${icon("lock")}</span><span class="lt"><b>${mix(l.title_he)}</b><small>בקרוב</small></span></span>` : `<a class="lrow" href="#/lesson/${l.id}"><span class="dot">${d?.done ? icon("check") : ""}</span><span class="lt"><b>${mix(l.title_he)}</b><small>${KIND_HE[l.kind] || "שיעור"}${l.goal_he ? " · " + mix(l.goal_he).replace(/<[^>]+>/g, "") : ""}</small></span>${d?.done ? `<span class="chip">${d.best}%</span>` : cls === "next" ? `<span class="chip go">הבא</span>` : ""}</a>`}</li>`;
      }).join("")}</ol></div>`).join("")}
    </details>`;
  }).join("");
  root.innerHTML = `<div class="page"><h1 tabindex="-1">המסלול</h1><p class="lead">יחידות, פרקים ושיעורים. אפשר ללכת לפי הסדר או לקפוץ לכל שיעור.</p>${next ? `<a class="btn" href="#/lesson/${next.id}">להמשיך: ${mix(next.title_he)}</a>` : ""}<div class="units">${unitHtml}</div></div>`;
}
