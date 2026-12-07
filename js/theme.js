// Manual light/dark toggle. Default follows prefers-color-scheme (see css/site.css).
const KEY = "hai.theme";
const mq = window.matchMedia("(prefers-color-scheme: dark)");

export function effectiveTheme() {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : mq.matches ? "dark" : "light";
}

export function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(KEY, t); } catch (e) {}
}

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

export function initThemeToggle(btn) {
  if (!btn) return;
  const paint = () => {
    const dark = effectiveTheme() === "dark";
    btn.innerHTML = dark ? SUN : MOON;
    btn.setAttribute("aria-label", dark ? "מעבר למצב בהיר" : "מעבר למצב כהה");
    btn.title = btn.getAttribute("aria-label");
  };
  btn.addEventListener("click", () => { setTheme(effectiveTheme() === "dark" ? "light" : "dark"); paint(); });
  mq.addEventListener("change", paint);
  paint();
}
