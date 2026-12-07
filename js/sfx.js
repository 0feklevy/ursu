// Short sound effects (Kenney, CC0). Off when the user turns sounds off or prefers reduced motion is irrelevant here:
// the only switch is the "hai.sound" setting (default on). Volumes stay below speech.
const VOL = { tap: 0.3, tick: 0.3, flip: 0.3, correct: 0.5, wrong: 0.5, match: 0.5, complete: 0.6, streak: 0.6, levelup: 0.6, achievement: 0.6 };
const cache = {};
export const soundOn = () => localStorage.getItem("hai.sound") !== "off";
export function setSound(on) { localStorage.setItem("hai.sound", on ? "on" : "off"); }
export function sfx(name) {
  if (!soundOn() || !(name in VOL)) return;
  try {
    const a = (cache[name] ||= new Audio(`sfx/${name}.m4a`));
    a.volume = VOL[name];
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch (e) { /* audio unavailable */ }
}
