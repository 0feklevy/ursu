import { initThemeToggle } from "./theme.js";
import { register as registerOffline } from "./offline.js";
import { speak } from "./audio.js";
import { sfx } from "./sfx.js";
initThemeToggle(document.getElementById("theme-toggle"));

// the sample question in the hero: a real answer, with the recording
const form = document.getElementById("try");
if (form) {
  const fb = document.getElementById("try-fb");
  form.querySelectorAll(".opt").forEach((b) => {
    b.addEventListener("click", () => {
      const ok = b.dataset.ok === "1";
      form.querySelectorAll(".opt").forEach((x) => { x.classList.remove("right", "wrong"); if (ok) x.disabled = true; });
      b.classList.add(ok ? "right" : "wrong");
      sfx(ok ? "correct" : "wrong");
      speak(b.textContent.trim(), { autoSlow: false }).catch(() => {});
      fb.dataset.state = ok ? "ok" : "bad";
      fb.textContent = ok
        ? "נכון. dimineață = בוקר. ככה נראה כל תרגיל באתר."
        : b.textContent.includes("Noapte") ? "זה לילה טוב. noapte = לילה. נסו שוב." : "זה להתראות. נסו שוב.";
    });
  });
}
registerOffline();
