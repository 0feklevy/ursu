// Short sound effects (Kenney, CC0) and vibration patterns.
// Sound: the "hai.sound" setting (default on). Vibration: the "hai.vibrate" setting (default on).
// Nothing plays before the first user gesture (browsers block it, and it would be rude).
const VOL = { tap: 0.3, tick: 0.3, flip: 0.3, correct: 0.5, wrong: 0.5, match: 0.5, complete: 0.6, streak: 0.6, levelup: 0.6, achievement: 0.6 };
const BUZZ = { correct: [18], match: [12], wrong: [45, 70, 45], complete: [30, 50, 30, 50, 90], streak: [20, 40, 20, 40, 60], levelup: [40, 60, 40, 60, 120], achievement: [25, 40, 25], flip: [8] };
const cache = {};
let gestured = false;
for (const ev of ["pointerdown", "keydown", "touchstart", "click"]) addEventListener(ev, () => { gestured = true; }, { capture: true, passive: true });
const active = () => gestured || !!navigator.userActivation?.hasBeenActive;

export const soundOn = () => localStorage.getItem("hai.sound") !== "off";
export function setSound(on) { localStorage.setItem("hai.sound", on ? "on" : "off"); }
export const vibeOn = () => localStorage.getItem("hai.vibrate") !== "off";
export function setVibe(on) { localStorage.setItem("hai.vibrate", on ? "on" : "off"); }
export const vibeSupported = () => typeof navigator.vibrate === "function";

export function buzz(name) {
  if (!vibeOn() || !vibeSupported() || !active() || !(name in BUZZ)) return;
  try { navigator.vibrate(BUZZ[name]); } catch (e) { /* not allowed */ }
}

export function sfx(name) {
  if (!(name in VOL) || !active()) return;
  buzz(name);
  if (!soundOn()) return;
  try {
    const a = (cache[name] ||= new Audio(`sfx/${name}.m4a`));
    a.volume = VOL[name];
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch (e) { /* audio unavailable */ }
}
