/* "Cloud sync" card at the end of Settings > Storage. Built with fixed markup; all values are set as text. */
window.cloudCard = async (syncNow) => {
  const c = await CLOUD.cfg();
  const { cloudAt } = await chrome.storage.local.get('cloudAt');
  document.querySelectorAll('#cloudcard, #usagecard').forEach(e => e.remove());
  const el = document.createElement('div');
  el.id = 'cloudcard';
  el.className = 'sg-card';
  el.innerHTML = `<header><span class="cc-ico"><i class="fa-solid fa-cloud" aria-hidden="true"></i></span><div class="cc-head"><h3>Cloud sync</h3><p class="cc-sub">Your own Firebase. Notes stay on this device too.</p></div>
    <span class="sg-badge${c ? ' accent' : ''}">${c ? 'Connected' : 'Off'}</span></header>` + (c ? `
    <div class="cc-grid"><div class="cc-main"><dl><div><dt>Account</dt><dd data-email></dd></div><div><dt>Database</dt><dd data-db></dd></div><div><dt>Last synced</dt><dd data-at></dd></div></dl>
    <div class="cc-actions"><button class="sg-btn primary" data-sync><i class="fa-solid fa-rotate" aria-hidden="true"></i> Sync now</button><p role="status" data-msg></p><button class="sg-btn cc-off" data-off>Disconnect</button></div></div>
    <div class="cc-sec"><div class="cc-row"><div><h4>Security</h4><p class="cc-sub">Test that someone who is not signed in cannot read your database.</p></div>
      <button class="sg-btn" data-check><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> Run security check</button></div>
      <p role="status" class="cc-result" data-result></p>
      <ul><li><i class="fa-solid fa-user-lock" aria-hidden="true"></i><span>Keep sign-up turned off (Authentication → Settings → User actions).</span></li>
      <li><i class="fa-solid fa-key" aria-hidden="true"></i><span>Use a long password that you use nowhere else.</span></li>
      <li><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Notes are not end-to-end encrypted. Do not store passwords or secrets.</span></li></ul>
      <details data-help><summary>Database rules and User UID</summary><div class="cc-help"><p class="cc-uid" data-uid></p>
      <textarea class="sg-input" rows="12" readonly spellcheck="false" data-rules aria-label="Database rules"></textarea>
      <div class="cc-actions"><button class="sg-btn" data-copy><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy rules</button><p role="status" data-copied></p></div></div></details></div></div>` : `
    <label>Firebase config<textarea class="sg-input" rows="5" spellcheck="false" autocomplete="off" data-cfg placeholder="Paste firebaseConfig"></textarea></label>
    <div class="cc-two"><label>Email<input class="sg-input" type="email" data-email autocomplete="username"></label>
    <label>Password<input class="sg-input" type="password" data-pass autocomplete="off"></label></div>
    <label class="cc-check"><input type="checkbox" data-show> Show password</label>
    <p class="sg-note">Export a backup first. Your password is not saved; a sign-in token is kept in this browser. Notes are not end-to-end encrypted.</p>
    <div class="cc-actions"><button class="sg-btn primary" data-on>Connect and sync</button></div><p role="status" data-msg></p>`);
  document.querySelector('#storage').append(el);
  const q = s => el.querySelector(`[data-${s}]`), say = (t, s = 'msg') => { q(s).textContent = t; };
  const when = t => t ? new Date(t).toLocaleString() : 'Not yet';
  const run = async fn => { say('Working…'); try { await fn(); } catch (e) {
    say('Not synced: ' + e.message);
    if (q('help') && /permission denied/i.test(e.message)) q('help').open = true;
  } };
  const syncRun = () => run(async () => {
    await CLOUD.sync();
    say((await chrome.storage.local.get('cloudAt')).cloudAt, 'at');
    q('at').textContent = when(Number(q('at').textContent));
    say('Synced.');
  });
  if (!c) {
    q('show').addEventListener('change', e => { q('pass').type = e.target.checked ? 'text' : 'password'; });
    q('on').addEventListener('click', () => run(async () => {
      await CLOUD.connect(q('cfg').value, q('email').value.trim(), q('pass').value);
      q('pass').value = '';
      await window.cloudCard(true);
    }));
    return;
  }
  say(c.email, 'email');
  say(new URL(c.db).host, 'db');
  say(when(cloudAt), 'at');
  say('User UID: ' + c.uid, 'uid');
  const own = `auth.uid === '${c.uid}'`;
  q('rules').value = JSON.stringify({ rules: { '.read': false, '.write': false, users: { [c.uid]: { '.read': own, '.write': own } } } }, null, 2);
  q('copy').addEventListener('click', () => navigator.clipboard.writeText(q('rules').value).then(() => say('Rules copied.', 'copied'), () => say('Select the text and copy it.', 'copied')));
  q('sync').addEventListener('click', syncRun);
  q('check').addEventListener('click', async () => {
    say('Checking…', 'result');
    delete q('result').dataset.state;
    const r = await CLOUD.check();
    say(r, 'result');
    q('result').dataset.state = r.startsWith('Passed') ? 'ok' : 'warn';
  });
  let armed = false;
  q('off').addEventListener('click', async () => {
    if (!armed) { armed = true; q('off').textContent = 'Confirm disconnect'; say('Notes stay on this device and in your database.'); return; }
    await CLOUD.disconnect();
    await window.cloudCard();
  });
  await usageCard();
  if (syncNow) syncRun();
};

/* How much of the Realtime Database this account uses. Measured only on request, because it downloads the data. */
async function usageCard() {
  const el = document.createElement('div');
  el.id = 'usagecard';
  el.className = 'sg-card';
  el.innerHTML = `<div class="cc-row"><div><h3>Database usage</h3><p class="cc-sub" data-when></p></div>
    <button class="sg-btn" data-measure><i class="fa-solid fa-gauge-high" aria-hidden="true"></i> Check usage</button></div>
    <p role="status" data-err></p>
    <div data-body hidden><div class="uc-stats"><div><b data-size></b><span>Data size</span></div><div><b data-notes></b><span>Notes</span></div>
      <div><b data-books></b><span>Notebooks</span></div><div><b data-deleted></b><span>Deletion records</span></div></div>
    <div class="uc-meter"><p><span>Storage used of 1 GB (free Spark plan)</span><b data-pct></b></p><div><i data-bar></i></div></div>
    <h4>Largest notes</h4><ul data-largest></ul></div>
    <p class="cc-sub">Estimate for your account only. Each check downloads your data once. The free plan also allows 10 GB of downloads a month.
      <a href="https://console.firebase.google.com/project/_/database/usage" target="_blank" rel="noopener noreferrer">See exact usage in Firebase</a></p>`;
  document.querySelector('#storage').append(el);
  const q = s => el.querySelector(`[data-${s}]`);
  const size = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB';
  const show = u => {
    q('when').textContent = u ? 'Checked ' + new Date(u.at).toLocaleString() : 'Not checked yet.';
    q('body').hidden = !u;
    if (!u) return;
    q('size').textContent = size(u.bytes);
    for (const k of ['notes', 'books', 'deleted']) q(k).textContent = u[k];
    const pct = u.bytes / 1073741824 * 100;
    q('pct').textContent = pct && pct < 0.01 ? 'under 0.01%' : pct.toFixed(2) + '%';
    q('bar').style.width = Math.min(100, Math.max(pct, u.bytes ? 0.5 : 0)) + '%';
    q('largest').replaceChildren(...u.largest.map(n => {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b');
      a.textContent = n.title; b.textContent = size(n.bytes); li.append(a, b); return li;
    }));
  };
  show((await chrome.storage.local.get('cloudUsage')).cloudUsage);
  q('measure').addEventListener('click', async () => {
    q('measure').disabled = true;
    q('err').textContent = 'Checking…';
    try { show(await CLOUD.usage()); q('err').textContent = ''; }
    catch (e) { q('err').textContent = 'Could not check: ' + e.message; }
    q('measure').disabled = false;
  });
}
