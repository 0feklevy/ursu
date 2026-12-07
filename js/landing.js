import { initThemeToggle } from "./theme.js";
import { register as registerOffline } from "./offline.js";
initThemeToggle(document.getElementById("theme-toggle"));

// Decorative heatmap in the profile preview (static pattern, not real data)
const hm = document.getElementById("mock-hm");
if (hm) {
  const pattern = [0,2,3,0,1,4,2, 1,0,3,3,2,0,1, 2,4,1,0,0,3,2, 0,1,2,4,3,1,0, 3,2,0,1,2,4,3, 1,3,4,2,0,1,2, 2,0,1,3,4,2,1, 0,3,2,1,4,3,0, 1,2,4,0,3,2,1, 3,1,2,4,2,0,3, 0,2,3,1,4,3,2, 2,4,1,2,3,0,0];
  hm.innerHTML = pattern.map((l) => `<i class="${l ? "l" + l : ""}"></i>`).join("");
}
registerOffline();
