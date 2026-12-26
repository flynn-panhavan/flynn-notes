# Theming

Flynn Notes follows the Soft Glass design system (the kit in `src/theme/soft-glass/`; "Ember" is the saved name of its default skin, and Stitch is the alternate skin). Colors live only in `src/theme/soft-glass/soft-glass.css` (Soft Glass, called Ember in saved settings) and `src/theme/skin-stitch.css` (Stitch) as `light-dark()` design tokens. Application CSS must use `var(--token)` and never hard-coded colors.

- Switch skin with `data-skin="stitch"` on `<html>`; leave it off for Ember.
- Switch accent with `data-accent="terracotta | blue | lavender | teal"` (terracotta is Ink under Stitch).
- Switch mode with `data-theme="light | dark"`; leave it off to follow the system (**Auto**).
- White text sits on `--accent-fill` (Ember) or `--accent` with `--on-accent` (Stitch), never on a raw light accent.
- Stitch background: `data-bg="dots | grid | rects | cubes | hex | crosses | lines | none"`, `--dot-size` (12 to 64 px), `data-bg-strength="soft | normal | bold"` and `data-bg-spot="on | off"` on `<html>`. Each pattern is one `[data-bg="x"]` rule in `skin-stitch.css` (an SVG mask shape painted with `--bg-ink`). To add one, add that rule, its key to `BGS` in `shared.js` and `BG_LIST` in `options.js`, and to the `sg-early.js` allow-list if needed. Draw lines with `vector-effect="non-scaling-stroke"` so they stay 1 px at every size.
- Preferences are saved in `chrome.storage.local` (`prefs.skin`, `prefs.accent`, `prefs.theme`, `prefs.bg`, `prefs.bgSize`, `prefs.bgStrength`, `prefs.bgSpot`). `shared.js` also mirrors them to `localStorage["sg-appearance"]`, and `js/sg-early.js` reads that mirror in `<head>` so the first paint has the right look. It is an external file because Manifest V3 forbids inline scripts.
- To add an accent, copy any accent block in `src/theme/soft-glass/soft-glass.css` and its `data-accent-preview` copy in `theme.css` **and** in `skin-stitch.css` (Stitch, including its `data-accent-preview` block) and change the values.
- Anime Night keeps its own palette in `premium.css`. It ignores the skin and accent, and `shared.js` removes `data-skin` while it is active.
- The print sheet is always Ember and light, and never writes the saved look.

## Dropdowns

Wrap each `<select>` in `<div class="sg-select">`; size it in `src/shared/css/dropdown.css`. The dropdown code in `theme/soft-glass/soft-glass.js` has three local fixes (skips `hidden` options, Escape closes only the list, keeps the `title` tooltip). Re-apply them if the kit is copied in again.
