// Player settings, kept between visits.
const KEY = 'house-walk-settings';

export const DEFAULTS = {
  look: 1, speed: 1, fov: 52, resolution: 0, shadows: true, bob: true, invert: false, stats: false, gun: true, fly: false,
};

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    // Only known settings of the right type are used. Flying never survives a restart.
    const good = Object.keys(DEFAULTS).filter((k) => typeof saved[k] === typeof DEFAULTS[k]);
    return { ...DEFAULTS, ...Object.fromEntries(good.map((k) => [k, saved[k]])), fly: false };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* Storage can be full or blocked; the game works without it. */ }
}
