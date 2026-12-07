// Martin the bear: a short line above the lesson footer at natural moments. Never blocks, skippable, auto-hides.
// Animated SVGs when motion is fine, the still pose when the user prefers reduced motion.
const POSE = { wave: "bear_wave", cheer: "bear_cheer", oops: "bear_oops", think: "bear_think" };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const bearSrc = (kind) => `img/bear/${POSE[kind] || "bear_wave"}${reduced() ? "" : "_anim"}.svg`;

let timer = 0;
export function martin(host, kind, text, ms = 4200) {
  if (!host) return;
  clear(host);
  const el = document.createElement("div");
  el.className = "martin";
  el.setAttribute("role", "status");
  el.innerHTML = `<img src="${bearSrc(kind)}" alt="" width="56" height="56"><span class="m-t"></span><button type="button" class="m-x" aria-label="הסתרה"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  el.querySelector(".m-t").textContent = text;
  el.querySelector(".m-x").addEventListener("click", () => el.remove());
  host.appendChild(el);
  clearTimeout(timer);
  timer = setTimeout(() => el.remove(), ms);
}
export function clear(host) { host?.querySelectorAll(".martin").forEach((n) => n.remove()); }
