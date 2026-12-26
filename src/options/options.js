"use strict";
/* Flynn Notes – settings page */

const $ = (s, r = document) => r.querySelector(s);
let prefs = { ...DEFAULT_PREFS },
  notes = {},
  recording = null,
  commands = [];
const toast = softToast;   // shared.js: Soft Glass toast
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
async function update(changes) {
  prefs = { ...prefs, ...changes };
  await savePrefs(prefs);
  applyPrefsToRoot(prefs);
}
const SAMPLE = "សួស្តី — Hello! <b>Write</b> something warm, 1234567890.";
const PAGE_COLORS = [
  ["", "Theme default"],
  ["#ffffff", "White"],
  ["#fffbe6", "Warm paper"],
  ["#eefaf3", "Mint"],
  ["#eaf4ff", "Sky"],
  ["#fff0f3", "Blush"],
  ["#f3efff", "Lavender"],
  ["#1e1f26", "Graphite"],
];

/* ---------- sections ---------- */
const head = (title, sub, extra = "") =>
  `<header class="ph row"><div class="grow"><h1>${title}</h1><p>${sub}</p></div>${extra}</header>`;
const livePreview = () => `
  <div class="card live"><div class="card-h"><h3>Live preview</h3><span class="muted">Updates as you change things</span></div>
    <div class="mini"><div class="mini-bar"><i></i><i></i><i></i><span>Weekend in Siem Reap</span></div>
      <div class="mini-page"><h4>Weekend in Siem Reap <i class="fa-solid fa-star star"></i></h4>
        <p>${SAMPLE}</p>
        <ul><li>Book the sunrise tour</li><li>Charge the camera</li></ul>
        <ul class="check"><li class="done">Pack the camera</li><li>Buy temple tickets</li></ul>
        <blockquote>The quick brown fox jumps over the lazy dog.</blockquote>
        <pre>const trip = plan('Angkor');</pre>
        <p>More ideas on <span class="lnk">this link</span>.</p></div></div></div>`;

const SKIN_LIST = [
  ["ember", "Soft Glass", "Warm ivory, glowing buttons, frosted bars"],
  ["stitch", "Stitch", "Cool grey canvas, pill buttons"],
];
const THEMES = [
  ["auto", "Auto", "Follows your system"],
  ["light", "Light", "Clean and bright"],
  ["dark", "Dark", "Easy on the eyes"],
  ["anime", "Anime Night", "Deep violet under the stars"],
];
const accentName = (k, l) => (k === "terracotta" && prefs.skin === "stitch" && prefs.theme !== "anime" ? "Ink" : l);
const ACCENT_LIST = [
  ["teal", "Teal"],
  ["terracotta", "Terracotta"],
  ["blue", "Blue"],
  ["lavender", "Lavender"],
];
const BG_LIST = [
  ["dots", "Dots"], ["grid", "Grid"], ["rects", "Rectangles"], ["cubes", "Cubes"],
  ["hex", "Hexagons"], ["crosses", "Crosses"], ["lines", "Diagonal"], ["none", "None"],
];
const BG_STRENGTH_LIST = [["soft", "Soft"], ["normal", "Normal"], ["bold", "Bold"]];
// Background settings belong to Stitch. Soft Glass keeps a flat canvas and Anime Night has its own sky.
const bgCard = () =>
  prefs.theme === "anime"
    ? ""
    : prefs.skin !== "stitch"
      ? `<div class="card"><div class="card-h"><h3>Background</h3><span class="muted">Stitch style only</span></div>
        <p class="muted">Pattern, size and strength belong to the Stitch style. Soft Glass keeps its flat, warm canvas.</p>
        <button class="outline" style="margin-top:14px" data-skin-pick="stitch"><i class="fa-solid fa-swatchbook"></i>Switch to Stitch</button></div>`
      : `<div class="card"><div class="card-h"><h3>Background</h3><span class="muted">The pattern behind the writing panel</span></div>
        <div class="picks bgs" role="radiogroup" aria-label="Background pattern">${BG_LIST.map(([k, l]) => `<button class="pick ${prefs.bg === k ? "on" : ""}" role="radio" aria-checked="${prefs.bg === k}" data-bg-pick="${k}"><span class="bg-pv" data-bg="${k}" aria-hidden="true">${k === "none" ? '<i class="fa-solid fa-ban"></i>' : ""}</span><b>${l}</b><span class="ck"><i class="fa-solid fa-check"></i></span></button>`).join("")}</div>
        <div class="slider" style="margin-top:18px"><span>Size</span><input type="range" id="bgSize" min="12" max="64" step="2" value="${prefs.bgSize}" aria-label="Pattern size"><output id="bgSizeV">${prefs.bgSize} px</output></div>
        <div class="bg-row"><span>Strength</span><div class="seg" role="radiogroup" aria-label="Pattern strength">${BG_STRENGTH_LIST.map(([k, l]) => `<button class="${prefs.bgStrength === k ? "on" : ""}" role="radio" aria-checked="${prefs.bgStrength === k}" data-bg-strength-pick="${k}">${l}</button>`).join("")}</div></div>
        <label class="sw-row" style="margin-top:6px"><span class="tx">Cursor spotlight<small>A darker glow in the pattern follows your pointer.</small></span>
          <span class="switch"><input type="checkbox" id="bgSpot" ${prefs.bgSpot !== false ? "checked" : ""}><i></i></span></label></div>`;

const mock = (k) =>
  `<span class="mock ${k}"><span class="mk-s"><i></i><i></i><i></i><i></i></span><span class="mk-m"><b></b><i></i><i class="s"></i><i></i></span></span>`;

function renderAppearance() {
  $("#appearance").innerHTML =
    head(
      "Appearance",
      "Pick the look of the side panel and the page you write on.",
      '<button class="outline" id="appearanceReset"><i class="fa-solid fa-rotate-left"></i>Reset appearance</button>',
    ) +
    `
    <div class="cols"><div class="stack">
      <div class="card"><div class="card-h"><h3>Style</h3><span class="muted">${prefs.theme === "anime" ? "Anime Night has its own look" : "Shapes, shadows and canvas"}</span></div>
        <div class="picks two" role="radiogroup" aria-label="Style">${SKIN_LIST.map(([k, l, d]) => `<button class="pick ${prefs.skin === k && prefs.theme !== "anime" ? "on" : ""}" role="radio" aria-checked="${prefs.skin === k}" data-skin-pick="${k}">${mock(k)}<b>${l}</b><small>${d}</small><span class="ck"><i class="fa-solid fa-check"></i></span></button>`).join("")}</div></div>
      ${bgCard()}
      <div class="card"><div class="card-h"><h3>Theme</h3></div>
        <div class="picks four">${THEMES.map(([k, l, d]) => `<button class="pick ${prefs.theme === k ? "on" : ""}" data-theme-pick="${k}">${mock(k)}<b>${l}</b><small>${d}</small><span class="ck"><i class="fa-solid fa-check"></i></span></button>`).join("")}</div></div>
      <div class="card"><div class="card-h"><h3>Accent</h3><span class="muted">${prefs.theme === "anime" ? "Anime Night has its own colors" : "Buttons, links, highlights"}</span></div>
        <div class="colors" role="radiogroup" aria-label="Accent color">${ACCENT_LIST.map(([k, l]) => `<button class="accent-sw ${prefs.accent === k ? "on" : ""}" data-accent-preview="${k}" data-accent-pick="${k}" role="radio" aria-checked="${prefs.accent === k}" aria-label="${accentName(k, l)}" title="${accentName(k, l)}"><i class="fa-solid fa-check"></i></button>`).join("")}</div></div>
      <div class="card"><div class="card-h"><h3>Writing page color</h3></div>
        <div class="colors">${PAGE_COLORS.map(([c, l]) => `<button class="dotc ${prefs.pageColor === c ? "on" : ""}" data-page="${c}" title="${l}" style="${c ? "background:" + c : ""}">${c ? "" : '<i class="fa-solid fa-ban"></i>'}</button>`).join("")}
          <label class="row" style="gap:10px"><input type="color" id="pageCustom" value="${prefs.pageColor || "#ffffff"}" title="Custom color"><span class="muted">Custom</span></label></div>
        <p class="muted" style="margin-top:16px">Changes the background behind your text. The default follows your theme.</p></div>
      <div class="card"><div class="card-h"><h3>Animation</h3><span class="muted">Panel and settings</span></div>
        <div class="sg-glide" id="motionSeg">${[
          ["full", "Lively"],
          ["subtle", "Subtle"],
          ["off", "Off"],
        ]
          .map(
            ([k, l]) =>
              `<button data-motion-pick="${k}" class="${prefs.motion === k ? "active" : ""}">${l}</button>`,
          )
          .join("")}</div>
        <p class="muted" style="margin-top:14px"><b>Lively</b> adds cascading lists, bouncy stars and checkboxes, and a smooth toolbar. <b>Subtle</b> keeps only quick fades. <b>Off</b> turns every animation off. Your system’s “reduce motion” setting is always respected.</p></div>
    </div><div class="stack sticky">${livePreview()}</div></div>`;
  $("#appearance").onclick = (e) => {
    const t = e.target.closest("[data-theme-pick]"),
      sk = e.target.closest("[data-skin-pick]"),
      ac = e.target.closest("[data-accent-pick]"),
      p = e.target.closest("[data-page]"),
      mo = e.target.closest("[data-motion-pick]"),
      bp = e.target.closest("[data-bg-pick]"),
      bs = e.target.closest("[data-bg-strength-pick]");
    if (mo)
      update({ motion: mo.dataset.motionPick }).then(() => toast(`Animation: ${mo.textContent}`));
    if (bp) update({ bg: bp.dataset.bgPick }).then(renderAppearance);
    if (bs) update({ bgStrength: bs.dataset.bgStrengthPick }).then(renderAppearance);
    if (ac) update({ accent: ac.dataset.accentPick }).then(renderAppearance);
    if (sk) update({ skin: sk.dataset.skinPick, ...(prefs.theme === "anime" ? { theme: "light" } : {}) }).then(renderAppearance);
    if (t) update({ theme: t.dataset.themePick }).then(renderAppearance);
    if (p) update({ pageColor: p.dataset.page }).then(renderAppearance);
  };
  SGM.glide($("#motionSeg"));
  $("#appearanceReset").onclick = async () => {
    const ok = await SGS.confirm({
      title: "Reset the appearance?", message: "Style, accent, theme and background go back to the defaults.",
      details: ["Your notes, fonts and shortcuts are not changed."], tone: "warn", confirmText: "Reset appearance",
    });
    if (!ok) return;
    await update({ skin: "ember", accent: "teal", theme: "light", bg: "dots", bgSize: 24, bgStrength: "normal", bgSpot: true });
    renderAppearance();
    toast("Appearance reset");
  };
  const bgSize = $("#bgSize");
  if (bgSize)
    bgSize.oninput = (e) => {
      $("#bgSizeV").textContent = e.target.value + " px";
      update({ bgSize: +e.target.value });
    };
  const bgSpot = $("#bgSpot");
  if (bgSpot) bgSpot.onchange = (e) => update({ bgSpot: e.target.checked });
  $("#pageCustom").oninput = (e) => update({ pageColor: e.target.value });
  $("#pageCustom").onchange = renderAppearance;
}

function renderTypography() {
  $("#typography").innerHTML =
    head(
      "Typography",
      "Defaults for every note. You can still change the font or size of any selection from the editor toolbar.",
    ) +
    `
    <div class="cols"><div class="card"><div class="card-h"><h3>Font</h3></div>
      <div class="fonts">${Object.entries(FONTS)
        .map(
          ([k, f]) => `
        <button class="font ${prefs.fontFamily === k ? "on" : ""}" data-font="${k}">
          <span class="nm">${f.label}<small>${f.hint}</small></span>
          <span class="pv" style="font-family:${esc(f.stack)}">${SAMPLE.replace(/<\/?b>/g, "")}</span><span class="ck"><i class="fa-solid fa-check"></i></span></button>`,
        )
        .join("")}</div></div>
    <div class="stack sticky">
      <div class="card"><div class="card-h"><h3>Size and spacing</h3></div>
        <div class="slider"><span>Font size</span><input type="range" id="fs" min="12" max="32" step="1" value="${prefs.fontSize}"><output id="fsv">${prefs.fontSize}px</output></div>
        <div class="slider"><span>Line height</span><input type="range" id="lh" min="1.3" max="2.2" step="0.05" value="${prefs.lineHeight}"><output id="lhv">${(+prefs.lineHeight).toFixed(2)}</output></div>
        <div class="row" style="margin-top:18px"><span style="width:96px">Font style</span>
          <div class="sg-glide" id="styleSeg">${[
            ["regular", "Regular"],
            ["italic", "Italic"],
            ["bold", "Bold"],
          ]
            .map(
              ([k, l]) =>
                `<button data-style="${k}" class="${prefs.fontStyle === k ? "active" : ""}">${l}</button>`,
            )
            .join("")}</div></div>
        <p class="warn" id="fsWarn" ${prefs.fontSize < 16 && /battambang/.test(prefs.fontFamily) ? "" : "hidden"}><i class="fa-solid fa-triangle-exclamation"></i> Battambang loses clarity below 16px. Try 16px or larger.</p></div>
      ${livePreview()}</div></div>`;
  const t = $("#typography");
  t.onclick = (e) => {
    const f = e.target.closest("[data-font]"),
      s = e.target.closest("[data-style]");
    if (f) update({ fontFamily: f.dataset.font }).then(renderTypography);
    if (s) update({ fontStyle: s.dataset.style });
  };
  SGM.glide($("#styleSeg"));
  const warn = () => {
    $("#fsWarn").hidden = !(
      prefs.fontSize < 16 && /battambang/.test(prefs.fontFamily)
    );
  };
  $("#fs").oninput = (e) => {
    $("#fsv").textContent = e.target.value + "px";
    update({ fontSize: +e.target.value }).then(warn);
  };
  $("#lh").oninput = (e) => {
    $("#lhv").textContent = (+e.target.value).toFixed(2);
    update({ lineHeight: +e.target.value });
  };
}

/* colors */
const SW = [
  "#e03131",
  "#f08c00",
  "#2f9e44",
  "#1c7ed6",
  "#7048e8",
  "#d6336c",
  "#0b7285",
  "#495057",
  "#1c2233",
  "#ffffff",
];
const COLOR_GROUPS = [
  [
    "Writing box",
    "The page you type on.",
    [
      [
        "page",
        "Background",
        "Behind your text",
        PAGE_COLORS.filter((c) => c[0]).map((c) => c[0]),
      ],
      [
        "text",
        "Text",
        "Default text color",
        [
          "#1c2233",
          "#2b3250",
          "#495057",
          "#0b7285",
          "#a61e4d",
          "#eef0f7",
          "#ffffff",
        ],
      ],
    ],
  ],
  [
    "Lists and marks",
    "Small details that make a page yours.",
    [
      ["bullet", "Bullets and numbers", "List markers", SW],
      ["check", "Checkboxes", "Ticked boxes in checklists", SW],
      ["quote", "Quote bar", "The line beside quotes", SW],
      [
        "link",
        "Links",
        "Clickable links",
        [
          "#1c7ed6",
          "#4c5cff",
          "#0b7285",
          "#2f9e44",
          "#d6336c",
          "#e03131",
          "#7048e8",
        ],
      ],
      [
        "star",
        "Favorite star",
        "Starred notes",
        [
          "#f59f00",
          "#f08c00",
          "#e03131",
          "#d6336c",
          "#7048e8",
          "#1c7ed6",
          "#2f9e44",
        ],
      ],
    ],
  ],
  [
    "Code",
    "Code blocks and inline code.",
    [
      [
        "codeBg",
        "Code background",
        "Behind code",
        [
          "#f6f7fb",
          "#fff3a3",
          "#d0ebff",
          "#c3fae8",
          "#ffdeeb",
          "#e5dbff",
          "#1e1f26",
          "#0f172a",
        ],
      ],
      [
        "codeInk",
        "Code text",
        "Color of code",
        [
          "#1c2233",
          "#c92a2a",
          "#2b8a3e",
          "#1864ab",
          "#6741d9",
          "#a61e4d",
          "#f8f9fa",
          "#ffd43b",
        ],
      ],
    ],
  ],
  [
    "Selection",
    "The highlight when you select text.",
    [
      [
        "selection",
        "Selection color",
        "Highlight of selected text",
        [
          "#b8d4ff",
          "#ffc9c9",
          "#c3fae8",
          "#fff3a3",
          "#d0ebff",
          "#e5dbff",
          "#ffd8a8",
          "#e9ecef",
        ],
      ],
    ],
  ],
];

const colorOf = (k) => (k === "page" ? prefs.pageColor : prefs.colors[k] || "");
function renderColors() {
  const row = ([k, name, hint, list]) => {
    const cur = colorOf(k).toLowerCase();
    return `<div class="crow" data-ckey="${k}"><div class="ct"><b>${name}</b><small>${hint}</small></div>
      <div class="swatches"><button class="dotc sm ${cur ? "" : "on"}" data-cval="" title="Theme default"><i class="fa-solid fa-ban"></i></button>
        ${list.map((c) => `<button class="dotc sm ${cur === c.toLowerCase() ? "on" : ""}" data-cval="${c}" title="${c}" style="background:${c}"></button>`).join("")}
        <input type="color" class="cpick" value="${/^#[0-9a-f]{6}$/i.test(cur) ? cur : list[0] || "#4c5cff"}" title="Custom color"></div></div>`;
  };
  $("#colors").innerHTML =
    head(
      "Colors",
      "Choose the colors used inside your notes. Pick “none” to go back to the theme color.",
      '<button class="outline" id="colorsReset"><i class="fa-solid fa-rotate-left"></i>Reset colors</button>',
    ) +
    `
    <div class="cols"><div class="stack">${COLOR_GROUPS.map(([t, sub, rows]) => `<div class="card"><div class="card-h"><h3>${t}</h3><span class="muted">${sub}</span></div>${rows.map(row).join("")}</div>`).join("")}</div>
    <div class="stack sticky">${livePreview()}</div></div>`;
  const setColor = (k) => (v) =>
    k === "page"
      ? update({ pageColor: v })
      : update({ colors: { ...prefs.colors, [k]: v } });
  const root = $("#colors");
  root.onclick = async (e) => {
    const b = e.target.closest("[data-cval]");
    if (!b) return;
    await setColor(b.closest("[data-ckey]").dataset.ckey)(b.dataset.cval);
    renderColors();
    renderAppearance();
  };
  root.querySelectorAll(".cpick").forEach((inp) => {
    inp.oninput = () =>
      setColor(inp.closest("[data-ckey]").dataset.ckey)(inp.value);
    inp.onchange = () => {
      renderColors();
      renderAppearance();
    };
  });
  $("#colorsReset").onclick = async () => {
    const ok = await SGS.confirm({
      title: "Reset the colors?", message: "Editor colors and the page color go back to the theme defaults.",
      tone: "warn", confirmText: "Reset colors",
    });
    if (!ok) return;
    await update({ colors: {}, pageColor: "" });
    renderColors();
    renderAppearance();
    toast("Colors reset");
  };
}

const AS_MODES = [
  ["instant", "Instantly"],
  ["interval", "After minutes"],
  ["manual", "Save button only"],
];
const asHint = (mode, min) =>
  mode === "interval"
    ? `Your note is saved ${min} ${min === 1 ? "minute" : "minutes"} after you start writing, and always when you switch notes or close the panel. Until then it is kept as a draft, so nothing is lost. <kbd>Ctrl</kbd> + <kbd>S</kbd> saves right away.`
    : mode === "manual"
      ? "Nothing is saved until you press Save (or <kbd>Ctrl</kbd> + <kbd>S</kbd>). Unsaved text is kept as a draft and comes back when you reopen the note, but it is not added to your saved notes or your folder until you save."
      : "Every change is saved a moment after you stop typing. <kbd>Ctrl</kbd> + <kbd>S</kbd> saves right away.";
function renderEditor() {
  const mode = ["interval", "manual"].includes(prefs.autoSave)
      ? prefs.autoSave
      : "instant",
    min = Math.max(1, +prefs.autoSaveMin || 2);
  $("#editor").innerHTML =
    head("Editor", "How writing feels.") +
    `
    <div class="cols"><div class="card">
      <label class="sw-row"><span class="tx">Spell check<small>Underlines misspelled words. Right-click a word for suggestions.</small></span>
        <span class="switch"><input type="checkbox" id="spell" ${prefs.spellcheck ? "checked" : ""}><i></i></span></label>
      <label class="sw-row"><span class="tx">Line numbers in Markdown<small>A number beside every line in the Markdown and Split views. Wrapped lines keep their one number.</small></span>
        <span class="switch"><input type="checkbox" id="lineNums" ${prefs.lineNumbers !== false ? "checked" : ""}><i></i></span></label>
      <label class="sw-row"><span class="tx">Show toolbar<small>The formatting toolbar above your text. Press <kbd>Alt</kbd> + <kbd>T</kbd> to hide or show it while writing.</small></span>
        <span class="switch"><input type="checkbox" id="tbShow" ${prefs.toolbarHidden ? "" : "checked"}><i></i></span></label>
      <label class="sw-row"><span class="tx">Pin toolbar<small>Pinned keeps the toolbar always visible. Unpinned slides it away while you type and brings it back when you move the pointer to the top. Shortcut: <kbd>Alt</kbd> + <kbd>P</kbd>.</small></span>
        <span class="switch"><input type="checkbox" id="tbPin" ${prefs.toolbarPinned !== false ? "checked" : ""}><i></i></span></label>
      <label class="sw-row"><span class="tx">Auto-format while typing<small>Turns shortcuts like <kbd>-</kbd> + Space into lists and headings as you write. Enter continues a list; Enter on an empty item ends it.</small></span>
        <span class="switch"><input type="checkbox" id="auto" ${prefs.autoFormat ? "checked" : ""}><i></i></span></label>
      <label class="sw-row"><span class="tx">Smart paste<small>Keeps the structure of what you paste from a web page, Google Docs or Word (headings, bold, links, lists, code, tables) and drops the rest. Markdown text, such as a chat answer copied with its Copy button, is shown formatted; in the Markdown view it arrives as Markdown. A web address pasted over selected text turns that text into a link. <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>V</kbd> always pastes plain text.</small></span>
        <span class="switch"><input type="checkbox" id="smartPaste" ${prefs.smartPaste !== false ? "checked" : ""}><i></i></span></label>
      <label class="sw-row"><span class="tx">Copy as Markdown<small>When you copy formatted text from a note, the plain-text version on the clipboard is Markdown, so a chat box, Slack or GitHub shows the headings, bold, lists, links and code. Another note still gets the formatting. Text inside a code block copies as it is.</small></span>
        <span class="switch"><input type="checkbox" id="copyMarkdown" ${prefs.copyMarkdown !== false ? "checked" : ""}><i></i></span></label>
      <div class="sw-row"><span class="tx">Spell check languages<small>Chrome checks against the languages you enable in its own settings.</small></span>
        <button class="outline" id="langs"><i class="fa-solid fa-arrow-up-right-from-square"></i>Chrome language settings</button></div>
    </div>
    <div class="card"><div class="card-h"><h3>Saving</h3><span class="muted">When changes are kept</span></div>
      <div class="sg-glide" id="asSeg">${AS_MODES.map(([k, l]) => `<button data-as="${k}" class="${mode === k ? "active" : ""}">${l}</button>`).join("")}</div>
      <div class="sg-collapse ${mode === "interval" ? "open settled" : ""}" id="asMinCol"><div class="sg-collapse-inner"><div class="sw-row" id="asMinRow" style="margin-top:14px"><span class="tx">Save after<small>Minutes of writing before a note is saved automatically.</small></span>
        <div class="sg-select dd-minutes"><select id="asMin" aria-label="Save after">${[1, 2, 3, 5, 10, 15, 30, 60].map((m) => `<option value="${m}" ${m === min ? "selected" : ""}>${m} ${m === 1 ? "minute" : "minutes"}</option>`).join("")}</select></div></div></div></div>
      <p class="muted" id="asHint" style="margin-top:14px">${asHint(mode, min)}</p></div>
    <div class="card"><div class="card-h"><h3>Auto-format cheat sheet</h3><span class="muted">Type, then press Space</span></div>
      <div class="cheat">
        <div><em><kbd>-</kbd> <kbd>*</kbd></em><span>Bullet list</span></div>
        <div><em><kbd>1.</kbd></em><span>Numbered list</span></div>
        <div><em><kbd>3.</kbd></em><span>Start numbered list at 3</span></div>
        <div><em><kbd>[]</kbd> <kbd>[x]</kbd></em><span>Checklist</span></div>
        <div><em><kbd>#</kbd></em><span>Heading 1</span></div>
        <div><em><kbd>##</kbd></em><span>Heading 2</span></div>
        <div><em><kbd>&gt;</kbd></em><span>Quote</span></div>
      </div></div></div>`;
  $("#asSeg").onclick = (e) => {
    const b = e.target.closest("[data-as]");
    if (b)
      update({ autoSave: b.dataset.as }).then(() => {
        SGM.setOpen($("#asMinCol"), b.dataset.as === "interval");
        $("#asHint").innerHTML = asHint(b.dataset.as, +prefs.autoSaveMin || 2);
        toast("Saving: " + b.textContent);
      });
  };
  SGM.glide($("#asSeg"));
  $("#asMin").onchange = (e) =>
    update({ autoSaveMin: +e.target.value }).then(() => {
      $("#asHint").innerHTML = asHint("interval", +e.target.value);
      toast(`Auto-save after ${e.target.value} min`);
    });
  $("#spell").onchange = (e) => update({ spellcheck: e.target.checked });
  $("#lineNums").onchange = (e) => update({ lineNumbers: e.target.checked });
  $("#auto").onchange = (e) => update({ autoFormat: e.target.checked });
  $("#smartPaste").onchange = (e) => update({ smartPaste: e.target.checked });
  $("#copyMarkdown").onchange = (e) => update({ copyMarkdown: e.target.checked });
  $("#tbShow").onchange = (e) => update({ toolbarHidden: !e.target.checked });
  $("#tbPin").onchange = (e) => update({ toolbarPinned: e.target.checked });
  $("#langs").onclick = () =>
    chrome.tabs.create({ url: "chrome://settings/languages" });
}

/* shortcuts */
function chipHtml(id, k) {
  return `<span class="chip">${esc(k)}<button data-del="${id}" data-key="${esc(k)}" title="Remove"><i class="fa-solid fa-xmark"></i></button></span>`;
}
function renderShortcuts() {
  const groups = [...new Set(ACTIONS.map((a) => a.group))];
  const globals = commands
    .filter((c) => c.name !== "_execute_action")
    .map(
      (c) =>
        `<div class="sc"><span class="nm" style="width:auto;flex:1">${esc(c.description)}</span><div class="chips" style="flex:none">${c.shortcut ? `<kbd>${esc(c.shortcut)}</kbd>` : '<span class="none">Not set</span>'}</div></div>`,
    )
    .join("");
  $("#shortcuts").innerHTML =
    head(
      "Shortcuts",
      "Every tool can have its own keys. Click “Add” and press the new combination. Use Ctrl or Alt, plus a key.",
      '<button class="outline" id="resetAll"><i class="fa-solid fa-rotate-left"></i>Reset all</button>',
    ) +
    `
    <div class="grid">
      <div class="card"><div class="card-h"><h3>Browser-wide</h3><span class="muted">Work on any page</span></div>${globals}
        <div class="row" style="margin-top:14px"><button class="tiny" id="gsc"><i class="fa-solid fa-arrow-up-right-from-square"></i>Change at chrome://extensions/shortcuts</button></div></div>
      ${groups
        .map(
          (g) =>
            `<div class="card"><div class="card-h"><h3 class="grp-t" style="margin:0">${g}</h3></div>` +
            ACTIONS.filter((a) => a.group === g)
              .map((a) => {
                const ks = keysFor(prefs, a.id),
                  custom = Array.isArray(prefs.shortcuts[a.id]);
                const body =
                  ks.map((k) => chipHtml(a.id, k)).join("") ||
                  '<span class="none">None</span>';
                return `<div class="sc" data-row="${a.id}"><span class="nm">${a.label}</span>
          <div class="chips">${body}${recording === a.id ? '<span class="rec">Press keys… (Esc to cancel)</span>' : ""}</div>
          <button class="tiny" data-add="${a.id}"><i class="fa-solid fa-plus"></i>Add</button>
          ${custom ? `<button class="tiny" data-reset="${a.id}" title="Back to default"><i class="fa-solid fa-rotate-left"></i></button>` : ""}</div>`;
              })
              .join("") +
            (g === "Lists"
              ? '<p class="muted" style="margin-top:12px"><kbd>Ctrl</kbd> + <kbd>-</kbd> and <kbd>Ctrl</kbd> + <kbd>.</kbd> both start a bullet list by default.</p>'
              : "") +
            "</div>",
        )
        .join("")}
    </div>`;
  $("#gsc").onclick = () =>
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  $("#resetAll").onclick = async () => {
    const ok = await SGS.confirm({
      title: "Reset all shortcuts?", message: "Every shortcut you changed goes back to its default.",
      tone: "warn", confirmText: "Reset shortcuts",
    });
    if (!ok) return;
    await update({ shortcuts: {} });
    recording = null;
    renderShortcuts();
    toast("Shortcuts reset");
  };
  $("#shortcuts").onclick = async (e) => {
    const add = e.target.closest("[data-add]"),
      del = e.target.closest("[data-del]"),
      rst = e.target.closest("[data-reset]");
    if (add) {
      recording = add.dataset.add;
      renderShortcuts();
    }
    if (del) {
      const id = del.dataset.del;
      await update({
        shortcuts: {
          ...prefs.shortcuts,
          [id]: keysFor(prefs, id).filter((k) => k !== del.dataset.key),
        },
      });
      renderShortcuts();
    }
    if (rst) {
      const s = { ...prefs.shortcuts };
      delete s[rst.dataset.reset];
      await update({ shortcuts: s });
      renderShortcuts();
    }
  };
}
document.addEventListener(
  "keydown",
  async (e) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      recording = null;
      return renderShortcuts();
    }
    const combo = comboFromEvent(e);
    if (!combo) return;
    const owner = buildKeymap(prefs).get(combo);
    if (owner && owner !== recording)
      return toast(`${combo} is already used by “${ACTION_MAP[owner].label}”`);
    const id = recording;
    recording = null;
    if (!keysFor(prefs, id).includes(combo))
      await update({
        shortcuts: { ...prefs.shortcuts, [id]: [...keysFor(prefs, id), combo] },
      });
    renderShortcuts();
    toast(`${ACTION_MAP[id].label}: ${combo}`);
  },
  true,
);

/* storage */
function renderStorage() {
  queueMicrotask(() => window.cloudCard?.()); // after the section is drawn
  const st = FS.state;
  const pill =
    st === "ready"
      ? `<span class="status-pill ok"><i class="fa-solid fa-circle-check"></i> ${prefs.folderSync === false ? "Saving to" : "Syncing with"} “${esc(FS.dir.name)}”</span>`
      : st === "needs"
        ? `<span class="status-pill warn"><i class="fa-solid fa-circle-pause"></i> Paused: “${esc(FS.dir.name)}” needs permission</span>`
        : st === "unsupported"
          ? '<span class="status-pill warn">Not supported in this browser</span>'
          : '<span class="status-pill">No folder chosen</span>';
  const btn = (id, ic, label, cls = "primary") =>
    `<button class="${cls}" id="${id}"><i class="fa-solid ${ic}"></i>${label}</button>`;
  $("#storage").innerHTML =
    head(
      "Storage",
      "Notes are always kept inside Chrome. Pick a folder to also keep a Markdown copy of every note on your computer, and to read changes made to those files back into Flynn.",
    ) +
    `
    <div class="st-stats">${[["notes", "fa-note-sticky", "Notes"], ["books", "fa-book", "Notebooks"], ["trash", "fa-trash-can", "In Trash"], ["size", "fa-hard-drive", "Used in this browser"]]
      .map(([k, i, t]) => `<div class="card"><i class="fa-solid ${i}" aria-hidden="true"></i><span><b data-st="${k}">–</b><small>${t}</small></span></div>`).join("")}</div>
    <div class="cols even st-cols">
    <div class="card"><div class="card-h"><h3>Save folder</h3></div><div class="row" style="margin-bottom:16px">${pill}</div>
      <p class="muted" style="margin-bottom:20px">Each note becomes <kbd>Title.md</kbd> and notes in a notebook go into a subfolder with the notebook’s name. Chrome shows only the folder’s name, never its full path, and may ask you to re-approve access after a restart.</p>
      <label class="sw-row" style="margin-bottom:16px"><span class="tx">Two-way sync<small>Reads the folder back into Flynn when it opens and every few seconds while it is open. A <kbd>.md</kbd> file you add becomes a note (a subfolder becomes a notebook), a file you edit updates its note, and a file you delete moves its note to the Trash.</small></span>
        <span class="switch"><input type="checkbox" id="folderSync" ${prefs.folderSync !== false ? "checked" : ""}><i></i></span></label>
      <div class="row">
        ${st === "ready" ? btn("fsPull", "fa-arrows-rotate", "Sync now") + btn("fsSync", "fa-file-arrow-down", "Write all notes now", "outline") + btn("fsChange", "fa-folder-open", "Change folder", "outline") : ""}
        ${st === "needs" ? btn("fsRe", "fa-unlock", "Reconnect") + btn("fsChange", "fa-folder-open", "Change folder", "outline") : ""}
        ${st === "none" ? btn("fsChange", "fa-folder-open", "Choose folder") : ""}
        ${st === "ready" || st === "needs" ? btn("fsOff", "fa-link-slash", "Disconnect", "outline danger") : ""}
      </div></div>
    <div class="card"><div class="card-h"><h3>Backup</h3></div><p class="muted" style="margin-bottom:20px">Import Markdown or text files as notes, export everything to one file, or import a previous export.</p>
      <div class="row"><button class="outline" id="impMd"><i class="fa-solid fa-file-lines"></i>Import notes (.md, .txt)</button>
        <input type="file" id="impMdFile" accept=".md,.markdown,.txt,text/markdown,text/plain" multiple hidden>
        <button class="outline" id="exp"><i class="fa-solid fa-file-export"></i>Export all (.json)</button>
        <button class="outline" id="imp"><i class="fa-solid fa-file-import"></i>Import (.json)</button>
        <input type="file" id="impFile" accept="application/json,.json" hidden></div></div></div>`;
  fillStats();
  const on = (id, fn) => {
    const el = $("#" + id);
    if (el) el.onclick = fn;
  };
  on("fsChange", async () => {
    try {
      await FS.choose();
      await syncAll({ rewrite: false });
    } catch (e) {
      if (e.name !== "AbortError") toast("Could not open that folder");
    }
    renderStorage();
  });
  on("fsRe", async () => {
    await FS.reconnect();
    if (FS.state === "ready") await syncAll({ rewrite: false });
    renderStorage();
  });
  on("fsPull", async () => {
    const r = await FS.pull();
    notes = await loadNotes();
    toast(pullMessage(r) || (r.ok ? "Folder is up to date" : "Could not read the folder. Try Reconnect."));
    renderStorage();
  });
  on("fsSync", () => syncAll());
  $("#folderSync").onchange = (e) => update({ folderSync: e.target.checked }).then(renderStorage);
  on("fsOff", async () => {
    const ok = await SGS.confirm({
      title: "Disconnect the folder?", message: "Flynn Notes stops writing Markdown files to it.",
      details: ["Files already in the folder stay where they are.", "Your notes stay in the browser."], tone: "warn", confirmText: "Disconnect",
    });
    if (!ok) return;
    await FS.disconnect();
    renderStorage();
    toast("Folder disconnected");
  });
  on("exp", async () => {
    notes = await loadNotes(); // the panel may have changed notes since this page opened
    await loadNotebooks();
    const nbs = Object.values(NOTEBOOKS).map((b) => ({
      kind: "notebook",
      ...b,
    }));
    const blob = new Blob(
      [JSON.stringify([...nbs, ...Object.values(notes)], null, 2)],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `flynn-notes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  on("imp", () => $("#impFile").click());
  on("impMd", () => $("#impMdFile").click());
  $("#impMdFile").onchange = async (e) => {
    const res = await importTextFiles([...e.target.files]);
    e.target.value = "";
    for (const n of res.added) notes[n.id] = n;
    toast(importMessage(res));
    renderStorage();
  };
  const file = $("#impFile");
  file.onchange = async () => {
    try {
      notes = await loadNotes();
      await loadNotebooks();
      const arr = JSON.parse(await file.files[0].text());
      let added = 0;
      for (const n of Array.isArray(arr) ? arr : []) {
        if (n && n.kind === "notebook" && /^[\w-]{1,64}$/.test(n.id) && n.name) {
          if (!NOTEBOOKS[n.id]) {
            NOTEBOOKS[n.id] = {
              id: n.id,
              name: String(n.name).slice(0, 60),
              created: n.created || Date.now(),
              ...(n.pinned === true && { pinned: true }),
            };
            await chrome.storage.local.set({ ["nb:" + n.id]: NOTEBOOKS[n.id] });
            await FS.ensureNotebook(NOTEBOOKS[n.id]);
          }
          continue;
        }
        if (!n || !/^[\w-]{1,64}$/.test(n.id) || typeof n.html !== "string")
          continue;
        if (notes[n.id] && notes[n.id].modified >= (n.modified || 0)) continue;
        const { file, fdir, fmtime, fpending, tags, ...rest } = n; // folder paths belong to the exporting computer
        notes[n.id] = await saveNote({
          title: "",
          created: Date.now(),
          modified: Date.now(),
          ...rest,
          html: MD.cleanNoteHtml(n.html),
        });
        added++;
      }
      toast(`Imported ${added} ${added === 1 ? "note" : "notes"}`);
      renderStorage();
    } catch {
      toast("That file is not a Flynn Notes export");
    }
  };
}
async function fillStats() {
  const all = Object.values(notes), put = (k, v) => { const el = $(`#storage [data-st="${k}"]`); if (el) el.textContent = v; };
  put("notes", all.filter((n) => !n.trashed).length);
  put("books", Object.keys(NOTEBOOKS).length);
  put("trash", all.filter((n) => n.trashed).length);
  const b = await chrome.storage.local.getBytesInUse(null);
  put("size", b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB");
}
// Read the folder first, so a file edited outside Flynn is taken in rather than overwritten, then write.
// rewrite: false only writes notes that have no file yet (picking a folder must not touch the files already in it).
async function syncAll({ rewrite = true } = {}) {
  const r = FS.state === "ready" ? await FS.pull() : null;
  notes = await loadNotes();
  await loadNotebooks();
  for (const b of Object.values(NOTEBOOKS)) await FS.ensureNotebook(b);
  await withStore(async () => {
    for (const n of Object.values(await loadNotes())) {
      if (!rewrite && n.file && !n.fpending) continue;
      await mirrorNote(n);
    }
  });
  notes = await loadNotes();
  toast(
    FS.state !== "ready"
      ? "Folder access is paused"
      : [r && pullMessage(r), rewrite ? "All notes saved to the folder" : "Folder connected"].filter(Boolean).join(" · "),
  );
}

function renderAbout() {
  const v = chrome.runtime.getManifest().version;
  $("#about").innerHTML =
    head("About", "A modern notepad that lives in your browser’s side panel.") +
    `
    <div class="cols even">
    <div class="card"><div class="about"><span class="logo"><i class="fa-solid fa-feather-pointed"></i></span>
      <div><h3>Flynn Notes <span>v${esc(v)}</span></h3><p class="muted" style="margin-top:6px">Fast writing, two-way folder sync, your fonts, your shortcuts.</p></div></div></div>
    <div class="card"><div class="card-h"><h3>Good to know</h3></div><div class="feat">
      <div><i class="fa-solid fa-window-maximize"></i><span><b>Open it anywhere</b><small>Click the toolbar icon or use the browser-wide shortcut.</small></span></div>
      <div><i class="fa-solid fa-file-import"></i><span><b>Import and print</b><small>Import .md or .txt files as notes, or drop them on the panel. Print any note to A4 paper or save it as a PDF from its ⋯ menu.</small></span></div>
      <div><i class="fa-solid fa-book"></i><span><b>Notebooks</b><small>Open the notes list and press the folder button to make a notebook, a separate space for related notes. Move a note with ⋯ → Move to notebook, or right-click any note in the list.</small></span></div>
      <div><i class="fa-solid fa-highlighter"></i><span><b>Web clipper</b><small>Select text on any page, right-click, and choose “Save selection to Flynn Notes” to clip it with its formatting and source link.</small></span></div>
    </div></div></div>`;
}

/* ---------- start ---------- */
const NAV = [...document.querySelectorAll("#nav a")],
  PAGE_IDS = NAV.map((a) => a.getAttribute("href").slice(1));
function showPage() {
  const h = (location.hash || "#appearance").slice(1),
    id = PAGE_IDS.includes(h) ? h : "appearance";
  document.querySelectorAll("#content > section").forEach((sec) => {
    sec.classList.toggle("on", sec.id === id);
    sec.classList.remove("enter");
  });
  const cur = document.getElementById(id);
  void cur.offsetWidth;
  cur.classList.add("enter");
  setTimeout(() => cur.classList.remove("enter"), 1200);
  NAV.forEach((a) =>
    a.classList.toggle("on", a.getAttribute("href") === "#" + id),
  );
  scrollTo(0, 0);
}
addEventListener("hashchange", showPage);
(async function init() {
  prefs = await getPrefs();
  applyPrefsToRoot(prefs);
  notes = await loadNotes();
  await loadNotebooks();
  await FS.init();
  try {
    commands = await chrome.commands.getAll();
  } catch {
    commands = [];
  }
  renderAppearance();
  renderTypography();
  renderColors();
  renderEditor();
  renderShortcuts();
  renderStorage();
  renderAbout();
  showPage();
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== "local") return;
    if (ch.prefs?.newValue) {
      prefs = { ...DEFAULT_PREFS, ...ch.prefs.newValue };
      applyPrefsToRoot(prefs);
    }
    // keep the note count and the export current while this page stays open
    for (const [k, { newValue }] of Object.entries(ch)) {
      if (k.startsWith("note:")) {
        if (newValue) notes[newValue.id] = newValue;
        else delete notes[k.slice(5)];
      } else if (k.startsWith("nb:")) {
        if (newValue) NOTEBOOKS[newValue.id] = newValue;
        else delete NOTEBOOKS[k.slice(3)];
      }
    }
    fillStats();
  });
})();
