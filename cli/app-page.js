/**
 * The DesignTrace app screen. Served from this computer (127.0.0.1) and shown
 * in the Mac app's window or in a browser tab. It talks only to cli/app.js.
 *
 * Two views in one page:
 *   - set-up: four steps, each unlocked when the one before is done
 *   - home: your Figma files, each with its Google Sheet one click away
 */
module.exports = (key) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>DesignTrace</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light dark; --line: #8884; --soft: #8882; --ok: #1a7f37; --bad: #c0362c; --accent: #0b57d0; }
  * { box-sizing: border-box; }
  body { font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; max-width: 660px; margin: 28px auto 60px; padding: 0 20px; }
  header { display: flex; align-items: baseline; gap: 10px; margin-bottom: 2px; }
  h1 { font-size: 24px; margin: 0; } .ver { opacity: .5; font-size: 13px; }
  .sub { opacity: .7; margin: 0 0 14px; }
  section, .card { border: 1px solid var(--line); border-radius: 12px; padding: 16px 18px; margin: 12px 0; }
  section.locked { opacity: .45; pointer-events: none; }
  h2 { font-size: 16px; margin: 0 0 4px; display: flex; gap: 10px; align-items: center; }
  h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; opacity: .6; margin: 22px 0 6px; }
  .n { width: 24px; height: 24px; flex: none; border-radius: 50%; border: 1px solid var(--line); display: inline-grid; place-items: center; font-size: 13px; }
  section.done .n { background: var(--ok); color: #fff; border-color: var(--ok); }
  input, textarea, select { font: inherit; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: inherit; }
  input, textarea { width: 100%; margin: 6px 0; } textarea { height: 84px; font: 12px ui-monospace, Menlo, Consolas, monospace; }
  input[type=checkbox] { width: auto; margin: 0 6px 0 0; vertical-align: middle; }
  button, a.button { font: inherit; padding: 8px 14px; border-radius: 8px; border: 0; background: var(--accent); color: #fff; cursor: pointer; text-decoration: none; display: inline-block; white-space: nowrap; }
  button.quiet, a.quiet { background: transparent; color: inherit; border: 1px solid var(--line); }
  button.link { background: none; border: 0; color: inherit; opacity: .6; padding: 0; text-decoration: underline; font-size: 13px; }
  button[disabled] { opacity: .5; cursor: wait; }
  .msg { margin: 8px 0 0; font-size: 14px; min-height: 0; } .msg.bad { color: var(--bad); } .msg.ok { color: var(--ok); }
  .hint { font-size: 14px; opacity: .75; margin: 4px 0; } ol { padding-left: 20px; margin: 6px 0; } li { margin: 3px 0; }
  .file { display: flex; gap: 12px; align-items: center; } .file .what { flex: 1; min-width: 0; }
  .file b { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .file small { opacity: .7; } .file small.bad { color: var(--bad); opacity: 1; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .row input { flex: 1; min-width: 200px; margin: 0; }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--ok); display: inline-block; margin-right: 6px; } .dot.bad { background: var(--bad); }
  .empty { text-align: center; opacity: .7; padding: 18px 0 6px; }
  .dot.off { background: #8888; } .power b { font-size: 16px; }
  [hidden] { display: none !important; }
</style></head><body>
<header><h1>DesignTrace</h1><span class="ver" id="ver"></span></header>

<div id="setup" hidden>
<p class="sub">Four steps, once. After that your Figma comments are recorded by themselves.
Nothing you type here leaves this computer, except to Google and Figma.</p>

<section id="s1"><h2><span class="n">1</span>Connect Google: your own client</h2>
  <div class="body">
    <p class="hint">Google needs to know which app is asking. You create your own, so no outside company sits in between. About 10 minutes, once. A whole company can share one.</p>
    <ol>
      <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> and create a project (any name).</li>
      <li>Enable the <a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com" target="_blank" rel="noopener">Google Sheets API</a> for it.</li>
      <li>In <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform</a>, enter an app name and your email. Choose <b>Internal</b> if your company uses Google Workspace, otherwise <b>External</b> and then <b>Publish app</b>.</li>
      <li>Under <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a>, create a client of type <b>Desktop app</b> and download its JSON file.</li>
      <li>Open that file in a text editor and paste all of it here:</li>
    </ol>
    <textarea id="client" placeholder='{"installed":{"client_id":"…"}}'></textarea>
    <button onclick="saveClient(this)">Save</button>
  </div><p class="msg" id="m1"></p></section>

<section id="s2"><h2><span class="n">2</span>Connect Google: allow access to Sheets</h2>
  <div class="body">
    <p class="hint">Your browser opens Google. You allow this app to see and edit <b>only the sheets it creates itself</b>. It cannot open anything else in your Drive.</p>
    <a class="button" target="_blank" rel="noopener" href="/google-start?k=${key}">Sign in with Google</a>
  </div><p class="msg" id="m2"></p></section>

<section id="s3"><h2><span class="n">3</span>Connect Figma</h2>
  <div class="body">
    <p class="hint"><a href="https://www.figma.com/files" target="_blank" rel="noopener">Open Figma</a>, click your name (top left), then <b>Settings &gt; Security &gt; Personal access tokens &gt; Generate new token</b>. Tick <b>File comments: Read</b>. Optional: <b>File versions: Read</b> and <b>File content: Read</b>. DesignTrace only reads; it never changes your Figma file.</p>
    <input id="token" type="password" autocomplete="off" placeholder="figd_…">
    <button onclick="saveToken(this)">Check and save</button>
  </div><p class="msg" id="m3"></p></section>

<section id="s4"><h2><span class="n">4</span>Your first Figma file</h2>
  <div class="body">
    <p class="hint">Paste the link of a Figma Design file. A Google Sheet is created for it and filled with its comments.</p>
    <div class="row"><input id="link0" placeholder="https://www.figma.com/design/…"><button onclick="addFile(this, 'link0', 'm4')">Create the sheet</button></div>
  </div><p class="msg" id="m4"></p></section>
</div>

<div id="home" hidden>
<div class="card power">
  <div class="row"><b id="powerText"></b><span style="flex:1"></span>
    <button id="powerBtn" onclick="power(this)"></button>
    <button class="quiet" onclick="quitApp(this)" title="Stops DesignTrace completely. Open it again to turn it back on.">Quit</button></div>
  <p class="hint" id="live"></p>
</div>
<h3>Your Figma files</h3>
<div id="files"></div>
<div class="card">
  <div class="row"><input id="link1" placeholder="Paste another Figma file link"><button onclick="addFile(this, 'link1', 'm5')">Add</button></div>
  <p class="msg" id="m5"></p>
</div>

<h3>Settings</h3>
<div class="card">
  <div class="row">
    <label>Check Figma every <select id="interval" onchange="setting({ interval: this.value })">
      <option>5</option><option>10</option><option>15</option><option>30</option><option>60</option></select> minutes</label>
    <label>&nbsp; Group comments by <select id="bucket" onchange="setting({ bucket: this.value })">
      <option value="day">day</option><option value="week">week</option><option value="hour">hour</option><option value="4h">4 hours</option></select></label>
    <span style="flex:1"></span><button class="quiet" id="syncBtn" onclick="syncNow(this)">Sync now</button>
  </div>
  <p class="hint" id="loginRow" hidden><label><input type="checkbox" id="login" onchange="setting({ startAtLogin: this.checked })">Start DesignTrace when I log in to this computer</label></p>
  <p class="hint"><span class="dot"></span>Google connected &nbsp; <button class="link" onclick="disconnect('google')">sign in again</button>
     &nbsp;&nbsp; <span class="dot"></span>Figma connected &nbsp; <button class="link" onclick="disconnect('figma')">change token</button></p>
  <p class="msg" id="m6"></p>
</div>
<p class="hint">DesignTrace only works while it is open and switched on. <b>Turn off</b> pauses it; <b>Quit</b> stops it completely. Nothing stays behind in the background, and nothing starts by itself unless you tick "Start when I log in". When you turn it on again it catches up on everything Figma still has.</p>
</div>
<div id="gone" hidden><div class="card"><b>DesignTrace has quit.</b><p class="hint">Nothing is running now. Open DesignTrace again to turn it back on. You can close this page.</p></div></div>

<script>
const K = ${JSON.stringify(key)};
const $ = (id) => document.getElementById(id);
let adding = false, gone = false, paused = false;
async function api(path, body) {
  const res = await fetch(path + '?k=' + K, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  return res.json();
}
function say(id, text, bad) { const m = $(id); m.textContent = text || ''; m.className = 'msg ' + (bad ? 'bad' : 'ok'); }
async function busy(btn, fn) {
  btn.disabled = true;
  try { await fn(); } catch (e) { say('m4', 'DesignTrace is not answering. Is it still running?', true); }
  btn.disabled = false;
}
function step(id, done, locked, doneText) {
  const s = $(id); s.classList.toggle('done', done); s.classList.toggle('locked', locked);
  s.querySelector('.body').hidden = done;
  if (done && doneText) say('m' + id.slice(1), doneText);
}
function ago(iso) {
  if (!iso) return 'not synced yet';
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  return min < 1 ? 'synced just now' : min < 60 ? 'synced ' + min + ' min ago' : 'synced ' + new Date(iso).toLocaleString();
}
function fileCard(f) {
  const card = document.createElement('div'); card.className = 'card file';
  const what = document.createElement('div'); what.className = 'what';
  const name = document.createElement('b'); name.textContent = f.name;
  const info = document.createElement('small');
  if (f.problem) { info.className = 'bad'; info.textContent = f.problem; }
  else info.textContent = [f.threads != null ? f.threads + ' threads, ' + f.open + ' open' : '', ago(f.at), f.summary && f.summary !== 'No changes' ? 'last: ' + f.summary : ''].filter(Boolean).join(' · ');
  what.append(name, info);
  const sheet = document.createElement('a'); sheet.className = 'button'; sheet.textContent = 'Open sheet'; sheet.href = f.sheetUrl;
  const figma = document.createElement('a'); figma.className = 'button quiet'; figma.textContent = 'Figma'; figma.href = f.figmaUrl;
  [sheet, figma].forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  const remove = document.createElement('button'); remove.className = 'link'; remove.textContent = 'remove'; remove.title = 'Stop recording this file. The sheet is kept.';
  remove.onclick = async () => { await api('/api/remove', { key: f.key }); refresh(); };
  card.append(what, sheet, figma, remove);
  return card;
}
async function refresh() {
  const st = await api('/api/state');
  $('ver').textContent = 'v' + st.version;
  const connected = st.client && st.google && st.figma;
  const showHome = connected && st.files.length > 0;
  $('home').hidden = !showHome; $('setup').hidden = showHome;
  step('s1', st.client, false, 'Saved.');
  step('s2', st.google, !st.client, 'Connected to Google. Checked just now.');
  step('s3', st.figma, !st.google, 'Connected to Figma. Token saved on this computer.');
  step('s4', false, !st.figma || adding);
  if (st.error) say(st.errorStep || 'm2', st.error, true);
  if (!showHome) return;
  const bad = st.files.filter((f) => f.problem).length;
  paused = st.paused;
  $('powerText').textContent = paused ? 'DesignTrace is off' : 'DesignTrace is on';
  $('powerBtn').textContent = paused ? 'Turn on' : 'Turn off';
  $('powerBtn').className = paused ? '' : 'quiet';
  $('syncBtn').hidden = paused;
  $('live').innerHTML = '';
  const dot = document.createElement('span'); dot.className = 'dot' + (paused ? ' off' : bad ? ' bad' : '');
  $('live').append(dot, paused ? 'Nothing is read from Figma or written to your sheets until you turn it on.' : st.syncing ? 'Syncing now…' : bad ? 'Running, but ' + bad + ' file' + (bad > 1 ? 's need' : ' needs') + ' attention.' : 'Running. Recording ' + st.files.length + ' Figma file' + (st.files.length > 1 ? 's' : '') + ' every ' + st.interval + ' minutes.');
  $('files').replaceChildren(...st.files.map(fileCard));
  if (document.activeElement !== $('interval')) $('interval').value = st.interval;
  if (document.activeElement !== $('bucket')) $('bucket').value = st.bucket;
  $('loginRow').hidden = st.startAtLogin == null; $('login').checked = !!st.startAtLogin;
}
const saveClient = (b) => busy(b, async () => { const r = await api('/api/client', { json: $('client').value }); say('m1', r.error, true); await refresh(); });
const saveToken = (b) => busy(b, async () => { const r = await api('/api/token', { token: $('token').value }); $('token').value = ''; say('m3', r.error, true); await refresh(); });
const addFile = (b, input, msg) => busy(b, async () => {
  adding = true; say(msg, 'Creating the sheet and reading the comments…');
  const r = await api('/api/add', { link: $(input).value });
  adding = false;
  if (r.error) return say(msg, r.error, true);
  $(input).value = ''; await refresh(); say('m5', 'Added "' + r.name + '": ' + r.summary + '.');
});
const syncNow = (b) => busy(b, async () => { say('m6', 'Syncing…'); await api('/api/sync', {}); await refresh(); say('m6', 'Synced.'); });
async function setting(change) { const r = await api('/api/settings', change); say('m6', r.error || 'Saved.', !!r.error); refresh(); }
const power = (b) => busy(b, async () => { await api('/api/settings', { paused: !paused }); await refresh(); });
const quitApp = (b) => busy(b, async () => {
  gone = true;
  await api('/api/quit', {});
  $('home').hidden = true; $('setup').hidden = true; $('gone').hidden = false;
});
async function disconnect(what) { await api('/api/disconnect', { what }); refresh(); }
refresh();
setInterval(() => { if (!adding && !gone) refresh().catch(() => {}); }, 4000);
</script></body></html>`;
