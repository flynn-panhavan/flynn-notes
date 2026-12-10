/* Flynn Notes - keeps the saved look when the Soft Glass kit starts.
   soft-glass.js (deferred) applies its own appearance (theme, accent, motion) as soon as it loads, which can
   be after the saved preferences were already applied. Flynn Notes keeps its look in chrome.storage and in the
   sg-appearance mirror read by theme/sg-early.js, so this file (loaded right after soft-glass.js) puts it back:
   - preferences already applied: apply them again (shared.js applyPrefsToRoot);
   - not yet applied: restore what sg-early.js set before first paint (they apply a moment later). */
(() => {
  const r = document.documentElement;
  if (window.__sgLastPrefs && typeof applyPrefsToRoot === 'function') {
    applyPrefsToRoot(window.__sgLastPrefs, { persist: false });
    return;
  }
  const k = window.__sgLook;
  if (!k) return;
  for (const n of ['theme', 'accent', 'motion']) { if (k[n] == null) delete r.dataset[n]; else r.dataset[n] = k[n]; }
})();
