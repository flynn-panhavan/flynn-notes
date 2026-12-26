"use strict";
/* Flynn Notes – side panel (also works as a full-page tab) */

const $ = (s, r = document) => r.querySelector(s);
const editor = $("#editor"),
  titleEl = $("#title"),
  listEl = $("#list"),
  pane = $("#pane");
const drawer = $("#drawer"),
  scrim = $("#scrim"),
  searchEl = $("#search");
const fontSel = $("#fontSel"),
  sizeSel = $("#sizeSel");

const WIDE = window.matchMedia("(min-width: 720px)");
let notes = {},
  activeId = null,
  view = "all",
  query = "";
let prefs = { ...DEFAULT_PREFS },
  keymap = new Map();
let readyResolve;
const ready = new Promise((r) => (readyResolve = r));

const VIEWS = [
  ["all", "All notes", "fa-note-sticky"],
  ["pinned", "Pinned", "fa-thumbtack"],
  ["fav", "Favorites", "fa-star"],
  ["archived", "Archived", "fa-box-archive"],
  ["trash", "Trash", "fa-trash-can"],
];
const uid = newId;
const sameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString();
const fmt = (ts) =>
  sameDay(ts, Date.now())
    ? new Date(ts).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date(ts).toLocaleDateString([], {
        month: "short",
        day: "numeric",
        year:
          new Date(ts).getFullYear() === new Date().getFullYear()
            ? undefined
            : "numeric",
      });
const toast = softToast;   // shared.js: Soft Glass toast
const setStatus = (txt, busy, icon) => {
  const s = $("#status"),
    i = s.querySelector("i");
  SGM.swapText(s.querySelector("span"), txt);
  s.classList.toggle("busy", !!busy);
  $("#saveBtn").classList.toggle("loading", !!busy);
  s.classList.toggle("unsaved", icon === "fa-pen");
  $("footer").classList.toggle("saving", !!busy);
  const cls =
    "fa-solid " +
    (busy ? "fa-arrows-rotate fa-spin" : icon || "fa-circle-check");
  if (i.className !== cls) i.className = cls;
};
function setNum(el, v) {
  v = String(v);
  if (el.textContent === v) return;
  el.textContent = v;
  el.classList.remove("bump");
  void el.offsetWidth;
  el.classList.add("bump");
}

/* ---------- preferences ---------- */
function applyPrefs() {
  applyPrefsToRoot(prefs);
  paintSidebar();
  paintLineNumbers();
  editor.spellcheck = prefs.spellcheck;
  titleEl.spellcheck = prefs.spellcheck;
  $('[data-cmd="spell"]').classList.toggle("on", prefs.spellcheck);
  $('[data-m="spell"] .tick').style.visibility = prefs.spellcheck
    ? "visible"
    : "hidden";
  document.querySelectorAll("[data-cmd]").forEach((b) => {
    const a = ACTION_MAP[b.dataset.cmd];
    if (!a) return;
    const k = keysFor(prefs, a.id)[0];
    b.title = k ? `${a.label} (${k})` : a.label;
  });
  const nk = keysFor(prefs, "newNote")[0];
  $("#newBtn").title = nk ? `New note (${nk})` : "New note";
  for (const [id, btn, label] of [
    ["undo", "#undoBtn", "Back (undo)"],
    ["redo", "#redoBtn", "Next (redo)"],
  ]) {
    const k = keysFor(prefs, id)[0];
    $(btn).title = k ? `${label} (${k})` : label;
  }
  paintToolbar();
  applyReader();
  showDefaults();
  if (dirty && activeId) {
    clearTimeout(intervalTimer);
    intervalTimer = null;
    scheduleSave();
  }
  paintSave();
}
function paintToolbar() {
  const hidden = !!prefs.toolbarHidden,
    pinned = prefs.toolbarPinned !== false;
  pane.classList.toggle("tools-off", hidden);
  pane.classList.toggle("tools-free", !pinned);
  if (pinned || hidden) setAway(false);
  $("#toolsBtn").classList.toggle("on", !hidden);
  const hk = keysFor(prefs, "toggleTools")[0],
    pk = keysFor(prefs, "pinTools")[0];
  $("#toolsBtn").title =
    (hidden ? "Show toolbar" : "Hide toolbar") + (hk ? ` (${hk})` : "");
  document.querySelectorAll('[data-cmd="pinTools"]').forEach((b) => {
    b.classList.toggle("on", pinned);
    b.title = (pinned ? "Unpin toolbar" : "Pin toolbar") + (pk ? ` (${pk})` : "");
  });
  document.querySelectorAll('[data-cmd="toggleTools"]').forEach((b) => {
    b.title = "Hide toolbar" + (hk ? ` (${hk})` : "");
  });
  $('[data-m="tools"] .tick').style.visibility = hidden ? "hidden" : "visible";
  $('[data-m="pintools"] .tick').style.visibility = pinned
    ? "visible"
    : "hidden";
}
let away = false;
function setAway(v) {
  if (v === away) return;
  away = v;
  pane.classList.toggle("tools-away", v);
}
function toggleTools() {
  prefs = { ...prefs, toolbarHidden: !prefs.toolbarHidden };
  savePrefs(prefs);
  applyPrefs();
  toast(prefs.toolbarHidden ? "Toolbar hidden" : "Toolbar shown");
}
function pinTools() {
  prefs = {
    ...prefs,
    toolbarPinned: !(prefs.toolbarPinned !== false),
    toolbarHidden: false,
  };
  savePrefs(prefs);
  applyPrefs();
  toast(
    prefs.toolbarPinned
      ? "Toolbar pinned — always visible"
      : "Toolbar unpinned — hides while you type",
  );
}
editor.addEventListener("input", () => {
  if (
    !prefs.toolbarPinned &&
    !prefs.toolbarHidden &&
    menu.hidden &&
    colorPop.hidden
  )
    setAway(true);
});
pane.addEventListener("pointermove", (e) => {
  if (away && e.clientY - pane.getBoundingClientRect().top < 110)
    setAway(false);
});
$("#tools").addEventListener("focusin", () => setAway(false));
$("#toolsBtn").onclick = toggleTools;
function showDefaults() {
  if (!sizeSel.options.length) return;
  showOption(sizeSel, prefs.fontSize, prefs.fontSize);
  showOption(fontSel, prefs.fontFamily, "Custom font");
}
function toggleSpell() {
  prefs = { ...prefs, spellcheck: !prefs.spellcheck };
  savePrefs(prefs);
  applyPrefs();
  editor.blur();
  editor.focus();
  toast(prefs.spellcheck ? "Spell check on" : "Spell check off");
}

/* ---------- notes list ---------- */
function inView(n, v) {
  if (v === "trash") return !!n.trashed;
  if (n.trashed) return false;
  if (v === "archived") return !!n.archived;
  if (n.archived) return false;
  if (v.startsWith("nb:")) return n.nb === v.slice(3);
  if (v === "pinned") return !!n.pinned;
  if (v === "fav") return !!n.favorite;
  return true;
}
function visibleNotes() {
  const q = query.trim().toLowerCase();
  let arr = Object.values(notes).filter((n) =>
    q ? (view === "trash" ? n.trashed : !n.trashed) : inView(n, view),
  );
  if (q)
    arr = arr.filter((n) =>
      (titleOf(n) + " " + plain(n.html)).toLowerCase().includes(q),
    );
  return arr.sort((a, b) => !!b.pinned - !!a.pinned || b.modified - a.modified);
}
function renderList(anim) {
  $("#cats").innerHTML = VIEWS.map(
    ([k, label, ic]) =>
      `<button data-view="${k}" title="${label}" class="${k === view ? "on" : ""}"><i class="fa-solid ${ic}"></i><span>${label}</span></button>`,
  ).join("");
  renderNotebooks();
  const arr = visibleNotes();
  if (!arr.length) {
    const [ic, msg] = query
      ? ["fa-magnifying-glass", "No notes match your search."]
      : curNb()
        ? ["fa-book", "This notebook is empty. Press New note to add one."]
        : view === "trash"
          ? ["fa-trash-can", "Trash is empty."]
          : view === "archived"
            ? ["fa-box-archive", "No archived notes."]
            : view === "pinned"
              ? ["fa-thumbtack", "Pin a note to keep it at the top."]
              : view === "fav"
                ? ["fa-star", "Star a note to find it here."]
                : [
                    "fa-feather-pointed",
                    "Nothing here yet. Press New note to start writing.",
                  ];
    listEl.innerHTML = `<li class="empty-list"><i class="fa-solid ${ic}"></i><p>${msg}</p></li>`;
    return;
  }
  listEl.innerHTML = "";
  for (const n of arr) {
    const li = document.createElement("li");
    li.dataset.id = n.id;
    if (n.id === activeId) li.className = "on";
    if (anim) {
      li.classList.add("in");
      li.style.setProperty("--i", Math.min(listEl.children.length, 12));
    }
    const t = document.createElement("div");
    t.className = "li-t";
    const name = document.createElement("span");
    name.textContent = titleOf(n);
    t.append(name);
    if (n.pinned)
      t.insertAdjacentHTML(
        "beforeend",
        '<i class="fa-solid fa-thumbtack"></i>',
      );
    if (n.favorite)
      t.insertAdjacentHTML("beforeend", '<i class="fa-solid fa-star"></i>');
    const s = document.createElement("div");
    s.className = "li-s";
    s.textContent = plain(n.html).slice(0, 90) || "Empty note";
    const d = document.createElement("div");
    d.className = "li-d";
    d.append(fmt(n.modified));
    if (n.nb && NOTEBOOKS[n.nb] && !curNb()) {
      const c = document.createElement("span");
      c.className = "nbchip";
      c.innerHTML = '<i class="fa-solid fa-book"></i>';
      c.append(NOTEBOOKS[n.nb].name);
      d.append(c);
    }
    li.append(t, s, d);
    listEl.append(li);
  }
}

/* ---------- save pipeline ---------- */
let dirty = false,
  saveTimer = null,
  intervalTimer = null,
  draftTimer = null,
  markRaf = 0,
  drafts = {};
const saveMode = () =>
  ["interval", "manual"].includes(prefs.autoSave) ? prefs.autoSave : "instant";
async function persist(n) {
  notes[n.id] = n;
  await saveNote(n);
}
function paintSave() {
  const b = $("#saveBtn"),
    k = keysFor(prefs, "save")[0];
  const wasDirty = b.classList.contains("dirty");
  b.classList.toggle("dirty", dirty);
  SGM.swapText(b.querySelector("span"), dirty ? "Save" : "Saved");
  if (wasDirty && !dirty) {
    // saved: one ring pulse and a pop on the icon
    b.classList.remove("flash");
    void b.offsetWidth;
    b.classList.add("flash");
    setTimeout(() => b.classList.remove("flash"), 1000);
  }
  b.title = (dirty ? "Save now" : "All changes saved") + (k ? ` (${k})` : "");
}
function scheduleSave() {
  const mode = saveMode();
  if (mode === "instant") {
    setStatus("Saving…", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 250);
    return;
  }
  if (mode === "interval") {
    const min = Math.min(120, Math.max(1, +prefs.autoSaveMin || 2));
    setStatus(`Unsaved · auto-save in ${min} min`, false, "fa-pen");
    if (!intervalTimer) intervalTimer = setTimeout(flush, min * 60000);
  } else setStatus("Unsaved · press Save", false, "fa-pen");
  clearTimeout(draftTimer);
  draftTimer = setTimeout(writeDraft, 800);
}
function writeDraft() {
  clearTimeout(draftTimer);
  if (!dirty || !activeId || !notes[activeId]) return;
  if (srcDirty) applySource();
  const d = {
    html: editor.innerHTML,
    title: titleEl.value.trim(),
    t: Date.now(),
  };
  drafts[activeId] = d;
  chrome.storage.local.set({ ["draft:" + activeId]: d });
}
function touch() {
  if (!activeId || notes[activeId]?.trashed) return;
  dirty = true;
  paintSave();
  scheduleSave();
  updateCounts();
  if (!outlinePop.hidden) renderOutline();
  if (findOpen()) scheduleFind();
  cancelAnimationFrame(markRaf);
  markRaf = requestAnimationFrame(() => syncMarkers());
}
async function flush() {
  clearTimeout(saveTimer);
  clearTimeout(intervalTimer);
  clearTimeout(draftTimer);
  intervalTimer = null;
  if (!dirty || !activeId || !notes[activeId]) return;
  if (srcDirty) applySource(); // typing in the Markdown view: rebuild the HTML before it is saved
  dirty = false;
  paintSave();
  const id = activeId;
  await persist({
    ...notes[id],
    html: editor.innerHTML,
    title: titleEl.value.trim(),
    modified: Date.now(),
  });
  if (drafts[id]) {
    delete drafts[id];
    chrome.storage.local.remove("draft:" + id);
  }
  if (id === activeId && !dirty) {
    setStatus(
      FS.state === "needs"
        ? "Saved · folder paused"
        : saveMode() === "instant"
          ? "Auto-saved"
          : "Saved",
    );
    updateMeta();
    renderList();
  }
}
async function leave() {
  if (!dirty) return;
  if (saveMode() !== "manual") return flush();
  writeDraft();
  dirty = false;
  clearTimeout(intervalTimer);
  intervalTimer = null;
  paintSave();
}
function exitSave() {
  if (saveMode() === "manual") writeDraft();
  else flush();
}
async function saveNow() {
  if (!activeId || notes[activeId]?.trashed) return;
  if (!dirty) return toast("Already saved");
  await flush();
  toast("Saved");
}
function updateCounts() {
  const text = editor.innerText.replace(/\u200b/g, "").trim();
  const words = text ? text.split(/\s+/).length : 0;
  setNum($("#wc"), words);
  setNum($("#cc"), text.length);
  setNum($("#rt"), words ? Math.max(1, Math.ceil(words / 200)) : 0);
  editor.classList.toggle(
    "is-empty",
    !text && !editor.querySelector("hr,li,pre"),
  );
}
function updateMeta() {
  const n = notes[activeId];
  if (!n) return;
  const nb = n.nb && NOTEBOOKS[n.nb];
  $("#meta").innerHTML =
    (nb
      ? `<i class="fa-solid fa-book"></i>${mdEsc(nb.name)}<span>·</span>`
      : "") + `<i class="fa-regular fa-clock"></i>Edited ${fmt(n.modified)}`;
  $("#meta").title =
    `Created ${new Date(n.created).toLocaleString()}\nModified ${new Date(n.modified).toLocaleString()}`;
}
function paintActions() {
  const n = notes[activeId];
  if (!n) return;
  const tr = !!n.trashed;
  $("#pinBtn").classList.toggle("on", !!n.pinned);
  $("#pinBtn").title = n.pinned ? "Unpin" : "Pin";
  $("#favBtn").classList.toggle("on", !!n.favorite);
  $("#favBtn i").className = n.favorite
    ? "fa-solid fa-star"
    : "fa-regular fa-star";
  $('[data-m="archive"] span').textContent = n.archived
    ? "Unarchive"
    : "Archive";
  $("#pinBtn").hidden = $("#favBtn").hidden = $("#moreBtn").hidden = tr;
  $("#trashBar").hidden = !tr;
  editor.contentEditable = String(!tr);
  src.readOnly = tr;
  titleEl.readOnly = tr;
  $("#tools").style.opacity = tr ? 0.4 : 1;
  $("#tools").style.pointerEvents = tr ? "none" : "";
}
function loadActive() {
  const n = notes[activeId];
  if (!n) return;
  let d = drafts[n.id];
  if (d && d.t <= n.modified) {
    delete drafts[n.id];
    chrome.storage.local.remove("draft:" + n.id);
    d = null;
  }
  titleEl.value = d ? d.title : n.title || "";
  editor.innerHTML = MD.cleanNoteHtml(d ? d.html : n.html);
  cleanColors();
  syncMarkers();
  dirty = !!d && !n.trashed;
  clearTimeout(intervalTimer);
  intervalTimer = null;
  paintActions();
  updateCounts();
  updateMeta();
  refreshViews();
  showDefaults();
  paintSave();
  if (dirty) {
    scheduleSave();
    if (saveMode() !== "instant")
      setStatus("Draft restored · press Save to keep it", false, "fa-pen");
  } else setStatus(saveMode() === "instant" ? "Auto-saved" : "Saved");
}
async function openNote(id, focus) {
  await leave();
  if (!notes[id]) return;
  activeId = id;
  chrome.storage.local.set({ activeSide: id });
  loadActive();
  renderList();
  closeDrawer();
  for (const el of [titleEl, editor]) {
    el.classList.remove("swap");
    void el.offsetWidth;
    el.classList.add("swap");
  }
  if (focus) editor.focus();
}
async function newNote() {
  await leave();
  if (mode === "read") setMode("rich", { noSave: true });
  const now = Date.now(),
    nb = curNb()?.id;
  const n = {
    id: uid(),
    title: "",
    html: "",
    created: now,
    modified: now,
    pinned: false,
    favorite: false,
    archived: false,
    trashed: false,
  };
  if (nb) n.nb = nb;
  await persist(n);
  if (!nb) view = "all";
  query = "";
  searchEl.value = "";
  await openNote(n.id);
  titleEl.focus();
}
function pickNext() {
  const arr = visibleNotes();
  if (arr.length) return openNote(arr[0].id);
  const other = Object.values(notes)
    .filter((n) => !n.trashed && !n.archived)
    .sort((a, b) => b.modified - a.modified)[0];
  return other ? openNote(other.id) : newNote();
}
async function patch(changes, msg) {
  await flush();
  await persist({ ...notes[activeId], ...changes, modified: Date.now() });
  paintActions();
  renderList();
  updateMeta();
  if (msg) toast(msg);
  if (!inView(notes[activeId], view) && !query) pickNext();
}
const togglePin = () => patch({ pinned: !notes[activeId].pinned });
const toggleFav = () => patch({ favorite: !notes[activeId].favorite });
$("#pinBtn").onclick = togglePin;
$("#favBtn").onclick = toggleFav;
$("#restoreBtn").onclick = () => patch({ trashed: false }, "Restored");
$("#purgeBtn").onclick = async () => {
  if (!(await confirmPurge())) return;
  const n = notes[activeId];
  dirty = false;
  clearTimeout(intervalTimer);
  intervalTimer = null;
  paintSave();
  delete drafts[n.id];
  chrome.storage.local.remove("draft:" + n.id);
  await FS.remove(n);
  delete notes[n.id];
  await chrome.storage.local.remove("note:" + n.id);
  toast("Deleted");
  pickNext();
};

/* ---------- drawer, search, folders ---------- */
function paintSidebar() {
  const off = !!prefs.sidebarHidden;
  $("#app").classList.toggle("sb-off", off);
  const k = keysFor(prefs, "toggleSidebar")[0];
  const mb = $("#menuBtn"),
    wide = WIDE.matches;
  mb.title = !wide ? "All notes" : (off ? "Show sidebar" : "Hide sidebar") + (k ? ` (${k})` : "");
  mb.setAttribute("aria-expanded", String(!off));
  mb.querySelector("i").className = "fa-solid " + (!wide ? "fa-bars" : off ? "fa-angles-right" : "fa-angles-left");
}
function setSidebar(hidden) {
  prefs = { ...prefs, sidebarHidden: hidden };
  savePrefs(prefs);
  paintSidebar();
}
function toggleSidebar() {
  if (!WIDE.matches) return toggleDrawer(); /* narrow panel: the sidebar is already a slide-over */
  setSidebar(!prefs.sidebarHidden);
}
WIDE.addEventListener("change", paintSidebar);
const openDrawer = () => {
  if (WIDE.matches && prefs.sidebarHidden) setSidebar(false);
  drawer.classList.add("open");
  scrim.hidden = false;
  renderList(true);
};
function closeDrawer() {
  drawer.classList.remove("open");
  scrim.hidden = true;
}
const toggleDrawer = () =>
  drawer.classList.contains("open") ? closeDrawer() : openDrawer();
$("#menuBtn").onclick = toggleSidebar;
scrim.onclick = closeDrawer;
$("#newBtn").onclick = newNote;
searchEl.oninput = () => {
  query = searchEl.value;
  renderList();
};
$("#cats").onclick = (e) => {
  const b = e.target.closest("[data-view]");
  if (b) {
    view = b.dataset.view;
    renderList(true);
  }
};

/* ---------- notebooks (spaces for notes) ---------- */
const nbList = () =>
  Object.values(NOTEBOOKS).sort(
    (a, b) => !!b.pinned - !!a.pinned || a.name.localeCompare(b.name),
  );
const curNb = () =>
  view.startsWith("nb:") ? NOTEBOOKS[view.slice(3)] || null : null;
const nbBtn = $("#nbBtn"),
  nbPanel = $("#nbPanel"),
  nbFind = $("#nbFind");
function renderNotebooks() {
  const b = curNb();
  const counts = {};
  let total = 0;
  for (const n of Object.values(notes))
    if (!n.trashed && !n.archived) {
      total++;
      if (n.nb) counts[n.nb] = (counts[n.nb] || 0) + 1;
    }
  $("#nbLabel").textContent = b ? b.name : "All notebooks";
  $("#nbCount").textContent = b ? counts[b.id] || 0 : total;
  nbBtn.classList.toggle("on", !!b);
  if (nbPanel.hidden) return;

  const q = nbFind.value.trim().toLowerCase();
  const row = (id, name, icon, count, more) =>
    `<div class="nb-row${(b?.id || "") === id ? " on" : ""}"><button type="button" class="nb-go" data-nb="${id}" title="${mdEsc(name)}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span>${mdEsc(name)}</span><em>${count}</em></button>${more ? `<button type="button" class="nb-more" data-more="${id}" title="Notebook options" aria-label="Options for ${mdEsc(name)}"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></button>` : '<span class="nb-more"></span>'}</div>`;
  const list = nbList().filter((x) => x.name.toLowerCase().includes(q));
  const pinned = list.filter((x) => x.pinned),
    rest = list.filter((x) => !x.pinned);
  const rows = (arr) =>
    arr
      .map((x) => row(x.id, x.name, x.pinned ? "fa-thumbtack" : "fa-book", counts[x.id] || 0, true))
      .join("");
  const box = $("#nbs"),
    top = box.scrollTop;
  box.innerHTML =
    (q ? "" : row("", "All notebooks", "fa-layer-group", total, false)) +
    (pinned.length ? `<p class="nb-cap">Pinned</p>${rows(pinned)}` : "") +
    (pinned.length && rest.length ? '<p class="nb-cap">Others</p>' : "") +
    rows(rest) +
    (list.length ? "" : `<p class="nb-empty">${q ? "No notebook matches." : "No notebooks yet."}</p>`);
  box.scrollTop = top;
}
function toggleNbPanel(open = nbPanel.hidden) {
  nbPanel.hidden = !open;
  nbBtn.setAttribute("aria-expanded", String(open));
  if (!open) return;
  nbFind.value = "";
  renderNotebooks();
  $("#nbs .nb-row.on")?.scrollIntoView({ block: "nearest" });
  nbFind.focus();
}
function openNotebook(id) {
  view = id ? "nb:" + id : "all";
  toggleNbPanel(false);
  renderList(true);
  nbBtn.focus();
}
async function toggleNotebookPin(b) {
  if (b.pinned) delete b.pinned;
  else b.pinned = true;
  await chrome.storage.local.set({ ["nb:" + b.id]: b });
  renderNotebooks();
}
function notebookMenu(e, b) {
  showCtxMenu(e, [
    { act: "rename", icon: "fa-pen", label: "<span>Rename notebook</span>" },
    { act: "nbpin", icon: "fa-thumbtack", label: `<span>${b.pinned ? "Unpin" : "Pin to top"}</span>` },
    "hr",
    { act: "delete", icon: "fa-trash-can", label: "<span>Delete notebook</span>", danger: true },
  ]);
  ctxMenu.dataset.id = b.id;
  ctxMenu.dataset.nb = "1";
}
async function createNotebook(name) {
  name = (name || "").trim().slice(0, 60);
  if (!name) return null;
  const dup = nbList().find((b) => b.name.toLowerCase() === name.toLowerCase());
  if (dup) return dup;
  const b = { id: uid(), name, created: Date.now() };
  NOTEBOOKS[b.id] = b;
  await chrome.storage.local.set({ ["nb:" + b.id]: b });
  await FS.ensureNotebook(b);
  return b;
}
async function promptNotebook() {
  const b = await createNotebook(prompt("Notebook name", ""));
  if (b) {
    view = "nb:" + b.id;
    query = "";
    searchEl.value = "";
    renderList(true);
    toast(`Notebook “${b.name}” is ready`);
  }
  return b;
}
async function renameNotebook(b) {
  if (!b) return;
  const name = (prompt("Rename notebook", b.name) || "").trim().slice(0, 60);
  if (!name || name === b.name) return;
  if (
    nbList().some(
      (x) => x.id !== b.id && x.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return toast("A notebook with that name already exists");
  await flush();
  const oldDir = FS.dirName(b);
  b.name = name;
  await chrome.storage.local.set({ ["nb:" + b.id]: b });
  await FS.ensureNotebook(b);
  for (const n of Object.values(notes)) if (n.nb === b.id) await saveNote(n);
  if (FS.dirName(b) !== oldDir) await FS.removeNotebookDir(oldDir);
  renderList();
  updateMeta();
  toast("Notebook renamed");
}
async function deleteNotebook(b) {
  if (!b) return;
  const mine = Object.values(notes).filter((n) => n.nb === b.id);
  if (!(await confirmDeleteNotebook(b.name, mine.length))) return;
  await flush();
  delete NOTEBOOKS[b.id];
  await chrome.storage.local.remove("nb:" + b.id);
  for (const n of mine) {
    delete n.nb;
    await saveNote(n);
  }
  await FS.removeNotebookDir(FS.dirName(b));
  if (view === "nb:" + b.id) view = "all";
  renderList(true);
  updateMeta();
  toast("Notebook deleted");
}
nbBtn.onclick = () => toggleNbPanel();
$("#nbs").onclick = (e) => {
  e.stopPropagation(); // the list is redrawn, so the outside-click check below would not find the target
  menu.hidden = ctxMenu.hidden = true;
  const more = e.target.closest("[data-more]");
  if (more) {
    const r = more.getBoundingClientRect();
    return notebookMenu(
      { preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 },
      NOTEBOOKS[more.dataset.more],
    );
  }
  const go = e.target.closest("[data-nb]");
  if (go) openNotebook(go.dataset.nb);
};
$("#nbAdd").onclick = () => {
  toggleNbPanel(false);
  promptNotebook();
};
nbFind.addEventListener("input", renderNotebooks);
nbPanel.addEventListener("keydown", (e) => {
  const items = [...nbPanel.querySelectorAll(".nb-go, #nbAdd")];
  const i = items.indexOf(document.activeElement);
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation(); // close only this list, not the sidebar
    ctxMenu.hidden = true;
    toggleNbPanel(false);
    nbBtn.focus();
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const next = e.key === "ArrowDown" ? i + 1 : i - 1;
    (next < 0 ? nbFind : items[Math.min(next, items.length - 1)])?.focus();
  } else if (e.key === "Enter" && e.target === nbFind) {
    e.preventDefault();
    const first = $("#nbs .nb-go");
    if (first) openNotebook(first.dataset.nb);
  }
});
document.addEventListener("click", (e) => {
  if (!nbPanel.hidden && !e.target.closest(".nb-switch")) toggleNbPanel(false);
});
const nbPop = $("#nbPop");

/* ---------- "Move to notebook" popover ---------- */
async function openNbPop(x, y, targetNoteId) {
  const targetId = targetNoteId || activeId;
  if (!notes[targetId]) return;
  if (targetId === activeId) await flush();

  const cur = notes[targetId].nb,
    tick = '<i class="fa-solid fa-check tick"></i>';
  nbPop.innerHTML =
    `<button data-id=""><i class="fa-regular fa-file"></i><span>No notebook</span>${!cur || !NOTEBOOKS[cur] ? tick : ""}</button>` +
    nbList()
      .map(
        (b) =>
          `<button data-id="${b.id}"><i class="fa-solid fa-book"></i><span>${mdEsc(b.name)}</span>${cur === b.id ? tick : ""}</button>`,
      )
      .join("") +
    '<hr><button data-new="1"><i class="fa-solid fa-plus"></i><span>New notebook…</span></button>';

  nbPop.hidden = false;
  const w = nbPop.offsetWidth,
    h = nbPop.offsetHeight;

  let left = x;
  let top = y;

  if (top + h > innerHeight - 10) {
    top = Math.max(10, y - h);
  }
  if (left + w > innerWidth - 10) {
    left = Math.max(10, innerWidth - w - 10);
  }

  nbPop.style.left = left + "px";
  nbPop.style.top = top + "px";
  nbPop.dataset.targetNote = targetId;
}

nbPop.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  nbPop.hidden = true;
  const targetId = nbPop.dataset.targetNote;
  const target = notes[targetId];
  if (!target) return;

  if (b.dataset.new) {
    const nb = await createNotebook(prompt("Notebook name", ""));
    if (nb) {
      target.nb = nb.id;
      target.modified = Date.now();
      await saveNote(target);
      renderList();
      if (targetId === activeId) updateMeta();
      toast(`Moved to “${nb.name}”`);
    }
    return;
  }
  const nbId = b.dataset.id || null;
  if (nbId) target.nb = nbId;
  else delete target.nb;
  target.modified = Date.now();
  await saveNote(target);
  renderList();
  if (targetId === activeId) updateMeta();
  toast(nbId ? `Moved to “${NOTEBOOKS[nbId].name}”` : "Removed from notebook");
});

listEl.onclick = (e) => {
  const li = e.target.closest("li[data-id]");
  if (li) openNote(li.dataset.id, true);
};
const openSettings = () => chrome.runtime.openOptionsPage();
const importInput = $("#importFile");
const pickImport = () => importInput.click();
async function importFiles(files) {
  files = [...files];
  if (!files.length) return;
  const ib = $("#importBtn");
  ib.classList.add("loading");
  await leave();
  const res = await importTextFiles(files).finally(() => ib.classList.remove("loading"));
  for (const n of res.added) notes[n.id] = n;
  toast(importMessage(res));
  if (res.added.length) {
    view = "all";
    query = "";
    searchEl.value = "";
    await openNote(res.added[0].id, true);
    renderList(true);
  }
}
importInput.onchange = () => {
  importFiles(importInput.files);
  importInput.value = "";
};
$("#importBtn").onclick = pickImport;
const dropEl = $("#drop");
let dragDepth = 0;
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
document.addEventListener("dragenter", (e) => {
  if (hasFiles(e)) {
    dragDepth++;
    dropEl.hidden = false;
  }
});
document.addEventListener("dragleave", (e) => {
  if (hasFiles(e) && --dragDepth <= 0) {
    dragDepth = 0;
    dropEl.hidden = true;
  }
});
document.addEventListener("dragover", (e) => {
  if (hasFiles(e)) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  dropEl.hidden = true;
  importFiles(e.dataTransfer.files);
});
async function printNote() {
  await flush();
  if (!notes[activeId]) return;
  chrome.tabs.create({
    url: new URL("../print/print.html?id=" + encodeURIComponent(activeId), location.href).href,
  });
}
const openTab = async () => {
  // Already a full page? Then there is no side panel to hide, and we must not close ourselves.
  const here = await chrome.tabs.getCurrent();
  await chrome.tabs.create({ url: new URL("sidepanel.html", location.href).href });
  if (here) return;
  await flush();
  window.close(); // closes the side panel
};
$("#settingsBtn").onclick = openSettings;
$("#tabBtn").onclick = openTab;
$("#fullBtn").onclick = openTab;

titleEl.addEventListener("input", touch);
titleEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    editor.focus();
  }
});

/* ---------- more menu ---------- */
const menu = $("#menu"),
  colorPop = $("#colorPop");

$("#moreBtn").onclick = (e) => {
  e.stopPropagation();
  colorPop.hidden = true;
  if (menu.hidden) {
    const rect = e.currentTarget.getBoundingClientRect();
    menu.hidden = false;
    const w = menu.offsetWidth;
    menu.style.top = rect.bottom + 6 + "px";
    menu.style.left =
      Math.max(8, Math.min(innerWidth - w - 8, rect.right - w)) + "px";
  } else {
    menu.hidden = true;
  }
};

menu.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-m]");
  if (!b) return;
  const rect = b.getBoundingClientRect();
  menu.hidden = true;
  const n = notes[activeId];
  switch (b.dataset.m) {
    case "move":
      e.stopPropagation();
      openNbPop(rect.left, rect.bottom + 4, activeId);
      break;
    case "archive":
      patch({ archived: !n.archived }, n.archived ? "Unarchived" : "Archived");
      break;
    case "trash":
      patch({ trashed: true, pinned: false }, "Moved to Trash");
      break;
    case "download": {
      await flush();
      const blob = new Blob([toMarkdown(notes[activeId])], {
        type: "text/markdown",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = FS.fileName(notes[activeId]);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      break;
    }
    case "copymd":
      navigator.clipboard
        .writeText(currentMd())
        .then(() => toast("Markdown copied"))
        .catch(() => toast("Could not copy"));
      break;
    case "pdf":
      printNote();
      break;
    case "import":
      pickImport();
      break;
    case "tools":
      toggleTools();
      break;
    case "pintools":
      pinTools();
      break;
    case "spell":
      toggleSpell();
      break;
    case "lines":
      prefs = { ...prefs, lineNumbers: !prefs.lineNumbers };
      savePrefs(prefs);
      applyPrefs();
      toast(prefs.lineNumbers ? "Line numbers on" : "Line numbers off");
      break;
    case "tab":
      openTab();
      break;
    case "settings":
      openSettings();
      break;
  }
});

menu.onclick = (e) => {
  e.stopPropagation();
};

/* ---------- Context Menu ---------- */
const ctxMenu = $("#ctxMenu");

document.addEventListener("click", (e) => {
  if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true;
  if (
    !colorPop.hidden &&
    !colorPop.contains(e.target) &&
    !e.target.closest('[data-cmd="textColor"],[data-cmd="highlight"]')
  )
    colorPop.hidden = true;
  if (!nbPop.hidden && !nbPop.contains(e.target)) nbPop.hidden = true;
  if (
    !ctxMenu.hidden &&
    !ctxMenu.contains(e.target) &&
    !e.target.closest("#ctxMenu")
  )
    ctxMenu.hidden = true;
});

function showCtxMenu(e, items) {
  e.preventDefault();
  e.stopPropagation();
  ctxMenu.innerHTML = items
    .map((it) =>
      it === "hr"
        ? "<hr>"
        : `<button data-act="${it.act}" class="${it.danger ? "danger" : ""}"><i class="fa-solid ${it.icon}"></i>${it.label}</button>`,
    )
    .join("");
  ctxMenu.hidden = false;

  const x = e.clientX,
    y = e.clientY,
    w = ctxMenu.offsetWidth,
    h = ctxMenu.offsetHeight;
  const left = Math.min(x, innerWidth - w - 10);
  const top = Math.min(y, innerHeight - h - 10);

  ctxMenu.style.left = left + "px";
  ctxMenu.style.top = top + "px";
}

// Handle the click (not mousedown): the menu stays under the pointer until the click
// finishes, so the page's outside-click handler can't immediately close the popover
// this action opens (e.g. "Move to notebook…").
ctxMenu.onclick = async (e) => {
  e.stopPropagation();
  const b = e.target.closest("button");
  if (!b) return;
  const act = b.dataset.act;
  const id = ctxMenu.dataset.id,
    isNb = ctxMenu.dataset.nb;

  const ctxRect = ctxMenu.getBoundingClientRect();

  e.preventDefault();
  e.stopPropagation();

  ctxMenu.hidden = true;

  if (act === "move") {
    openNbPop(ctxRect.left, ctxRect.top, id);
    return;
  }
  if (act === "nbpin") return toggleNotebookPin(NOTEBOOKS[id]);
  if (act === "rename") {
    if (isNb) {
      await renameNotebook(NOTEBOOKS[id]);
    } else {
      const n = notes[id];
      const name = (prompt("Rename note", titleOf(n)) || "").trim();
      if (!name || name === titleOf(n)) return;
      n.title = name;
      n.modified = Date.now();
      await saveNote(n);
      if (id === activeId) titleEl.value = name;
      renderList();
      toast("Note renamed");
    }
  }
  if (act === "delete") {
    if (isNb) {
      await deleteNotebook(NOTEBOOKS[id]);
    } else {
      const n = notes[id];
      if (n.trashed) {
        if (!(await confirmPurge())) return;
        dirty = false;
        clearTimeout(intervalTimer);
        intervalTimer = null;
        paintSave();
        delete drafts[n.id];
        chrome.storage.local.remove("draft:" + n.id);
        await FS.remove(n);
        delete notes[n.id];
        await chrome.storage.local.remove("note:" + n.id);
        toast("Deleted");
        pickNext();
      } else {
        n.trashed = true;
        n.pinned = false;
        n.modified = Date.now();
        await saveNote(n);
        renderList();
        toast("Moved to Trash");
        if (id === activeId) pickNext();
      }
    }
  }
  if (act === "archive") {
    const n = notes[id];
    n.archived = !n.archived;
    n.modified = Date.now();
    await saveNote(n);
    renderList();
    toast(n.archived ? "Archived" : "Unarchived");
    if (id === activeId && !inView(n, view) && !query) pickNext();
  }
  if (act === "restore") {
    const n = notes[id];
    n.trashed = false;
    n.modified = Date.now();
    await saveNote(n);
    renderList();
    toast("Restored");
    if (id === activeId) pickNext();
  }
};

function setupContextMenus() {
  listEl.oncontextmenu = (e) => {
    const li = e.target.closest("li[data-id]");
    if (!li) return;
    const n = notes[li.dataset.id];
    if (!n) return;
    const items = [
      {
        act: "move",
        icon: "fa-book",
        label: "<span>Move to notebook…</span>",
      },
      { act: "rename", icon: "fa-pen", label: "<span>Rename</span>" },
      n.trashed
        ? {
            act: "restore",
            icon: "fa-trash-can-arrow-up",
            label: "<span>Restore</span>",
          }
        : {
            act: "archive",
            icon: "fa-box-archive",
            label: `<span>${n.archived ? "Unarchive" : "Archive"}</span>`,
          },
      "hr",
      {
        act: "delete",
        icon: "fa-trash-can",
        label: `<span>${n.trashed ? "Delete forever" : "Move to Trash"}</span>`,
        danger: true,
      },
    ];
    ctxMenu.dataset.id = n.id;
    ctxMenu.dataset.nb = "";
    showCtxMenu(e, items);
  };
  $("#nbs").oncontextmenu = (e) => {
    const btn = e.target.closest("[data-nb]");
    const b = btn && NOTEBOOKS[btn.dataset.nb];
    if (b) notebookMenu(e, b);
  };
}

/* ---------- editing commands ---------- */
document.execCommand("defaultParagraphSeparator", false, "p");
let lastRange = null,
  pendingFont = null,
  pendingSize = null;
const inEditor = (n) => n && editor.contains(n);
function restoreRange() {
  editor.focus();
  if (lastRange) {
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(lastRange);
  }
}
const cssWrap = (fn) => {
  editor.focus();
  document.execCommand("styleWithCSS", false, true);
  fn();
  document.execCommand("styleWithCSS", false, false);
};
const closest = (tag) => {
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  let node = sel.anchorNode;
  if (node && node.nodeType === 3) node = node.parentElement;
  const el = node?.closest?.(tag);
  return el && editor.contains(el) ? el : null;
};
function ex(cmd, val) {
  if (cmd === "undo" && lastMove && lastMove.kind !== "text" && undoMove()) return;
  if ((cmd === "undo" || cmd === "redo") && inSrcMode()) {
    src.focus();
    document.execCommand(cmd);
    return;
  }
  editor.focus();
  document.execCommand(cmd, false, val);
  touch();
  refreshTools();
}
function selBlocks() {
  const sel = getSelection();
  if (!sel.rangeCount) return [];
  const r = sel.getRangeAt(0);
  return [
    ...editor.querySelectorAll("p,div,h1,h2,h3,li,blockquote,pre"),
  ].filter((el) => r.intersectsNode(el));
}
function stripBlockSizing(blocks) {
  for (const b of blocks)
    b.querySelectorAll("span,font").forEach((s) => {
      if (s.tagName === "FONT") s.removeAttribute("size");
      s.style.removeProperty("font-size");
      s.style.removeProperty("line-height");
      s.style.removeProperty("font-weight");
      if (!s.getAttribute("style")?.trim()) s.removeAttribute("style");
    });
}
function insertRule() {
  editor.focus();
  const before = new Set(editor.querySelectorAll("hr"));
  document.execCommand("insertHorizontalRule");
  const hr = [...editor.querySelectorAll("hr")].find((h) => !before.has(h));
  if (hr) {
    let next = hr.nextElementSibling;
    if (!next) {
      next = document.createElement("p");
      next.innerHTML = "<br>";
      hr.after(next);
    }
    const range = document.createRange();
    range.selectNodeContents(next);
    range.collapse(true);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  touch();
  refreshTools();
}
/* ---- code block exit: keep a normal paragraph after every code block so the cursor can leave it ---- */
function paraAfter(pre) {
  let next = pre.nextElementSibling;
  if (!next) {
    next = document.createElement("p");
    next.innerHTML = "<br>";
    pre.after(next);
  }
  return next;
}
function ensureParaAfterCode() {
  const last = editor.lastElementChild;
  if (last && last.tagName === "PRE") paraAfter(last);
}
function trimPreEnd(pre) {
  // drop the empty last line(s) the user typed to get out
  for (;;) {
    const n = pre.lastChild;
    if (!n) break;
    if (n.nodeType === 3 && /\n$|^$/.test(n.data)) {
      n.data = n.data.replace(/\n+$/, "");
      if (!n.data) { n.remove(); continue; }
      break;
    }
    if (n.nodeType === 1 && n.tagName === "BR") { n.remove(); continue; }
    break;
  }
  if (!pre.firstChild) pre.innerHTML = "<br>";
}
function exitCode(pre) {
  trimPreEnd(pre);
  const next = paraAfter(pre);
  const r = document.createRange();
  r.selectNodeContents(next);
  r.collapse(true);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
  touch();
  refreshTools();
}
function rangeText(r) {
  // text of a range with <br> counted as a line break (range.toString() ignores them)
  const d = document.createElement("div");
  d.append(r.cloneContents());
  d.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  return d.textContent.replace(/[\u200b\ufeff]/g, "");
}
function caretAtPreEnd(pre) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return false;
  const r = document.createRange();
  r.selectNodeContents(pre);
  r.setStart(sel.anchorNode, sel.anchorOffset);
  // only the trailing placeholder <br> (or nothing) may follow the caret
  return rangeText(r).replace(/\n$/, "") === "";
}
function caretAfterBlankLine(pre) {
  const sel = getSelection();
  const r = document.createRange();
  r.selectNodeContents(pre);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  const t = rangeText(r);
  return t === "" || t.endsWith("\n");
}
function block(tag) {
  if (tag === "hr") return insertRule();
  editor.focus();
  const cur = (document.queryCommandValue("formatBlock") || "")
    .toLowerCase()
    .replace(/[<>]/g, "");
  const target = cur === tag ? "p" : tag,
    wasHead = /^h[1-6]$/.test(cur),
    isHead = /^h[1-6]$/.test(target);
  document.execCommand("formatBlock", false, target);
  stripBlockSizing(selBlocks());
  if (target === "pre") ensureParaAfterCode();
  if (wasHead && !isHead && document.queryCommandState("bold"))
    document.execCommand("bold");
  touch();
  refreshTools();
}
function list(cmd) {
  editor.focus();
  const ul = closest("ul");
  if (cmd === "insertUnorderedList" && ul?.classList.contains("check"))
    ul.classList.remove("check");
  else document.execCommand(cmd);
  touch();
  refreshTools();
}
function checklist() {
  editor.focus();
  const ul = closest("ul");
  if (ul?.classList.contains("check"))
    document.execCommand("insertUnorderedList");
  else {
    if (!ul) document.execCommand("insertUnorderedList");
    closest("ul")?.classList.add("check");
  }
  touch();
  refreshTools();
}
function clearFmt() {
  editor.focus();
  document.execCommand("removeFormat");
  document.execCommand("unlink");
  document.execCommand("formatBlock", false, "p");
  editor
    .querySelectorAll("span[style]")
    .forEach((s) => s.removeAttribute("style"));
  touch();
  refreshTools();
}
function fixTemp() {
  editor.querySelectorAll('span[style*="FlynnTmpFont"]').forEach((s) => {
    s.style.fontFamily = pendingFont || "";
  });
  editor.querySelectorAll('span[style*="xxx-large"]').forEach((s) => {
    s.style.fontSize = (pendingSize || prefs.fontSize) + "px";
  });
  editor.querySelectorAll('font[size="7"]').forEach((f) => {
    f.removeAttribute("size");
    f.style.fontSize = (pendingSize || prefs.fontSize) + "px";
  });
  editor.querySelectorAll('font[face="FlynnTmpFont"]').forEach((f) => {
    f.removeAttribute("face");
    if (pendingFont) f.style.fontFamily = pendingFont;
  });
  cleanColors();
}
function cleanColors() {
  editor.querySelectorAll("[style]").forEach((el) => {
    const s = el.style;
    if (s.color === "rgb(1, 2, 3)") s.removeProperty("color");
    if (
      ["rgb(1, 2, 4)", "transparent", "rgba(0, 0, 0, 0)"].includes(
        s.backgroundColor,
      )
    )
      s.removeProperty("background-color");
    if (!el.getAttribute("style")?.trim()) el.removeAttribute("style");
  });
  editor
    .querySelectorAll('font[color="#010203"],font[color="#010204"]')
    .forEach((f) => f.removeAttribute("color"));
}
let typing = null;
function rememberTyping(look) {
  const s = getSelection();
  if (!s.rangeCount || !s.isCollapsed) {
    typing = null;
    return;
  }
  const same =
    typing && typing.node === s.anchorNode && typing.offset === s.anchorOffset;
  typing = {
    node: s.anchorNode,
    offset: s.anchorOffset,
    look: { ...(same ? typing.look : {}), ...look },
  };
}
function applyFont(key) {
  if (!key || !FONTS[key]) return;
  pendingFont = FONTS[key].stack;
  restoreRange();
  cssWrap(() => document.execCommand("fontName", false, "FlynnTmpFont"));
  fixTemp();
  rememberTyping({ font: key });
  touch();
  refreshTools();
}
function applySize(px) {
  if (!+px) return;
  pendingSize = +px;
  restoreRange();
  cssWrap(() => document.execCommand("fontSize", false, "7"));
  fixTemp();
  rememberTyping({ size: +px });
  touch();
  refreshTools();
}
function applyColor(kind, color) {
  restoreRange();
  const none = kind === "fore" ? "#010203" : "transparent";
  cssWrap(() =>
    document.execCommand(
      kind === "fore" ? "foreColor" : "hiliteColor",
      false,
      color || none,
    ),
  );
  fixTemp();
  touch();
  colorPop.hidden = true;
  refreshTools();
}
const SWATCH = {
  fore: [
    "#e03131",
    "#f08c00",
    "#2f9e44",
    "#1c7ed6",
    "#7048e8",
    "#d6336c",
    "#495057",
    "#868e96",
    "#0b7285",
    "#a61e4d",
    "#5c940d",
    "#ffffff",
  ],
  back: [
    "#fff3a3",
    "#ffd8a8",
    "#c3fae8",
    "#d0ebff",
    "#e5dbff",
    "#ffdeeb",
    "#d8f5a2",
    "#e9ecef",
    "#ffec99",
    "#ffc9c9",
    "#bac8ff",
    "#99e9f2",
  ],
};
function openColors(kind, anchor) {
  menu.hidden = true;
  const basics = kind === "fore" ? SWATCH.fore : SWATCH.back;
  const noneLabel = kind === "fore" ? "Default text color" : "No highlight";
  colorPop.innerHTML =
    `<button class="none" data-c="" title="${noneLabel}"><i class="fa-solid fa-ban"></i><span>${noneLabel}</span></button>` +
    basics
      .map(
        (c) =>
          `<button data-c="${c}" style="background:${c}" title="${c}" aria-label="${c}"></button>`,
      )
      .join("");
  colorPop.onclick = (e) => {
    const b = e.target.closest("[data-c]");
    if (b) applyColor(kind, b.dataset.c || null);
  };
  // show first, then measure: a hidden element has no size, which used to
  // push the picker off the edge of narrow panels
  colorPop.hidden = false;
  const a = anchor.getBoundingClientRect(),
    w = colorPop.offsetWidth,
    h = colorPop.offsetHeight;
  let top = a.bottom + 6;
  if (top + h > innerHeight - 8) top = Math.max(8, a.top - h - 6);
  colorPop.style.top = top + "px";
  colorPop.style.left =
    Math.max(8, Math.min(innerWidth - w - 8, a.left + a.width / 2 - w / 2)) +
    "px";
}

const ACT = {
  sizeUp: () => stepSize(1),
  sizeDown: () => stepSize(-1),
  toggleTools,
  toggleSidebar,
  pinTools,
  importNotes: pickImport,
  pdf: printNote,
  bold: () => ex("bold"),
  italic: () => ex("italic"),
  underline: () => ex("underline"),
  strike: () => ex("strikeThrough"),
  textColor: () => openColors("fore", $('[data-cmd="textColor"]')),
  highlight: () => openColors("back", $('[data-cmd="highlight"]')),
  h1: () => block("h1"),
  h2: () => block("h2"),
  h3: () => block("h3"),
  cycleView: () => cycleView(),
  outline: () => toggleOutline(),
  find: () => openFind(),
  replace: () => openFind(true),
  p: () => block("p"),
  quote: () => block("blockquote"),
  code: () => block("pre"),
  ul: () => list("insertUnorderedList"),
  ol: () => list("insertOrderedList"),
  check: checklist,
  save: saveNow,
  undo: () => ex("undo"),
  redo: () => ex("redo"),
  clear: clearFmt,
  link: openLink,
  hr: () => block("hr"),
  spell: toggleSpell,
  newNote,
  search: () => {
    openDrawer();
    searchEl.focus();
  },
  list: toggleDrawer,
  pin: togglePin,
  fav: toggleFav,
  settings: openSettings,
};
$("#tools").addEventListener("mousedown", (e) => {
  if (!e.target.closest(".sg-select")) e.preventDefault();
  else captureRange();
});
$("#tools").addEventListener("focusin", captureRange);
$("#tools").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cmd]");
  if (b) ACT[b.dataset.cmd]?.();
});
fontSel.innerHTML =
  Object.entries(FONTS)
    .map(([k, f]) => `<option value="${k}">${f.label}</option>`)
    .join("") + '<option class="dyn" value="" hidden></option>';
const SIZES = [
  10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64,
];
sizeSel.innerHTML =
  SIZES.map((s) => `<option value="${s}">${s}</option>`).join("") +
  '<option class="dyn" value="" hidden></option>';
function showOption(sel, value, label) {
  const dyn = sel.querySelector(".dyn");
  if (
    value != null &&
    [...sel.options].some((o) => o !== dyn && o.value === String(value))
  ) {
    sel.value = String(value);
    return;
  }
  dyn.value = value == null ? "" : String(value);
  dyn.textContent = label;
  sel.value = dyn.value;
  dyn.selected = true;
}
fontSel.onchange = () => {
  applyFont(fontSel.value);
};
function stepSize(dir) {
  const look = currentLook(),
    typed = typing?.look?.size;
  const cur = typed ?? (look.size != null ? look.size : prefs.fontSize);
  const next =
    dir > 0
      ? SIZES.find((x) => x > cur)
      : [...SIZES].reverse().find((x) => x < cur);
  if (!next) return toast(dir > 0 ? "Largest size" : "Smallest size");
  applySize(next);
  for (const b of document.querySelectorAll(".step")) {
    b.classList.remove("bump");
    void b.offsetWidth;
  }
  $(dir > 0 ? ".step.inc" : ".step.dec")?.classList.add("bump");
}
sizeSel.onchange = () => {
  applySize(sizeSel.value);
};

const elOf = (n) => n && (n.nodeType === 3 ? n.parentElement : n);
const normStack = (st) => st.replace(/["'\s]/g, "").toLowerCase();
function selectedElements() {
  const sel = getSelection();
  if (!sel.rangeCount) return [];
  const r = sel.getRangeAt(0);
  if (sel.isCollapsed) return [elOf(sel.anchorNode)];
  const root = r.commonAncestorContainer;
  if (root.nodeType === 3) return [root.parentElement];
  const out = new Set(),
    w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()) && out.size < 400; ) {
    if (!r.intersectsNode(n)) continue;
    const a = n === r.startContainer ? r.startOffset : 0,
      z = n === r.endContainer ? r.endOffset : n.length;
    if (
      z > a &&
      n.data
        .slice(a, z)
        .replace(/\u200b/g, "")
        .trim()
    )
      out.add(n.parentElement);
  }
  return out.size ? [...out] : [elOf(r.startContainer)];
}
function currentLook() {
  const els = selectedElements().filter((e) => e && editor.contains(e));
  if (!els.length) return {};
  const sizes = new Set(),
    fonts = new Set();
  for (const el of els) {
    const cs = getComputedStyle(el);
    sizes.add(Math.round(parseFloat(cs.fontSize)));
    fonts.add(normStack(cs.fontFamily));
  }
  let font = null;
  if (fonts.size === 1) {
    const f = [...fonts][0];
    font =
      Object.keys(FONTS).find((k) => normStack(FONTS[k].stack) === f) ||
      Object.keys(FONTS).find(
        (k) => normStack(FONTS[k].stack).split(",")[0] === f.split(",")[0],
      ) ||
      "";
  }
  return { size: sizes.size === 1 ? [...sizes][0] : null, font };
}
function captureRange() {
  const sel = getSelection();
  if (sel.rangeCount && inEditor(sel.anchorNode))
    lastRange = sel.getRangeAt(0).cloneRange();
}
function refreshTools() {
  const sel = getSelection();
  captureRange();
  if (document.activeElement !== editor) return;
  updateListbar();
  layoutHeads();
  const on = (cmd, v) => $(`[data-cmd="${cmd}"]`)?.classList.toggle("on", !!v);
  try {
    on("bold", document.queryCommandState("bold"));
    on("italic", document.queryCommandState("italic"));
    on("underline", document.queryCommandState("underline"));
    on("strike", document.queryCommandState("strikeThrough"));
    const b = (document.queryCommandValue("formatBlock") || "").toLowerCase();
    on("h1", b === "h1");
    on("h2", b === "h2");
    on("h3", b === "h3");
    on("code", b === "pre");
    on("quote", b === "blockquote");
    on(
      "ul",
      document.queryCommandState("insertUnorderedList") && !closest("ul.check"),
    );
    on("ol", document.queryCommandState("insertOrderedList"));
    on("check", closest("ul.check"));
  } catch {}
  if (
    typing &&
    !(
      sel.isCollapsed &&
      sel.anchorNode === typing.node &&
      sel.anchorOffset === typing.offset
    )
  )
    typing = null;
  const look = { ...currentLook(), ...(typing ? typing.look : {}) };
  if ("size" in look)
    showOption(sizeSel, look.size, look.size == null ? "—" : look.size);
  if ("font" in look)
    showOption(
      fontSel,
      look.font,
      look.font == null ? "Mixed fonts" : "Custom font",
    );
}
document.addEventListener("selectionchange", refreshTools);

const linkbar = $("#linkbar"),
  linkUrl = $("#linkUrl");
function openLink() {
  if (!lastRange) editor.focus();
  linkUrl.value = closest("a")?.getAttribute("href") || "";
  linkbar.hidden = false;
  linkUrl.focus();
  linkUrl.select();
}
function closeLink() {
  linkbar.hidden = true;
  restoreRange();
}
$("#linkCancel").onclick = closeLink;
linkUrl.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeLink();
});
linkbar.addEventListener("submit", (e) => {
  e.preventDefault();
  let url = linkUrl.value.trim();
  restoreRange();
  if (!url) document.execCommand("unlink");
  else {
    if (/^\s*javascript:/i.test(url))
      return toast("That link type is not allowed");
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
    if (getSelection().isCollapsed)
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${url.replace(/"/g, "%22")}">${url.replace(/</g, "&lt;")}</a>&nbsp;`,
      );
    else document.execCommand("createLink", false, url);
  }
  linkbar.hidden = true;
  touch();
});

const blockOf = (node) => {
  let el = node && (node.nodeType === 3 ? node.parentElement : node);
  while (el && el !== editor) {
    if (/^(P|DIV|H1|H2|H3|LI|PRE|BLOCKQUOTE)$/.test(el.tagName)) return el;
    el = el.parentElement;
  }
  return null;
};
function syncMarkers() {
  editor.querySelectorAll("li").forEach((li) => {
    const nested = !!li.parentElement.closest("li");
    const w = document.createTreeWalker(li, NodeFilter.SHOW_TEXT, {
      acceptNode: (t) =>
        t.parentElement.closest("li") === li &&
        t.data.replace(/[\u200b\s]/g, "")
          ? 1
          : 3,
    });
    const t = w.nextNode(),
      base = getComputedStyle(li),
      cs = t ? getComputedStyle(t.parentElement) : base;
    const parentLi = nested ? li.parentElement.closest("li") : null;
    const put = (prop, val, same) => {
      const v = same
        ? parentLi && getComputedStyle(parentLi).getPropertyValue(prop).trim()
          ? "initial"
          : ""
        : val;
      if (v) {
        if (li.style.getPropertyValue(prop) !== v)
          li.style.setProperty(prop, v);
      } else if (li.style.getPropertyValue(prop)) li.style.removeProperty(prop);
    };
    put("--m-w", cs.fontWeight, cs.fontWeight === base.fontWeight);
    put("--m-i", cs.fontStyle, cs.fontStyle === base.fontStyle);
    put("--m-s", cs.fontSize, cs.fontSize === base.fontSize);
    put("--m-f", cs.fontFamily, cs.fontFamily === base.fontFamily);
    put("--m-c", cs.color, cs.color === base.color);
    if (!li.getAttribute("style")?.trim()) li.removeAttribute("style");
  });
}
const listbar = $("#listbar"),
  lbStart = $("#lbStart");
let lbOl = null;
function updateListbar() {
  lbOl = closest("ol");
  listbar.hidden = !lbOl || !!notes[activeId]?.trashed;
  if (lbOl && document.activeElement !== lbStart)
    lbStart.value = lbOl.start || 1;
}
function setStart(n) {
  if (!lbOl) return;
  n = Math.max(1, Math.min(9999, Math.round(+n) || 1));
  if (n === 1) lbOl.removeAttribute("start");
  else lbOl.setAttribute("start", n);
  lbStart.value = n;
  touch();
}
listbar.addEventListener("mousedown", (e) => {
  if (!e.target.closest("input")) e.preventDefault();
});
lbStart.onchange = () => setStart(lbStart.value);
lbStart.onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    setStart(lbStart.value);
    restoreRange();
  }
};
$("#lbRestart").onclick = () => setStart(1);
$("#lbCont").onclick = () => {
  if (!lbOl) return;
  let p = lbOl.previousElementSibling;
  while (p && p.tagName !== "OL") p = p.previousElementSibling;
  if (!p) return toast("There is no numbered list above this one");
  setStart((p.start || 1) + p.querySelectorAll(":scope > li").length);
};

/* ---------- code block header: language, Copy, Download ----------
   Each <pre> gets a header drawn in a layer above the editor (outside it, so it is never saved
   into the note). The layer follows the blocks as the text scrolls, wraps or changes. */
const heads = $("#codeHeads");
const CODE_LANGS = [
  ["", "text"], ["md", "md"], ["js", "js"], ["ts", "ts"], ["py", "py"],
  ["c", "c"], ["cpp", "cpp"], ["cs", "cs"], ["java", "java"], ["go", "go"],
  ["rs", "rs"], ["php", "php"], ["sql", "sql"], ["json", "json"],
  ["yaml", "yaml"], ["html", "html"], ["css", "css"], ["bash", "bash"],
];
const LANG_EXT = { "": "txt", bash: "sh", python: "py", javascript: "js", typescript: "ts", "c++": "cpp", "c#": "cs", rust: "rs", markdown: "md", text: "txt" };
const headOf = new Map(); // pre -> header element
const codeText = (pre) => preText(pre);
function langOptions(sel, lang) {
  sel.innerHTML = "";
  for (const [v, l] of CODE_LANGS) sel.add(new Option(l, v));
  // a language that is not in the list (for example "rb" from an import) is added so it is not lost
  if (lang && !CODE_LANGS.some(([v]) => v === lang)) sel.add(new Option(lang, lang));
  sel.value = lang;
}
function makeHead(pre) {
  const h = document.createElement("div");
  h.className = "ch";
  h.innerHTML =
    '<svg class="ch-ico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5M9.2 3 6.8 13" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<div class="sg-select sm dd-lang"><select class="ch-lang" aria-label="Code language"></select></div>' +
    '<button type="button" class="ch-btn ch-copy"><i class="fa-regular fa-copy"></i><span>Copy</span></button>' +
    '<button type="button" class="ch-btn ch-dl"><i class="fa-solid fa-download"></i><span>Download</span></button>';
  const sel = h.querySelector("select");
  sel.onchange = () => {
    const lang = cleanLang(sel.value);
    if (lang) pre.dataset.lang = lang;
    else pre.removeAttribute("data-lang");
    touch();
  };
  h.addEventListener("mousedown", (e) => {
    if (!e.target.closest(".sg-select")) e.preventDefault(); // keep the caret in the note
  });
  h.querySelector(".ch-copy").onclick = async (e) => {
    const b = e.currentTarget, label = b.querySelector("span");
    try {
      const text = codeText(pre), lang = cleanLang(pre.dataset.lang);
      // plain text for simple fields, plus a <pre><code> version so rich inputs (like a chat box) paste it as code
      const html = `<pre><code${lang ? ` class="language-${lang}"` : ""}>${mdEsc(text)}</code></pre>`;
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ]);
      } catch {
        await navigator.clipboard.writeText(text);
      }
      label.textContent = "Copied";
      b.classList.add("ok");
      setTimeout(() => { label.textContent = "Copy"; b.classList.remove("ok"); }, 1600);
    } catch {
      toast("Could not copy");
    }
  };
  h.querySelector(".ch-dl").onclick = () => {
    const lang = cleanLang(pre.dataset.lang);
    let ext = LANG_EXT[lang] ?? lang;
    if (!/^[a-z0-9]{1,6}$/.test(ext)) ext = "txt";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([codeText(pre) + "\n"], { type: "text/plain" }));
    a.download = "code." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  return h;
}
let headRaf = 0;
function layoutHeads() {
  cancelAnimationFrame(headRaf);
  headRaf = requestAnimationFrame(() => {
    const pres = [...editor.querySelectorAll("pre")];
    for (const [pre, h] of headOf)
      if (!pres.includes(pre)) { h.remove(); headOf.delete(pre); }
    // the layer covers exactly the editor box and clips headers that scroll out of it
    Object.assign(heads.style, {
      top: editor.offsetTop + "px", left: editor.offsetLeft + "px",
      width: editor.clientWidth + "px", height: editor.clientHeight + "px",
    });
    const lr = heads.getBoundingClientRect();
    const locked = !editor.isContentEditable;
    for (const pre of pres) {
      let h = headOf.get(pre);
      if (!h) { h = makeHead(pre); headOf.set(pre, h); heads.append(h); }
      const lang = cleanLang(pre.dataset.lang), sel = h.querySelector("select");
      if (sel.dataset.lang !== lang || sel.options.length === 0) {
        langOptions(sel, lang);
        sel.dataset.lang = lang;
      }
      sel.disabled = locked;
      const r = pre.getBoundingClientRect();
      h.style.top = r.top - lr.top + "px";
      h.style.left = r.left - lr.left + "px";
      h.style.width = r.width + "px";
    }
  });
}
new MutationObserver(layoutHeads).observe(editor, { childList: true, subtree: true, characterData: true, attributes: true });
new ResizeObserver(layoutHeads).observe(editor);
editor.addEventListener("scroll", layoutHeads, { passive: true });
window.addEventListener("resize", layoutHeads);

function tryAutoFormat(e) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || !inEditor(sel.anchorNode)) return;
  let blk = blockOf(sel.anchorNode);
  if (!blk) {
    document.execCommand("formatBlock", false, "p");
    blk = blockOf(getSelection().anchorNode);
  }
  if (!blk || blk.tagName === "LI" || blk.tagName === "PRE" || closest("li"))
    return;
  const r = document.createRange();
  r.selectNodeContents(blk);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  const before = r.toString();
  const num = /^\d{1,4}[.)]$/.test(before) ? parseInt(before) : 0;
  const fence = /^```([a-z0-9+#.-]{0,20})$/i.exec(before);
  const cmd = fence
    ? "code"
    : /^[-*•]$/.test(before)
    ? "ul"
    : num
      ? "ol"
      : /^(\[\]|\[ \]|\[x\])$/i.test(before)
        ? "check"
        : before === "#"
          ? "h1"
          : before === "##"
            ? "h2"
            : before === "###"
              ? "h3"
              : before === ">"
              ? "quote"
              : null;
  if (!cmd) return;
  e.preventDefault();
  r.deleteContents();
  if (!blk.textContent && !blk.querySelector("br")) blk.innerHTML = "<br>";
  r.setStart(blk, 0);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  ACT[cmd]();
  if (fence) {
    const pre = closest("pre");
    if (pre && fence[1]) pre.dataset.lang = cleanLang(fence[1]);
    touch();
    refreshTools();
  }
  if (cmd === "ol") {
    const ol = closest("ol");
    if (ol && ol.children.length === 1) {
      if (num > 1) ol.setAttribute("start", num);
      else ol.removeAttribute("start");
      touch();
    }
  }
}

editor.addEventListener("input", () => {
  fixTemp();
  ensureParaAfterCode();
  touch();
});
editor.addEventListener("blur", (e) => {
  captureRange();
  if (!e.relatedTarget || !listbar.contains(e.relatedTarget))
    listbar.hidden = true;
  if (saveMode() === "instant") flush();
  else if (dirty) {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(writeDraft, 300);
  }
});
editor.addEventListener("paste", (e) => {
  e.preventDefault();
  const sel = getSelection(), inside = sel.rangeCount && editor.contains(sel.anchorNode);
  const plan = pastePlan(e.clipboardData, { selected: inside && !sel.isCollapsed, code: !!closest("pre") || !!closest("code"), md: true });
  if (plan.kind === "link") document.execCommand("createLink", false, plan.url);
  else if (plan.kind === "html") { document.execCommand("insertHTML", false, plan.r.fragment); pasteHint(); }
  else document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
});
editor.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  // the source link in a web-clip chip opens with a normal click; other links need Ctrl/Cmd
  if (a && (e.ctrlKey || e.metaKey || a.closest("p.clip-start"))) {
    e.preventDefault();
    chrome.tabs.create({ url: a.href });
    return;
  }
  const li = e.target.closest("li");
  if (
    li &&
    li.parentElement.classList.contains("check") &&
    e.target === li &&
    e.offsetX < 28
  ) {
    li.classList.toggle("done");
    touch();
  }
});
editor.addEventListener("keydown", (e) => {
  const codePre = closest("pre");
  if (codePre && !e.isComposing) {
    // Ctrl/Cmd+Enter, or Enter on an empty last line, or Arrow Down at the end: leave the code block
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      exitCode(codePre);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.altKey && caretAtPreEnd(codePre) && caretAfterBlankLine(codePre)) {
      e.preventDefault();
      exitCode(codePre);
      return;
    }
    if (e.key === "ArrowDown" && !e.shiftKey && caretAtPreEnd(codePre)) {
      e.preventDefault();
      const next = paraAfter(codePre);
      const r = document.createRange();
      r.selectNodeContents(next);
      r.collapse(true);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      return;
    }
  }
  if (e.key === "Enter" && !e.shiftKey) {
    const prev = closest("li");
    setTimeout(() => {
      const li = closest("li");
      if (li && li !== prev) li.classList.remove("done");
    }, 0);
  }
  if (e.key === "Tab" && closest("pre")) {
    e.preventDefault();
    document.execCommand("insertText", false, "  ");
    return;
  }
  if (e.key === "Tab" && closest("li")) {
    e.preventDefault();
    document.execCommand(e.shiftKey ? "outdent" : "indent");
    touch();
  }
  if (
    e.key === " " &&
    prefs.autoFormat &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.isComposing
  )
    tryAutoFormat(e);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    menu.hidden = true;
    colorPop.hidden = true;
    nbPop.hidden = true;
    ctxMenu.hidden = true;
    if (!linkbar.hidden) closeLink();
    else closeDrawer();
    return;
  }
  const combo = comboFromEvent(e);
  if (!combo) return;
  const id = keymap.get(combo);
  if (!id) return;
  if (!ACTION_MAP[id].global && document.activeElement !== editor) return;
  e.preventDefault();
  ACT[id]?.();
});

async function handleCmd(cmd) {
  await ready;
  if (cmd?.type === "new" && Date.now() - cmd.t < 5000) {
    await chrome.storage.local.remove("cmd");
    newNote();
  }
}
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== "local") return;
  let relist = false;
  for (const [k, { newValue }] of Object.entries(ch)) {
    if (k.startsWith("note:")) {
      const id = k.slice(5);
      if (!newValue) {
        delete notes[id];
        relist = true;
        if (id === activeId) pickNext();
        continue;
      }
      const old = notes[id];
      // ignore late echoes of our own older saves
      if (old && (newValue.modified || 0) < (old.modified || 0)) continue;
      if (old?.file && newValue.file === undefined) { newValue.file = old.file; newValue.fdir = old.fdir; newValue.fmtime = old.fmtime; }
      if (JSON.stringify(old) === JSON.stringify(newValue)) continue;
      const external =
        !old ||
        old.html !== newValue.html ||
        old.title !== newValue.title ||
        !!old.trashed !== !!newValue.trashed;
      notes[id] = newValue;
      relist = true;
      if (id === activeId) {
        // no unsaved typing here, so show what was changed elsewhere (e.g. a web clip)
        if (external && !dirty) loadActive();
        else {
          paintActions();
          updateMeta();
        }
      }
    } else if (k.startsWith("nb:")) {
      const id = k.slice(3);
      if (newValue) NOTEBOOKS[id] = newValue;
      else {
        delete NOTEBOOKS[id];
        if (view === "nb:" + id) view = "all";
      }
      relist = true;
    } else if (k === "prefs" && newValue) {
      prefs = { ...DEFAULT_PREFS, ...newValue };
      keymap = buildKeymap(prefs);
      applyPrefs();
    } else if (
      k === "activeSide" &&
      newValue &&
      newValue !== activeId &&
      notes[newValue]
    )
      openNote(newValue);
    else if (k === "cmd" && newValue) handleCmd(newValue);
  }
  if (relist) renderList();
});
window.addEventListener("pagehide", exitSave);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") exitSave();
});
$("#actbar").addEventListener("mousedown", (e) => e.preventDefault());
$("#undoBtn").onclick = () => ex("undo");
$("#redoBtn").onclick = () => ex("redo");
$("#saveBtn").onclick = saveNow;

/* ---------- Markdown views: Rich · Markdown · Split · Read ----------
   The note is still stored as HTML (editor.innerHTML). The Markdown text is a view of it:
   - switching to Markdown/Split writes MD.fromHtml(html) into the textarea;
   - typing there rebuilds the HTML with MD.toHtml (debounced, and always before a save);
   - Split and Read draw their preview from the Markdown, so what you read is what the .md file will contain.
   Editing in Markdown drops what Markdown cannot express (font family / size spans). Viewing never changes the note. */
const src = $("#source"),
  preview = $("#preview"),
  outlineBtn = $("#outlineBtn"),
  outlinePop = $("#outlinePop"),
  readPop = $("#readPop");
const MODES = ["rich", "source", "split", "read"];
let mode = "rich",
  srcDirty = false,
  srcTimer = 0;
const inSrcMode = () => mode === "source" || mode === "split";
const currentMd = () => (inSrcMode() ? src.value : MD.fromHtml(editor.innerHTML));

function applySource() {
  clearTimeout(srcTimer);
  if (!srcDirty) return;
  srcDirty = false;
  editor.innerHTML = MD.toHtml(src.value);
  updateCounts();
  if (mode === "split") renderPreview(src.value);
  if (!outlinePop.hidden) renderOutline();
}
function renderPreview(md) {
  const top = preview.scrollTop;
  let head = "";
  if (mode === "read") {
    const n = notes[activeId] || {};
    const words = md.trim() ? md.trim().split(/\s+/).length : 0;
    head =
      `<header class="rd-head"><h1>${mdEsc(titleEl.value.trim() || titleOf(n))}</h1>` +
      `<p>Edited ${mdEsc(fmt(n.modified || Date.now()))} · ${Math.max(1, Math.ceil(words / 200))} min read · ${words} words</p></header>`;
  }
  preview.innerHTML = head + MD.toPreviewHtml(md);
  for (const pre of preview.querySelectorAll("pre")) {
    pre.dataset.src = pre.textContent;
    pre.insertAdjacentHTML("beforeend", '<button type="button" class="pv-copy" contenteditable="false"><i class="fa-regular fa-copy"></i><span>Copy</span></button>');
  }
  for (const a of preview.querySelectorAll("a")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
  preview.scrollTop = top;
}
/* ---------- line numbers (Markdown and Split) ----------
   A gutter beside the textarea. Each number's row is as tall as that line is on screen, so wrapped lines keep the
   numbers aligned. Heights come from a hidden copy of the text set in the same font and width. */
const lnGutter = $("#lnGutter"), lnInner = $("#lnInner");
let lnMirror = null, lnSig = "", lnRaf = 0;
function paintLineNumbers() {
  const on = prefs.lineNumbers !== false;
  $("#mdwrap").classList.toggle("ln", on);
  const t = $('[data-m="lines"] .tick');
  if (t) t.style.visibility = on ? "visible" : "hidden";
  lnSig = "";
  scheduleLines();
}
function scheduleLines() {
  if (lnRaf) return;
  lnRaf = requestAnimationFrame(() => { lnRaf = 0; drawLines(); });
}
function drawLines() {
  if (prefs.lineNumbers === false || !inSrcMode() || !src.clientWidth) return;
  const n = src.value.split("\n").length, gw = Math.max(34, String(n).length * 9 + 22);
  $("#mdwrap").style.setProperty("--ln-w", gw + "px"); /* the text is pushed right by the gutter's width, so measure after this */
  Object.assign(lnGutter.style, { width: gw + "px", left: src.offsetLeft + "px", top: src.offsetTop + "px", height: src.clientHeight + "px" });
  const cs = getComputedStyle(src), w = src.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const sig = src.value.length + ":" + w + ":" + cs.fontSize + ":" + cs.fontFamily + ":" + n + ":" + src.clientHeight;
  if (sig === lnSig && lnInner.firstChild && src.value === lnMirror?._v) { syncLines(); return; }
  lnSig = sig;
  if (!lnMirror) {
    lnMirror = document.createElement("div");
    lnMirror.setAttribute("aria-hidden", "true");
    lnMirror.style.cssText = "position:fixed;visibility:hidden;left:-99999px;top:0;margin:0;padding:0;border:0;box-sizing:content-box;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:none";
    document.body.append(lnMirror);
  }
  for (const p of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "tabSize"]) lnMirror.style[p] = cs[p];
  lnMirror.style.width = Math.max(10, w) + "px";
  lnMirror._v = src.value;
  const lines = src.value.split("\n");
  lnMirror.textContent = "";
  const frag = document.createDocumentFragment();
  for (const l of lines) { const d = document.createElement("div"); d.textContent = l || "\u200b"; frag.append(d); }
  lnMirror.append(frag);
  const hs = [...lnMirror.children].map((d) => d.getBoundingClientRect().height);
  lnMirror.textContent = "";
  lnInner.style.paddingTop = cs.paddingTop;
  lnInner.style.paddingBottom = cs.paddingBottom;
  lnInner.style.lineHeight = cs.lineHeight;
  lnInner.innerHTML = hs.map((h, i) => `<div style="height:${h}px">${i + 1}</div>`).join("");
  syncLines();
}
function syncLines() { lnInner.style.transform = `translateY(${-src.scrollTop}px)`; }
src.addEventListener("input", scheduleLines);
src.addEventListener("scroll", syncLines, { passive: true });
new ResizeObserver(scheduleLines).observe(src);

function refreshViews() {
  clearTimeout(srcTimer);
  srcDirty = false;
  findAnchor = null;
  if (mode === "rich") { if (findOpen()) runFind(); return; }
  const md = MD.fromHtml(editor.innerHTML);
  if (inSrcMode()) {
    src.value = md;
    src.setSelectionRange(0, 0);
    src.scrollTop = 0;
  }
  if (mode === "split" || mode === "read") renderPreview(md);
  scheduleLines();
  if (!outlinePop.hidden) renderOutline();
  if (findOpen()) runFind();
}
function setMode(m, opt = {}) {
  if (!MODES.includes(m)) m = "rich";
  if (inSrcMode()) applySource();
  mode = m;
  pane.dataset.mode = m;
  document.querySelectorAll("#viewSeg [data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
  outlineBtn.classList.toggle("on", !outlinePop.hidden);
  readPop.hidden = true;
  refreshViews();
  if (!opt.noSave && prefs.viewMode !== m) { prefs.viewMode = m; savePrefs(prefs); }
  if (opt.focus) (m === "rich" ? editor : src).focus({ preventScroll: true });
  layoutHeads();
}
$("#viewSeg").addEventListener("mousedown", (e) => e.preventDefault());
$("#viewSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-mode]");
  if (b) setMode(b.dataset.mode, { focus: true });
});
const cycleView = () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length], { focus: true });

src.addEventListener("input", () => {
  srcDirty = true;
  touch();
  clearTimeout(srcTimer);
  srcTimer = setTimeout(applySource, mode === "split" ? 120 : 450);
});
src.addEventListener("blur", () => {
  applySource();
  if (saveMode() === "instant") flush();
  else if (dirty) { clearTimeout(draftTimer); draftTimer = setTimeout(writeDraft, 300); }
});
src.addEventListener("scroll", () => {
  if (mode !== "split") return;
  const max = src.scrollHeight - src.clientHeight, pmax = preview.scrollHeight - preview.clientHeight;
  preview.scrollTop = max > 0 ? (src.scrollTop / max) * pmax : 0;
}, { passive: true });

/* ----- editing helpers for the Markdown textarea (execCommand keeps native undo working) ----- */
function edit(from, to, text, selFrom, selTo) {
  src.focus();
  src.setSelectionRange(from, to);
  if (text === "" && from !== to) document.execCommand("delete");
  else if (text !== "") document.execCommand("insertText", false, text);
  if (selFrom != null) src.setSelectionRange(selFrom, selTo ?? selFrom);
}
function wrapSel(open, close, ph) {
  const v = src.value, s = src.selectionStart, e = src.selectionEnd, sel = v.slice(s, e);
  const around = s !== e || true;
  if (around && v.slice(s - open.length, s) === open && v.slice(e, e + close.length) === close && !(open === "*" && (v[s - 2] === "*" || v[e + 1] === "*")))
    return edit(s - open.length, e + close.length, sel, s - open.length, s - open.length + sel.length);
  if (sel.length >= open.length + close.length && sel.startsWith(open) && sel.endsWith(close) && !(open === "*" && sel.startsWith("**")))
    return edit(s, e, sel.slice(open.length, sel.length - close.length), s, e - open.length - close.length);
  if (s === e) return edit(s, e, open + ph + close, s + open.length, s + open.length + ph.length);
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(sel);
  if (!m[2]) return;
  const text = m[1] + open + m[2] + close + m[3];
  edit(s, e, text, s + m[1].length + open.length, s + m[1].length + open.length + m[2].length);
}
function lineRange() {
  const v = src.value, s = src.selectionStart;
  let e = src.selectionEnd;
  if (e > s && v[e - 1] === "\n") e--;
  const ls = v.lastIndexOf("\n", s - 1) + 1;
  let le = v.indexOf("\n", e);
  if (le < 0) le = v.length;
  return [ls, le];
}
const STRIP = /^(\s*)(?:[-+*]|\d+[.)]|>+)\s+(?:\[[ xX]\]\s+)?/;
function linePrefix(kind) {
  const [ls, le] = lineRange();
  const lines = src.value.slice(ls, le).split("\n");
  const body = lines.filter((l) => l.trim());
  const has = {
    ul: (l) => /^\s*[-+*]\s+(?!\[[ xX]\])/.test(l),
    ol: (l) => /^\s*\d+[.)]\s+/.test(l),
    task: (l) => /^\s*[-+*]\s+\[[ xX]\]\s+/.test(l),
    quote: (l) => /^\s*>\s?/.test(l),
  }[kind];
  const off = body.length && body.every(has);
  let n = 0;
  const out = lines.map((l) => {
    if (!l.trim()) return l;
    const m = STRIP.exec(l);
    const indent = (m ? m[1] : /^\s*/.exec(l)[0]);
    const text = l.slice(m ? m[0].length : indent.length);
    if (off) return indent + text;
    n++;
    return indent + (kind === "ul" ? "- " : kind === "ol" ? `${n}. ` : kind === "task" ? "- [ ] " : "> ") + text;
  }).join("\n");
  edit(ls, le, out, ls, ls + out.length);
}
function heading(level) {
  const [ls, le] = lineRange();
  const lines = src.value.slice(ls, le).split("\n");
  const body = lines.filter((l) => l.trim());
  const off = body.length && body.every((l) => new RegExp(`^#{${level}}\\s`).test(l));
  const out = lines.map((l) => (l.trim() ? (off ? "" : "#".repeat(level) + " ") + l.replace(/^#{1,6}\s+/, "") : l)).join("\n");
  edit(ls, le, out, ls, ls + out.length);
}
function atLineStart(s) { return s === 0 || src.value[s - 1] === "\n"; }
function insertBlock(text, selFrom, selTo) {
  const v = src.value, s = src.selectionStart, e = src.selectionEnd;
  const pre = s === 0 ? "" : v[s - 1] === "\n" ? (v[s - 2] === "\n" || s === 1 ? "" : "\n") : "\n\n";
  const post = e >= v.length ? "\n" : v[e] === "\n" ? (v[e + 1] === "\n" ? "" : "\n") : "\n\n";
  edit(s, e, pre + text + post, s + pre.length + selFrom, s + pre.length + selTo);
}
function insertLinkLike(image) {
  const v = src.value, s = src.selectionStart, e = src.selectionEnd, sel = v.slice(s, e);
  const bang = image ? "!" : "";
  if (/^https?:\/\/\S+$/.test(sel)) {
    const label = image ? "alt" : "link";
    return edit(s, e, `${bang}[${label}](${sel})`, s + bang.length + 1, s + bang.length + 1 + label.length);
  }
  const label = sel || (image ? "alt text" : "link text");
  const text = `${bang}[${label}](https://)`;
  const u = s + bang.length + label.length + 3;
  edit(s, e, text, u, u + 8);
}
function indentLines(outdent) {
  const v = src.value, s = src.selectionStart, e = src.selectionEnd;
  const [ls, le] = lineRange();
  const lines = v.slice(ls, le).split("\n");
  const inList = (l) => /^\s*(?:[-+*]|\d+[.)]|>)\s/.test(l);
  if (!outdent && s === e && !inList(lines[0])) return edit(s, e, "  ", s + 2);
  const out = lines.map((l) => (outdent ? l.replace(/^(?:\t| {1,2})/, "") : l.trim() ? "  " + l : l)).join("\n");
  const d = out.length - (le - ls);
  edit(ls, le, out, s === e ? Math.max(ls, s + (d && lines.length === 1 ? d : 0)) : ls, s === e ? undefined : ls + out.length);
}
function continueList() {
  const v = src.value, s = src.selectionStart;
  if (s !== src.selectionEnd) return false;
  const ls = v.lastIndexOf("\n", s - 1) + 1;
  let le = v.indexOf("\n", s);
  if (le < 0) le = v.length;
  if (s !== le) return false;
  const line = v.slice(ls, le);
  const fence = v.slice(0, ls).match(/^ {0,3}(```|~~~)/gm);
  if (fence && fence.length % 2) return false; // inside a code block
  let m = /^(\s*)(?:([-+*])|(\d+)([.)]))(\s+)(\[[ xX]\]\s+)?(.*)$/.exec(line);
  if (m) {
    if (!m[7].trim()) { edit(ls, le, "", ls); return true; }
    const marker = m[2] || `${+m[3] + 1}${m[4]}`;
    edit(s, s, "\n" + m[1] + marker + m[5] + (m[6] ? "[ ] " : ""));
    return true;
  }
  m = /^(\s*(?:>\s?)+)(.*)$/.exec(line);
  if (m) {
    if (!m[2].trim()) { edit(ls, le, "", ls); return true; }
    edit(s, s, "\n" + m[1]);
    return true;
  }
  return false;
}
const MD_ACT = {
  bold: () => wrapSel("**", "**", "bold"),
  italic: () => wrapSel("*", "*", "italic"),
  strike: () => wrapSel("~~", "~~", "text"),
  mark: () => wrapSel("==", "==", "text"),
  code: () => wrapSel("`", "`", "code"),
  h1: () => heading(1),
  h2: () => heading(2),
  h3: () => heading(3),
  ul: () => linePrefix("ul"),
  ol: () => linePrefix("ol"),
  task: () => linePrefix("task"),
  quote: () => linePrefix("quote"),
  link: () => insertLinkLike(false),
  image: () => insertLinkLike(true),
  hr: () => insertBlock("---", 3, 3),
  fence: () => {
    const v = src.value, s = src.selectionStart, e = src.selectionEnd, sel = v.slice(s, e);
    insertBlock("```\n" + sel + "\n```", 4, 4 + sel.length);
  },
  table: () => insertBlock("| Column | Column |\n| --- | --- |\n|  |  |", 2, 8),
};
$("#tools").addEventListener("click", (e) => {
  const b = e.target.closest("[data-md]");
  if (b && MD_ACT[b.dataset.md] && inSrcMode()) MD_ACT[b.dataset.md]();
});
src.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && !e.altKey && !e.shiftKey && k === "z" && lastMove?.kind === "textsnap" && undoMove()) { e.preventDefault(); return; }
  if (mod && !e.altKey) {
    const hit = !e.shiftKey ? { b: "bold", i: "italic", k: "link" }[k] : k === "x" ? "strike" : null;
    if (hit) { e.preventDefault(); MD_ACT[hit](); return; }
  }
  if (e.key === "Tab" && !mod && !e.altKey) { e.preventDefault(); indentLines(e.shiftKey); return; }
  if (e.key === "Enter" && !e.shiftKey && !mod && !e.altKey && continueList()) e.preventDefault();
});

/* ----- preview clicks: copy buttons, links, footnotes, task boxes (Read mode) ----- */
preview.addEventListener("click", (e) => {
  const copy = e.target.closest(".pv-copy");
  if (copy) {
    const pre = copy.closest("pre");
    navigator.clipboard.writeText(pre.dataset.src || "").then(() => {
      copy.classList.add("ok");
      copy.querySelector("span").textContent = "Copied";
      setTimeout(() => { copy.classList.remove("ok"); copy.querySelector("span").textContent = "Copy"; }, 1500);
    }).catch(() => toast("Could not copy"));
    return;
  }
  const a = e.target.closest("a");
  if (a) {
    e.preventDefault();
    if (/^https?:/i.test(a.href)) chrome.tabs.create({ url: a.href });
    return;
  }
  const fn = e.target.closest("sup.fnref");
  if (fn) {
    preview.querySelector(`p.fndef[data-fn="${CSS.escape(fn.dataset.fn)}"]`)?.scrollIntoView({ block: "center" });
    return;
  }
  const li = e.target.closest("li");
  if (mode === "read" && li && li.parentElement.matches("ul.check") && e.target === li && e.offsetX < 28 && !notes[activeId]?.trashed) {
    const idx = [...preview.querySelectorAll("ul.check > li")].indexOf(li);
    const real = [...editor.querySelectorAll("ul.check > li")][idx];
    if (!real) return;
    real.classList.toggle("done");
    li.classList.toggle("done", real.classList.contains("done"));
    touch();
  }
});

/* ----- outline (all four views) ----- */
function headings() {
  if (inSrcMode()) return MD.outline(src.value);
  const root = mode === "read" ? preview : editor;
  return [...root.querySelectorAll("h1,h2,h3,h4,h5,h6")]
    .filter((el) => !el.closest(".rd-head") && el.textContent.trim())
    .map((el) => ({ level: +el.tagName[1], text: el.textContent.trim(), el }));
}
function currentHeading(hs) {
  if (!hs.length) return -1;
  let cur = 0;
  if (inSrcMode()) {
    const line = src.value.slice(0, src.selectionStart).split("\n").length - 1;
    cur = -1;
    hs.forEach((h, i) => { if (h.line <= line) cur = i; });
  } else {
    const top = (mode === "read" ? preview : editor).getBoundingClientRect().top;
    hs.forEach((h, i) => { if (h.el.getBoundingClientRect().top - top <= 40) cur = i; });
  }
  return cur;
}
/* A heading can be dragged when the note is editable and the heading sits at the top level of the note
   (a heading inside a quote cannot be pulled out without tearing the quote apart). */
let olLevels = [];   // heading levels of the open outline; 0 = cannot be moved
const canReorder = () => !!activeId && !notes[activeId]?.trashed;
const movableHead = (h) => (inSrcMode() ? !h.quoted : h.el.parentNode === (mode === "read" ? preview : editor));
function renderOutline(flash = -1) {
  const hs = headings(), cur = currentHeading(hs), can = canReorder();
  olLevels = hs.map((h) => (movableHead(h) ? h.level : 0));
  const movable = (i) => can && olLevels[i] > 0;
  outlinePop.innerHTML =
    `<div class="ol-title"><span>Outline</span><span>${hs.length}</span></div>` +
    (can && olLevels.filter(Boolean).length > 1 ? '<div class="ol-hint">Drag to move a section · Alt+↑ / ↓ with keys</div>' : "") +
    (hs.length
      ? hs.map((h, i) => `<button type="button" data-i="${i}" data-lv="${h.level}"${movable(i) ? ' draggable="true"' : ""} class="${i === cur ? "on" : ""}${i === flash ? " flash" : ""}" title="${mdEsc(h.text)}">${mdEsc(h.text)}${movable(i) ? '<span class="ol-grip" aria-hidden="true"></span>' : ""}</button>`).join("")
      : '<div class="ol-empty">No headings yet. Start a line with # to add one.</div>');
}
function caretTop(idx) {
  const m = document.createElement("div"), cs = getComputedStyle(src);
  for (const p of ["fontFamily", "fontSize", "lineHeight", "letterSpacing", "tabSize", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight"]) m.style[p] = cs[p];
  m.style.cssText += ";position:absolute;visibility:hidden;left:-9999px;top:0;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:anywhere;width:" + src.clientWidth + "px";
  m.textContent = src.value.slice(0, idx);
  const mark = document.createElement("span");
  mark.textContent = "​";
  m.append(mark);
  document.body.append(m);
  const t = mark.offsetTop;
  m.remove();
  return t;
}
function jumpTo(i) {
  const hs = headings(), h = hs[i];
  if (!h) return;
  if (inSrcMode()) {
    const idx = src.value.split("\n").slice(0, h.line).reduce((a, l) => a + l.length + 1, 0);
    src.focus();
    src.setSelectionRange(idx, idx);
    src.scrollTop = Math.max(0, caretTop(idx) - 14);
    if (mode === "split") preview.querySelectorAll("h1,h2,h3,h4,h5,h6")[i]?.scrollIntoView({ block: "start" });
    return;
  }
  h.el.scrollIntoView({ block: "start" });
  if (mode === "rich" && editor.isContentEditable) {
    const r = document.createRange();
    r.selectNodeContents(h.el);
    r.collapse(true);
    editor.focus();
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
}
function placePop(pop, anchor) {
  const rect = anchor.getBoundingClientRect();
  pop.hidden = false;
  const w = pop.offsetWidth;
  pop.style.top = rect.bottom + 6 + "px";
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.right - w)) + "px";
}
function toggleOutline(force) {
  const open = force ?? outlinePop.hidden;
  menu.hidden = colorPop.hidden = readPop.hidden = true;
  if (!open) { outlinePop.hidden = true; outlineBtn.classList.remove("on"); return; }
  renderOutline();
  placePop(outlinePop, outlineBtn);
  outlineBtn.classList.add("on");
}
outlineBtn.onclick = (e) => { e.stopPropagation(); toggleOutline(); };
outlinePop.addEventListener("click", (e) => {
  e.stopPropagation();
  const b = e.target.closest("[data-i]");
  if (!b) return;
  toggleOutline(false);
  jumpTo(+b.dataset.i);
});

/* ----- outline: move a section (drag and drop, or Alt+Up / Alt+Down) -----
   A section is a heading and everything under it, sub-headings included. The plan lives in markdown.js (MD.canMove,
   MD.moveSection, MD.moveSectionDom) so it is tested without the browser.
   - Markdown / Split: the textarea is edited with execCommand, so the move is one native undo step.
   - Rich / Read: the editor's blocks are moved, which the browser cannot undo, so the move keeps a snapshot that
     Back, Ctrl+Z and the toast's Undo restore for as long as nothing else has been typed. */
let lastMove = null;   // the newest bulk edit (section move, replace all): { id, kind: "text" | "textsnap" | "dom", before, after }
let dragFrom = -1;
const editorHeadings = () => [...editor.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter((el) => el.textContent.trim()).map((el) => ({ level: +el.tagName[1], text: el.textContent.trim(), el }));

// Replace the Markdown box's text with `now`, editing only the part that differs. Returns { kind, before } or false.
// Small edits go through execCommand, which makes them one native undo step (with Redo). execCommand gets very slow on
// big edits (about 0.5 s for 40 KB, 2.6 s for 100 KB, 24 s for 300 KB), so a huge edit is written directly and the
// caller keeps a snapshot for Undo instead ("textsnap").
const NATIVE_EDIT_MAX = 24000;
function spliceSource(now) {
  const old = src.value;
  if (old === now) return false;
  let p = 0, q = 0;
  while (p < old.length && p < now.length && old[p] === now[p]) p++;
  while (q < old.length - p && q < now.length - p && old[old.length - 1 - q] === now[now.length - 1 - q]) q++;
  if (p > 0 && /[\ud800-\udbff]/.test(old[p - 1])) p--;                       // never cut an emoji in half
  if (q > 0 && /[\udc00-\udfff]/.test(old[old.length - q])) q--;
  const mid = now.slice(p, now.length - q);
  if (Math.max(old.length - q - p, mid.length) <= NATIVE_EDIT_MAX) {
    edit(p, old.length - q, mid);
    return src.value === now ? { kind: "text", before: old } : false;       // false if the browser refused the edit
  }
  src.setRangeText(mid, p, old.length - q, "end");
  src.dispatchEvent(new Event("input", { bubbles: true }));                 // so the note is marked changed, saved and re-rendered
  return src.value === now ? { kind: "textsnap", before: old } : false;
}
function moveSection(from, to) {
  if (!canReorder()) return false;
  const hs = headings(), h = hs[from];
  if (!h || !MD.canMove(olLevels, from, to)) return false;
  let at;
  if (inSrcMode()) {
    const res = MD.moveSection(src.value, from, to);
    if (!res) return false;
    const now = res.text, done = spliceSource(now);
    if (!done) return false;
    lastMove = { id: activeId, kind: done.kind, before: done.before, after: src.value };
    at = res.index;
    const line = MD.outline(now)[at]?.line ?? 0;
    const idx = now.split("\n").slice(0, line).reduce((a, l) => a + l.length + 1, 0);
    src.setSelectionRange(idx, idx);
    src.scrollTop = Math.max(0, caretTop(idx) - 14);
  } else {
    const els = (mode === "read" ? editorHeadings() : hs).map((x) => x.el);
    if (els.length !== hs.length) { toast("Sections in this note can't be moved from this view. Try the Rich view."); return false; }
    const before = editor.innerHTML;
    const res = MD.moveSectionDom(editor, els, from, to);
    if (!res) return false;
    lastMove = { id: activeId, kind: "dom", before, after: editor.innerHTML };
    refreshViews();
    touch();
    at = editorHeadings().findIndex((x) => x.el === res.element);
    headings()[at]?.el.scrollIntoView({ block: "nearest" });
  }
  renderOutline(at);
  outlinePop.querySelector(".flash")?.scrollIntoView({ block: "nearest" });
  const name = h.text.length > 36 ? h.text.slice(0, 35) + "…" : h.text;
  toast(`Moved “${name}”`, { label: "Undo", fn: undoMove });
  return true;
}
function undoMove() {
  const m = lastMove;
  if (!m || m.id !== activeId) return false;
  if (m.kind === "text") {
    if (!inSrcMode() || src.value !== m.after) return false;   // something else was typed since: leave it to normal undo
    src.focus();
    document.execCommand("undo");
  } else if (m.kind === "textsnap") {
    if (!inSrcMode() || src.value !== m.after) return false;
    src.value = m.before;
    src.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    if (editor.innerHTML !== m.after) return false;
    editor.innerHTML = m.before;
    refreshViews();
    touch();
  }
  lastMove = null;
  if (!outlinePop.hidden) renderOutline();
  return true;
}

const olItem = (t) => t.closest?.("[data-i]");
function dropSlot(e) {   // the heading the dragged section would go in front of (levels.length = the end), or -1
  const b = olItem(e.target);
  if (!b) return -1;
  const r = b.getBoundingClientRect(), i = +b.dataset.i;
  const k = e.clientY > r.top + r.height / 2 ? i + 1 : i;
  return MD.canMove(olLevels, dragFrom, k) ? k : -1;
}
function paintDrop(k) {
  for (const el of outlinePop.querySelectorAll(".drop-top,.drop-end")) el.classList.remove("drop-top", "drop-end");
  if (k < 0) return;
  const items = outlinePop.querySelectorAll("[data-i]");
  (items[k] || items[items.length - 1]).classList.add(k < items.length ? "drop-top" : "drop-end");
}
function endDrag() {
  dragFrom = -1;
  paintDrop(-1);
  outlinePop.classList.remove("is-dragging");
  for (const el of outlinePop.querySelectorAll(".dragging,.in-section")) el.classList.remove("dragging", "in-section");
}
outlinePop.addEventListener("dragstart", (e) => {
  const b = olItem(e.target);
  if (!b || !b.draggable || !canReorder()) { e.preventDefault(); return; }
  dragFrom = +b.dataset.i;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("application/x-flynn-section", String(dragFrom));   // not text/plain, so the note itself ignores the drop
  const end = MD.sectionEnd(olLevels, dragFrom);
  for (const el of outlinePop.querySelectorAll("[data-i]")) {
    const i = +el.dataset.i;
    el.classList.toggle("dragging", i === dragFrom);
    el.classList.toggle("in-section", i > dragFrom && i < end);   // the sub-headings that travel along
  }
  outlinePop.classList.add("is-dragging");
});
outlinePop.addEventListener("dragover", (e) => {
  if (dragFrom < 0) return;
  const k = dropSlot(e);
  paintDrop(k);
  if (k >= 0) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }
});
outlinePop.addEventListener("dragleave", (e) => { if (!outlinePop.contains(e.relatedTarget)) paintDrop(-1); });
outlinePop.addEventListener("drop", (e) => {
  if (dragFrom < 0) return;
  e.preventDefault();
  const from = dragFrom, k = dropSlot(e);
  endDrag();
  if (k >= 0) moveSection(from, k);
});
outlinePop.addEventListener("dragend", endDrag);
outlinePop.addEventListener("keydown", (e) => {
  const b = olItem(e.target);
  if (!b || e.isComposing) return;
  const i = +b.dataset.i, items = [...outlinePop.querySelectorAll("[data-i]")];
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "z") {
    if (undoMove()) { e.preventDefault(); e.stopPropagation(); }
    return;
  }
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  const dir = e.key === "ArrowUp" ? -1 : 1;
  if (!e.altKey) { items[i + dir]?.focus(); return; }
  if (e.ctrlKey || e.metaKey || !canReorder() || !olLevels[i]) return;
  const to = MD.siblingTarget(olLevels, i, dir);
  if (to < 0) { toast("No section here to swap with"); return; }
  if (moveSection(i, to)) outlinePop.querySelector(".flash")?.focus();
});

/* ----- reader settings ----- */
const READER_DEFAULT = { size: 17, lh: 1.8, width: 720, font: "" };
const rd = () => ({ ...READER_DEFAULT, ...(prefs.reader || {}) });
$("#rdFont").innerHTML = '<option value="">Same as editor</option>' + Object.entries(FONTS).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join("");
function applyReader() {
  const r = rd();
  pane.style.setProperty("--rd-size", r.size + "px");
  pane.style.setProperty("--rd-lh", r.lh);
  pane.style.setProperty("--rd-width", r.width + "px");
  if (FONTS[r.font]) pane.style.setProperty("--rd-font", FONTS[r.font].stack);
  else pane.style.removeProperty("--rd-font");
  $("#rdSize").textContent = r.size;
  readPop.querySelectorAll("[data-lh]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.lh === r.lh)));
  readPop.querySelectorAll("[data-width]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.width === r.width)));
  $("#rdFont").value = FONTS[r.font] ? r.font : "";
}
function setReader(patch) {
  prefs.reader = { ...rd(), ...patch };
  savePrefs(prefs);
  applyReader();
}
$("#readBtn").onclick = (e) => {
  e.stopPropagation();
  outlinePop.hidden = true;
  outlineBtn.classList.remove("on");
  if (readPop.hidden) placePop(readPop, e.currentTarget);
  else readPop.hidden = true;
};
readPop.addEventListener("click", (e) => {
  e.stopPropagation();
  const b = e.target.closest("button");
  if (!b) return;
  const r = rd();
  if (b.dataset.rd === "size-") setReader({ size: Math.max(13, r.size - 1) });
  else if (b.dataset.rd === "size+") setReader({ size: Math.min(30, r.size + 1) });
  else if (b.dataset.lh) setReader({ lh: +b.dataset.lh });
  else if (b.dataset.width) setReader({ width: +b.dataset.width });
});
$("#rdFont").onchange = (e) => setReader({ font: e.target.value });
document.addEventListener("click", (e) => {
  if (!outlinePop.hidden && !outlinePop.contains(e.target)) toggleOutline(false);
  if (!readPop.hidden && !readPop.contains(e.target) && !e.target.closest(".sg-select-list")) readPop.hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { toggleOutline(false); readPop.hidden = true; }
});

/* ---------- find and replace ----------
   The search itself lives in find.js (FIND), so it is tested without the browser.
   - Rich: the editor's text is searched and matches are painted with the CSS highlight layer, so the note's HTML is
     never touched by searching. Markdown / Split: the textarea is searched; matches are painted on a mirror layer
     behind the text. Read: the reader is searched (find only; replace is off because the reader is a view).
   - Replace this match: a normal edit, so the browser's own undo works. Replace all: one edit in the Markdown box
     (one native undo step); in Rich it is a snapshot that the toast's Undo, Back and Ctrl+Z restore (same as a section move). */
const findBar = $("#findbar"), fbFind = $("#fbFind"), fbRepl = $("#fbRepl"), fbCount = $("#fbCount"), fbRep = findBar.querySelector(".fb-rep");
const FIND_LIMIT = 5000;
const HL = typeof Highlight !== "undefined" && typeof CSS !== "undefined" && !!CSS.highlights;
let fnd = { list: [], cur: -1, truncated: false, kind: "text", err: "" };
let findAnchor = null, findDirty = false, findTimer = 0;
const findMirror = Object.assign(document.createElement("div"), { id: "findMirror" });
findMirror.setAttribute("aria-hidden", "true");
findMirror.hidden = true;
$("#mdwrap").prepend(findMirror);

const findOpen = () => !findBar.hidden;
const fopts = () => ({ case: !!prefs.find?.case, word: !!prefs.find?.word, regex: !!prefs.find?.regex });
const canReplace = () => !!activeId && !notes[activeId]?.trashed && mode !== "read";
const findKind = () => (inSrcMode() ? "text" : mode === "read" ? "preview" : "rich");
const skipReader = (el) => el.matches(".rd-head,.pv-copy");
function setFind(patch) { prefs.find = { ...(prefs.find || {}), ...patch }; savePrefs(prefs); }

function selectionPos(segs) {   // where the caret starts, in the text being searched
  if (fnd.kind === "text") return src.selectionStart;
  const sel = getSelection(), root = fnd.kind === "rich" ? editor : preview;
  if (!sel.rangeCount || !root.contains(sel.anchorNode)) return 0;
  const r = sel.getRangeAt(0), p = FIND.offsetAt(segs, r.startContainer, r.startOffset);
  return p < 0 ? 0 : p;
}
function runFind(opt = {}) {
  clearTimeout(findTimer);
  findDirty = false;
  if (!findOpen()) return;
  fnd = { list: [], cur: -1, truncated: false, kind: findKind(), err: "" };
  const c = FIND.compile(fbFind.value, fopts());
  if (c.error) fnd.err = c.error;
  else if (c.re) {
    let res, segs = null;
    if (fnd.kind === "text") res = FIND.textMatches(src.value, c.re, FIND_LIMIT);
    else {
      res = FIND.domMatches(fnd.kind === "rich" ? editor : preview, c.re, { limit: FIND_LIMIT, skip: fnd.kind === "preview" ? skipReader : null });
      segs = res.segs;
    }
    fnd.list = res.list;
    fnd.truncated = res.truncated;
    if (fnd.list.length) {
      const from = opt.from ?? findAnchor ?? selectionPos(segs), i = fnd.list.findIndex((x) => x.start >= from);
      fnd.cur = i < 0 ? 0 : i;
      findAnchor = fnd.list[fnd.cur].start;
    }
  }
  paintFind(opt.reveal);
}
function scheduleFind() {
  findDirty = true;
  clearTimeout(findTimer);
  findTimer = setTimeout(() => runFind(), 80);
}
function clearHighlights() {
  if (HL) { CSS.highlights.delete("flynn-find"); CSS.highlights.delete("flynn-find-cur"); }
  findMirror.hidden = true;
  findMirror.innerHTML = "";
}
function paintReplaceState() {
  const can = canReplace(), rep = !!prefs.find?.rep && mode !== "read", tg = $("#fbToggle");
  fbRep.hidden = !rep;
  tg.setAttribute("aria-expanded", String(rep));
  tg.disabled = mode === "read";
  tg.title = mode === "read" ? "Switch to Rich or Markdown to replace" : rep ? "Hide replace" : "Show replace";
  fbRepl.disabled = !can;
  $("#fbOne").disabled = $("#fbAll").disabled = !can || !fnd.list.length;
  for (const [id, k] of [["fbCase", "case"], ["fbWord", "word"], ["fbRegex", "regex"]]) $("#" + id).setAttribute("aria-pressed", String(!!prefs.find?.[k]));
}
function paintFind(reveal) {
  const n = fnd.list.length, has = !!fbFind.value;
  fbFind.parentElement.classList.toggle("bad", !!fnd.err);
  fbCount.textContent = fnd.err ? "Invalid" : !has ? "" : n ? `${fnd.cur + 1} of ${n}${fnd.truncated ? "+" : ""}` : "No results";
  fbCount.title = fnd.err;
  fbCount.classList.toggle("err", !!fnd.err);
  fbCount.classList.toggle("none", !fnd.err && has && !n);
  $("#fbPrev").disabled = $("#fbNext").disabled = n === 0;
  paintReplaceState();
  clearHighlights();
  const cur = fnd.list[fnd.cur];
  if (!cur) return;
  if (fnd.kind === "text") {
    drawMirror();
    if (reveal) revealText(cur);
  } else {
    if (HL) {
      CSS.highlights.set("flynn-find", new Highlight(...fnd.list.map((x) => FIND.staticRange(x))));   // static: live Ranges make every edit slow
      CSS.highlights.set("flynn-find-cur", new Highlight(FIND.staticRange(cur)));
    }
    if (reveal) revealDom(cur);
  }
}
function drawMirror() {   // the textarea cannot paint matches, so the same text is drawn behind it with the matches marked
  const cs = getComputedStyle(src);
  for (const p of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "tabSize", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight"]) findMirror.style[p] = cs[p];
  Object.assign(findMirror.style, { left: src.offsetLeft + src.clientLeft + "px", top: src.offsetTop + src.clientTop + "px", width: src.clientWidth + "px", height: src.clientHeight + "px" });
  const t = src.value;
  let html = "", last = 0;
  fnd.list.forEach((x, i) => {
    html += mdEsc(t.slice(last, x.start)) + `<mark${i === fnd.cur ? ' class="cur"' : ""}>` + mdEsc(t.slice(x.start, x.end)) + "</mark>";
    last = x.end;
  });
  findMirror.innerHTML = html + mdEsc(t.slice(last)) + "\u200b";
  findMirror.hidden = false;
  findMirror.scrollTop = src.scrollTop;
}
function revealText(x) {
  src.setSelectionRange(x.start, x.end);
  const top = caretTop(x.start), h = src.clientHeight;
  if (top < src.scrollTop + 8 || top > src.scrollTop + h - 60) src.scrollTop = Math.max(0, top - h / 3);
  findMirror.scrollTop = src.scrollTop;
}
function revealDom(x) {
  const box = fnd.kind === "rich" ? editor : preview, b = FIND.range(x).getBoundingClientRect(), r = box.getBoundingClientRect();
  if (!b.height) return;
  if (b.top < r.top + 12 || b.bottom > r.bottom - 12) box.scrollTop += b.top - r.top - r.height / 3;
}
src.addEventListener("scroll", () => { if (!findMirror.hidden) findMirror.scrollTop = src.scrollTop; }, { passive: true });
new ResizeObserver(() => { if (!findMirror.hidden) drawMirror(); }).observe(src);

function findStep(dir) {
  if (findDirty) runFind();
  const n = fnd.list.length;
  if (!n) return;
  fnd.cur = (fnd.cur + dir + n) % n;
  findAnchor = fnd.list[fnd.cur].start;
  paintFind(true);
}
function seedFind() {   // start from what is selected in the note, like most editors
  let t = "";
  if (inSrcMode()) t = src.value.slice(src.selectionStart, src.selectionEnd);
  else {
    const s = getSelection(), root = mode === "read" ? preview : editor;
    if (s.rangeCount && root.contains(s.anchorNode)) t = s.toString();
  }
  if (t && !/[\r\n]/.test(t) && t.length <= 200) fbFind.value = fopts().regex ? FIND.esc(t) : t;
}
function openFind(withReplace) {
  if (!activeId) return;
  toggleOutline(false);
  readPop.hidden = true;
  seedFind();
  findAnchor = null;
  if (withReplace && mode !== "read") setFind({ rep: true });
  findBar.hidden = false;
  $("#findBtn").classList.add("on");
  fbFind.focus();
  fbFind.select();
  runFind({ reveal: true });
}
function closeFind() {
  if (!findOpen()) return;
  const x = fnd.list[fnd.cur], kind = fnd.kind;
  findBar.hidden = true;
  $("#findBtn").classList.remove("on");
  clearHighlights();
  if (kind === "text") {
    src.focus({ preventScroll: true });
    if (x) src.setSelectionRange(x.start, x.end);   // the match stays selected, so you can edit it right away
  } else if (kind === "rich") {
    editor.focus({ preventScroll: true });
    if (x) { const s = getSelection(); s.removeAllRanges(); s.addRange(FIND.range(x)); }
  }
}

function replaceOne() {
  if (!canReplace()) return;
  if (findDirty) runFind();
  const x = fnd.list[fnd.cur];
  if (!x) return;
  const r = FIND.expand(fbRepl.value, x.m, fopts().regex);
  if (fnd.kind === "text") edit(x.start, x.end, r);
  else {
    editor.focus({ preventScroll: true });
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(FIND.range(x));
    if (r === "") document.execCommand("delete");
    else document.execCommand("insertText", false, r);
  }
  findAnchor = x.start + r.length;
  runFind({ from: findAnchor, reveal: true });
  fbRepl.focus();
}
function replaceEvery() {
  if (!canReplace()) return;
  const c = FIND.compile(fbFind.value, fopts());
  if (!c.re) return;
  const repl = fbRepl.value, regex = fopts().regex;
  let n = 0;
  if (findKind() === "text") {
    const all = FIND.textMatches(src.value, c.re, Infinity).list;   // every match, not just the 5000 that are painted
    if (!(n = all.length)) return;
    const done = spliceSource(FIND.replaceAll(src.value, all, repl, regex));
    if (!done) return;
    lastMove = { id: activeId, kind: done.kind, before: done.before, after: src.value };
  } else {
    const all = FIND.domMatches(editor, c.re, { limit: Infinity }).list, before = editor.innerHTML;
    if (!(n = all.length)) return;
    FIND.applyDom(all, repl, regex, editor);
    lastMove = { id: activeId, kind: "dom", before, after: editor.innerHTML };
    touch();
  }
  findAnchor = 0;
  runFind({ from: 0 });
  fbRepl.focus();
  toast(`Replaced ${n} ${n === 1 ? "match" : "matches"}`, { label: "Undo", fn: undoMove });
}

fbFind.addEventListener("input", () => runFind({ reveal: true }));
findBar.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFind(); return; }
  if (e.altKey && !e.ctrlKey && !e.metaKey) {
    const k = { KeyC: "case", KeyW: "word", KeyR: "regex" }[e.code];
    if (k) { e.preventDefault(); setFind({ [k]: !prefs.find?.[k] }); runFind({ reveal: true }); return; }
  }
  if (e.key === "F3") { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); return; }
  if (e.key !== "Enter" || (e.target !== fbFind && e.target !== fbRepl)) return;
  e.preventDefault();
  if ((e.ctrlKey || e.metaKey) && e.altKey) replaceEvery();
  else if (e.target === fbFind) findStep(e.shiftKey ? -1 : 1);
  else replaceOne();
});
$("#findBtn").onclick = () => (findOpen() ? closeFind() : openFind());
$("#fbClose").onclick = closeFind;
$("#fbPrev").onclick = () => findStep(-1);
$("#fbNext").onclick = () => findStep(1);
$("#fbOne").onclick = replaceOne;
$("#fbAll").onclick = replaceEvery;
$("#fbToggle").onclick = () => { setFind({ rep: !prefs.find?.rep }); paintReplaceState(); if (prefs.find?.rep) fbRepl.focus(); };
for (const [id, k] of [["fbCase", "case"], ["fbWord", "word"], ["fbRegex", "regex"]])
  $("#" + id).onclick = () => { setFind({ [k]: !prefs.find?.[k] }); runFind({ reveal: true }); fbFind.focus(); };

/* ---------- smart paste ----------
   The cleaning lives in paste.js (PASTE), so it is tested without the browser. What happens on paste:
   - A web address pasted over selected text makes that text a link (a Markdown link in the Markdown box).
   - Clipboard HTML that carries real formatting (web page, Google Docs, Word, a spreadsheet, another Flynn note) is
     cleaned and inserted as formatting in Rich, or as Markdown in the Markdown box. Text copied from a code editor or
     a terminal has no such formatting and pastes as the plain text, with its exact spacing.
   - Inside a code block, and with Ctrl+Shift+V, the text is always pasted plain. Settings > Smart paste turns it all off.
   Rich uses insertHTML, and the Markdown box the same edit helper as the other bulk edits, so the browser's undo works. */
/* Copy and cut from Rich, Read and Split put Markdown on the clipboard as plain text (and the HTML beside it), so a chat box,
   Slack, GitHub or a terminal editor shows headings, bold, lists, links and code instead of flat words. Another Flynn note
   still gets the HTML. Plain words (nothing but text) and anything inside a code block copy the browser's own way.
   Settings > Copy as Markdown turns it off. */
function selectionAsMarkdown(root) {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed || !root.contains(sel.anchorNode) || !root.contains(sel.focusNode)) return null;
  const range = sel.getRangeAt(0);
  let top = range.commonAncestorContainer;
  if (top.nodeType === 3) top = top.parentNode;
  if (top.closest && top.closest("pre")) return null;
  const box = document.createElement("div"), frag = range.cloneContents();
  // a selection inside one list or table: keep the list or table around the pieces so they stay a list or table
  const wrap = { UL: "ul", OL: "ol", BLOCKQUOTE: "blockquote", TR: "table", TBODY: "table", THEAD: "table" }[top.tagName];
  if (wrap) {
    const w = top.tagName === "UL" || top.tagName === "OL" || top.tagName === "BLOCKQUOTE" ? top.cloneNode(false) : document.createElement("table");
    w.appendChild(frag);
    box.appendChild(w);
  } else box.appendChild(frag);
  if (!box.querySelector("*")) return null;
  const md = MD.fromHtml(box).replace(/^\n+|\n+$/g, "");
  return md ? { md, html: box.innerHTML } : null;
}
function copyAsMarkdown(e, root, cut) {
  if (prefs.copyMarkdown === false) return;
  const got = selectionAsMarkdown(root);
  if (!got) return;
  e.preventDefault();
  e.clipboardData.setData("text/plain", got.md);
  e.clipboardData.setData("text/html", got.html);
  if (cut) document.execCommand("delete");
}
editor.addEventListener("copy", (e) => copyAsMarkdown(e, editor, false));
editor.addEventListener("cut", (e) => copyAsMarkdown(e, editor, true));
$("#preview").addEventListener("copy", (e) => copyAsMarkdown(e, $("#preview"), false));

let plainPasteAt = 0, pasteHinted = false;
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "v") plainPasteAt = Date.now();
}, true);
function pastePlan(dt, o) {   // what to do with this clipboard: { kind: "text" } | { kind: "link", url } | { kind: "html", r }
  const forcedPlain = Date.now() - plainPasteAt < 1500;
  plainPasteAt = 0;   // used up by this paste; the next Ctrl+V is smart again
  if (prefs.smartPaste === false || forcedPlain || o.code) return { kind: "text" };
  const url = o.selected ? PASTE.asUrl(dt.getData("text/plain")) : null;
  if (url) return { kind: "link", url };
  const html = dt.getData("text/html");
  if (html) {
    const r = PASTE.clean(html);
    if (r.rich && r.fragment) return { kind: "html", r };
  }
  // Markdown text (a chat answer copied with its Copy button, a README): Rich shows it formatted. The Markdown box keeps the text as it is.
  if (o.md) {
    const text = dt.getData("text/plain");
    if (PASTE.looksLikeMarkdown(text)) {
      const r = PASTE.clean(MD.toHtml(text));
      if (r.rich && r.fragment) return { kind: "html", r };
    }
  }
  return { kind: "text" };
}
function pasteHint() {
  if (pasteHinted) return;
  pasteHinted = true;
  toast("Pasted with its formatting. Ctrl+Shift+V pastes plain text.");
}
const inFence = (text, pos) => ((text.slice(0, pos).match(/^ {0,3}(?:```|~~~)/gm) || []).length % 2) === 1;

function pasteSource(e) {
  const a = src.selectionStart, b = src.selectionEnd, v = src.value, picked = v.slice(a, b);
  const plan = pastePlan(e.clipboardData, { selected: a !== b && !/\n/.test(picked), code: inFence(v, a) });
  if (plan.kind === "text") return;   // the browser's own paste: plain text, native undo, fast on big text
  let text, caret;
  if (plan.kind === "link") text = PASTE.mdLink(picked, plan.url);
  else {
    const md = MD.fromHtml(plan.r.html).replace(/^\n+|\n+$/g, "");
    if (!md) return;
    const before = v.slice(0, a), after = v.slice(b), multi = md.includes("\n") || !plan.r.inline;
    // a block (heading, list, table, several paragraphs) gets a blank line around it, a phrase goes in as it is
    const lead = multi && before.trim() ? (before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n") : "";
    const trail = multi && after.trim() ? (after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n") : "";
    text = lead + md + trail;
    caret = a + lead.length + md.length;
  }
  e.preventDefault();
  const done = spliceSource(v.slice(0, a) + text + v.slice(b));
  if (!done) return;
  const pos = caret ?? a + text.length;
  src.setSelectionRange(pos, pos);
  if (done.kind === "textsnap") {   // a very large paste skipped the browser's undo: keep a snapshot for it (its toast carries the Undo button)
    lastMove = { id: activeId, kind: "textsnap", before: done.before, after: src.value };
    toast(plan.kind === "html" ? "Pasted with its formatting" : "Pasted", { label: "Undo", fn: undoMove });
  } else if (plan.kind === "html") pasteHint();
}
src.addEventListener("paste", pasteSource);

/* ---------- two-way folder sync: read the save folder back ----------
   Saving already writes every note to the folder. This is the other direction: a .md file added, edited or
   deleted in the folder (File Explorer, VS Code, Obsidian, a sync app) is picked up here. It runs when the panel opens,
   when it is shown or focused again, and every 15 seconds while it is visible. */
async function syncFromFolder({ manual = false } = {}) {
  await ready;
  if (!manual && prefs.folderSync === false) return;
  if (FS.state === "none" || FS.state === "unsupported") return;
  // a note being typed in is never replaced under the cursor
  const r = await FS.pull({ skip: (id) => (id === activeId && (dirty || srcDirty)) || !!drafts[id] });
  const msg = pullMessage(r);
  if (msg) toast(msg);
  // first run on a folder that already has notes: the blank note made at startup is not wanted next to them
  const cur = notes[activeId];
  if (r.added && cur && !cur.html && !cur.title && !cur.file && !dirty && Object.values(notes).some((n) => n.id !== cur.id && !n.trashed)) {
    await chrome.storage.local.remove("note:" + cur.id);
  }
  return r;
}
function startFolderSync() {
  syncFromFolder();
  setInterval(() => {
    if (document.visibilityState === "visible") syncFromFolder();
  }, 15000);
  window.addEventListener("focus", () => syncFromFolder());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFromFolder();
  });
}

(async function init() {
  prefs = await getPrefs();
  keymap = buildKeymap(prefs);
  applyPrefs();
  const all = await chrome.storage.local.get(null);
  for (const [k, v] of Object.entries(all)) {
    if (k.startsWith("note:")) notes[v.id] = v;
    else if (k.startsWith("nb:") && v?.id) NOTEBOOKS[v.id] = v;
    else if (k.startsWith("draft:")) drafts[k.slice(6)] = v;
  }
  let id = all.activeSide;
  if (!notes[id] || notes[id].trashed || notes[id].archived) {
    id = Object.values(notes)
      .filter((n) => !n.trashed && !n.archived)
      .sort((a, b) => b.modified - a.modified)[0]?.id;
  }
  if (!id) {
    const now = Date.now(),
      n = {
        id: uid(),
        title: "",
        html: "",
        created: now,
        modified: now,
        pinned: false,
        favorite: false,
        archived: false,
        trashed: false,
      };
    notes[n.id] = n;
    await chrome.storage.local.set({ ["note:" + n.id]: n });
    id = n.id;
  }
  activeId = id;
  loadActive();
  setMode(prefs.viewMode, { noSave: true });
  renderList(true);
  setupContextMenus();
  chrome.storage.local.set({ activeSide: id });
  await FS.init();
  readyResolve();
  startFolderSync();
  if (all.cmd) handleCmd(all.cmd);
  else if (!notes[id].html && !notes[id].title) editor.focus();
})();
