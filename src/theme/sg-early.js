/* Flynn Notes – early appearance.
   Runs in <head>, before the stylesheets, so the first paint already has the saved skin, accent, mode and background pattern.
   shared.js (applyPrefsToRoot) writes "sg-appearance"; chrome.storage prefs remain the source of truth.
   This is an external file because Manifest V3 pages cannot run inline scripts. */
(() => {
  const r0 = document.documentElement;
  try {
    const a = JSON.parse(localStorage.getItem('sg-appearance') || 'null'), r = document.documentElement;
    if (!a) return;
    if (a.bg) r.dataset.bg = a.bg;                                           // Stitch canvas pattern (ignored by other skins)
    if (a.strength) r.dataset.bgStrength = a.strength;
    if (a.spot) r.dataset.bgSpot = a.spot;
    const n = +a.size; if (n >= 12 && n <= 64) r.style.setProperty('--dot-size', n + 'px');
    if (a.motion) r.dataset.motion = a.motion;
    if (a.theme) r.dataset.theme = a.theme; else delete r.dataset.theme;   // "" = Auto, follows the system
    if (a.theme === 'anime') { delete r.dataset.skin; delete r.dataset.accent; return; }
    if (a.skin === 'stitch') r.dataset.skin = 'stitch'; else delete r.dataset.skin;
    if (a.accent) r.dataset.accent = a.accent;
  } catch (e) {
  } finally {
    // soft-glass.js applies its own saved look when it loads (deferred). theme/sg-sync.js puts this look back.
    window.__sgLook = { theme: r0.dataset.theme, accent: r0.dataset.accent, motion: r0.dataset.motion };
  }
})();
