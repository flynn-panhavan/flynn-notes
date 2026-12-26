/* Cloud sync with your own Firebase (REST, no SDK). Local storage stays the working copy.
   Database: users/<uid>/{ rev, index/<key>:{h}|{d:1}, items/<key>:"json" }; key is note_<id> or nb_<id>.
   cloudBase remembers each item's hash at the last sync, which tells which side changed. */
const CLOUD = (() => {
  const store = chrome.storage.local;
  const cfg = async () => (await store.get('cloud')).cloud;
  const LOCAL_ONLY = ['file', 'fdir', 'fmtime', 'fpending'];
  const storeKey = k => k.replace('_', ':');
  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
  const pack = o => JSON.stringify(canon(Object.fromEntries(Object.entries(o).filter(([k]) => !LOCAL_ONLY.includes(k)))));
  const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

  async function call(url, opt) {
    const r = await fetch(url, opt), j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(j?.error?.message || j?.error || 'HTTP ' + r.status);
    return j;
  }
  async function connect(configText, email, password) {
    const pick = k => (configText.match(new RegExp(k + '["\']?\\s*:\\s*["\']([^"\']+)')) || [])[1];
    const apiKey = pick('apiKey'), db = (pick('databaseURL') || '').replace(/\/$/, '');
    if (!apiKey || !/^https:\/\/[\w.-]+\.(firebaseio\.com|firebasedatabase\.app)$/.test(db)) throw new Error('The config needs apiKey and databaseURL.');
    const j = await call('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(apiKey),
      { method: 'POST', body: JSON.stringify({ email, password, returnSecureToken: true }) });
    const old = await cfg();
    if (old?.uid !== j.localId || old?.db !== db) await store.remove(['cloudBase', 'cloudRev', 'cloudUsage']);
    await store.set({ cloud: { apiKey, db, email, uid: j.localId, refresh: j.refreshToken, token: j.idToken, exp: Date.now() + 3500e3 } });
  }
  const disconnect = () => store.remove(['cloud', 'cloudBase', 'cloudRev', 'cloudAt', 'cloudUsage']);

  async function token(c) {
    if (Date.now() < c.exp - 6e4) return c.token;
    const j = await call('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(c.apiKey),
      { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.refresh }) });
    Object.assign(c, { token: j.id_token, refresh: j.refresh_token, exp: Date.now() + 3500e3 });
    await store.set({ cloud: c });
    return c.token;
  }
  // asks without signing in: the database must refuse
  async function check() {
    const c = await cfg();
    try {
      const codes = await Promise.all(['', '/users/' + c.uid].map(async p => (await fetch(`${c.db}${p}/.json?shallow=true`, { cache: 'no-store' })).status));
      if (codes.includes(200)) return 'Warning: your database can be read without signing in. Publish the rules below now.';
      return codes.every(s => s === 401 || s === 403) ? 'Passed: reading without sign-in is refused.' : 'Could not check. Try again later.';
    } catch { return 'Could not check. Are you online?'; }
  }
  // downloads this account's data once to count and measure it (an estimate of what Firebase stores)
  async function usage() {
    const c = await cfg();
    const data = await call(`${c.db}/users/${c.uid}.json?auth=${await token(c)}`) || {};
    const size = s => new TextEncoder().encode(s).length;
    const u = { at: Date.now(), bytes: size(JSON.stringify(data)), notes: 0, books: 0, deleted: 0, largest: [] };
    for (const [k, v] of Object.entries(data.index || {})) {
      if (v.d) u.deleted++; else if (k.startsWith('nb_')) u.books++; else u.notes++;
    }
    for (const [k, text] of Object.entries(data.items || {})) if (k.startsWith('note_')) {
      let title = '';
      try { title = String(JSON.parse(text).title || ''); } catch { /* unreadable item: keep it untitled */ }
      u.largest.push({ title: title.slice(0, 60) || 'Untitled', bytes: size(text) });
    }
    u.largest = u.largest.sort((a, b) => b.bytes - a.bytes).slice(0, 5);
    await store.set({ cloudUsage: u });
    return u;
  }
  async function run() {
    const c = await cfg();
    if (!c) return false;
    const all = await store.get(null), base = { ...(all.cloudBase || {}) }, local = {};
    for (const [k, v] of Object.entries(all)) if (/^(note|nb):/.test(k)) {
      const text = pack(v);
      local[k.replace(':', '_')] = { v, text, h: await hash(text) };
    }
    const auth = '?auth=' + await token(c), root = `${c.db}/users/${c.uid}`;
    const rev = await call(`${root}/rev.json${auth}`);
    const dirty = [...new Set([...Object.keys(local), ...Object.keys(base)])].some(k => local[k]?.h !== base[k]);
    if (!dirty && rev === (all.cloudRev ?? null)) return store.set({ cloudAt: Date.now() }).then(() => true); // nothing new: only a few bytes downloaded
    const index = await call(`${root}/index.json${auth}`) || {}, patch = {};
    const push = (k, x) => {
      patch['index/' + k] = x ? { h: x.h } : { d: 1 };
      patch['items/' + k] = x ? x.text : null;
      if (x) base[k] = x.h; else delete base[k];
    };
    for (const k of new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(index)])) {
      if (!/^(note|nb)_[\w-]+$/.test(k)) continue;
      const L = local[k], B = base[k], R = index[k]?.h, id = k.slice(k.indexOf('_') + 1);
      if (L?.h === R) { if (R) base[k] = R; else delete base[k]; continue; }
      if (R === B || (!index[k] && L)) { push(k, L); continue; } // only this device changed
      if (!R && L && L.h !== B) { push(k, L); continue; }        // deleted there but edited here: keep it
      if (R && !L && B && R === B) { push(k, null); continue; }
      let incoming = null;
      if (R) {
        const raw = await call(`${root}/items/${k}.json${auth}`);
        if (!raw) continue;
        incoming = JSON.parse(raw);
        if (incoming.id !== id) continue;
        if (k.startsWith('note_')) incoming.html = MD.cleanNoteHtml(incoming.html); // HTML from outside
      }
      await withStore(async () => {
        const got = await store.get([storeKey(k), 'draft:' + id]), now = got[storeKey(k)];
        if (got['draft:' + id] || (now ? await hash(pack(now)) : undefined) !== L?.h) return; // being edited: next time
        if (!incoming) { if (L) { if (k.startsWith('note_')) await FS.remove(now); await store.remove(storeKey(k)); } delete base[k]; return; }
        if (L && L.h !== B && k.startsWith('note_')) { // both changed: keep this device's text as a copy
          const copy = { ...JSON.parse(L.text), id: newId(), title: titleOf(L.v) + ' (this device copy)' };
          await store.set({ ['note:' + copy.id]: copy });
          const text = pack(copy);
          push('note_' + copy.id, { text, h: await hash(text) });
        }
        for (const f of LOCAL_ONLY) if (now && f in now) incoming[f] = now[f];
        await store.set({ [storeKey(k)]: incoming });
        if (k.startsWith('note_')) await mirrorNote(incoming);
        base[k] = R;
      });
    }
    let newRev = rev;
    if (Object.keys(patch).length) {
      patch.rev = newRev = crypto.randomUUID(); // unique, even for two writes in the same millisecond
      await call(`${root}.json${auth}`, { method: 'PATCH', body: JSON.stringify(patch) });
    }
    await store.set({ cloudBase: base, cloudRev: newRev, cloudAt: Date.now() });
    return true;
  }
  const sync = () => navigator.locks.request('flynn-cloud', run);
  const auto = () => { if (document.visibilityState === 'visible') sync().catch(e => console.warn('Cloud sync:', e.message)); };
  addEventListener('focus', auto);
  setInterval(auto, 30000);
  setTimeout(auto, 1500);
  return { sync, connect, disconnect, cfg, check, usage };
})();
