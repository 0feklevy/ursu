import * as store from "../store.js";
import { fmt } from "../util.js";
import { dueCount } from "./dashboard.js";

export async function render(root) {
  const s = store.get();
  const due = dueCount(s);
  const mine = Object.keys(s.words).length;
  root.innerHTML = `<div class="page"><h1 tabindex="-1">תרגול</h1><p class="lead">חזרה על מילים ושאלות מעורבות, בקצב שלכם.</p>
  <div class="two">
    <section class="card"><h2>כרטיסיות</h2><p>${!mine ? "עוד אין מילים בכרטיסיות. מילים נכנסות אחרי שיעורים, ואפשר להוסיף גם מילים משלכם." : due ? `${fmt(due)} ${due === 1 ? "מילה מחכה" : "מילים מחכות"} לחזרה.` : "אין חזרות כרגע. אפשר לתרגל בכל זאת."}</p><a class="btn block ${due ? "good" : ""}" href="#/flashcards">לכרטיסיות</a></section>
    <section class="card"><h2>חידון מהיר</h2><p>עשר שאלות מעורבות על מילים: תרגום, שמיעה, כתיבה ודיבור.</p><a class="btn block" href="#/quiz">לחידון</a></section>
  </div>
  <section class="card"><h2>המילים שלי</h2><p>רוצים לתרגל מילה שלא נמצאת ברשימה? הוסיפו כרטיס משלכם, והוא יופיע בכרטיסיות ובחידון.</p><a class="btn secondary" href="#/words/mine">להוספת מילה</a></section></div>`;
}
