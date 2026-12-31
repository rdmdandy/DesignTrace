/**
 * The DesignTrace app screen. Served from this computer (127.0.0.1) and shown
 * in the Mac app's window or in a browser tab. It talks only to cli/app.js.
 *
 * One frame (top bar, menu on the left, content panel) and three views:
 *   - set-up: four steps, each opened when the one before is done
 *   - files: your Figma files, each with its Google Sheet one click away
 *   - settings: how often, grouping, start at login, connections
 *
 * Dark everywhere except in the Mac app's own window, which still follows the
 * Mac's light or dark setting. Plain HTML and CSS on purpose: no libraries.
 */
const LOGO = '<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path fill="#2b6fe6" d="M16 2C7.7 2 1 7.200 1 13.500c0 3.500 2 6.600 5.200 8.700L5 31l9-6.100c.7.1 1.300.1 2 .1 8.300 0 15-5.200 15-11.500S24.300 2 16 2z"/><path fill="#fff" d="M8 9h16v3H8zM8 15h11v3H8z"/></svg>';

module.exports = (key, native) => `<!doctype html>
<html lang="en"${native ? ' class="native"' : ''}><head><meta charset="utf-8"><title>DesignTrace</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: dark; --shell: #1b1b1b; --base: #111; --card: #1c1c1c; --raised: #2e2e2e; --hover: #3a3a3a; --field: #0d0d0d;
    --line: #6b6b6b; --faint: #303030; --text: #f2f2f2; --soft: #b6b6b6; --strong: #e6e6e6; --on-strong: #111; --accent: #6a5cf6; --focus: #9d94ff;
    --ok: #5fd38a; --ok-bg: #12351f; --bad: #ff9d94; --bad-bg: #451a17; --code: #2a2a2a; }
  @media (prefers-color-scheme: light) { :root.native { color-scheme: light; --shell: #f1f1f1; --base: #fff; --card: #f6f6f6; --raised: #e4e4e4; --hover: #d8d8d8; --field: #fff;
    --line: #8a8a8a; --faint: #dedede; --text: #1a1a1a; --soft: #565656; --strong: #222; --on-strong: #fff; --accent: #5546e0; --focus: #5546e0;
    --ok: #17692f; --ok-bg: #dcf3e3; --bad: #a92a20; --bad-bg: #fbe3e0; --code: #e8e8e8; } }
  * { box-sizing: border-box; } html { scrollbar-gutter: stable; }
  [hidden] { display: none !important; }
  body { margin: 0; background: var(--shell); color: var(--text); font: 15px/1.55 "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif; }
  a { color: inherit; } b { font-weight: 600; }
  :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .skip { position: absolute; left: -9999px; } .skip:focus { left: 12px; top: 12px; z-index: 9; background: var(--strong); color: var(--on-strong); padding: 8px 14px; border-radius: 99px; }

  header { height: 68px; display: grid; grid-template-columns: 1fr minmax(0, 480px) 1fr; align-items: center; gap: 20px; padding: 0 24px; position: sticky; top: 0; background: var(--shell); z-index: 2; }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 700; } .brand small { font-weight: 400; font-size: 12px; color: var(--soft); }
  .top { grid-column: 3; display: flex; justify-content: flex-end; align-items: center; gap: 20px; font-size: 14px; } .top a { text-decoration: none; } .top a:hover { text-decoration: underline; }
  #addForm { grid-column: 2; grid-row: 1; display: flex; align-items: center; background: var(--field); border: 1px solid var(--line); border-radius: 99px; padding: 3px 4px 3px 16px; }
  #addForm:focus-within { outline: 2px solid var(--focus); outline-offset: 1px; }
  #addForm input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; padding: 6px 0; }
  #addForm button { padding: 5px 14px; }

  .frame { display: grid; grid-template-columns: 216px minmax(0, 1fr); }
  nav { padding: 12px 12px 24px 24px; position: sticky; top: 68px; align-self: start; }
  nav a { display: flex; align-items: center; gap: 10px; padding: 7px 12px; margin: 2px 0; font-size: 14px; text-decoration: none; color: var(--soft); border-left: 2px solid transparent; }
  nav a:hover { color: var(--text); } nav a[aria-current] { color: var(--text); font-weight: 600; border-left-color: var(--text); }
  nav .mark { width: 18px; text-align: center; font-size: 12px; } nav .done .mark { color: var(--ok); }
  main { background: var(--base); border-radius: 16px 0 0 0; min-height: calc(100vh - 68px); padding: 40px 40px 72px; box-shadow: 0 2px 8px #0004; }
  .page { max-width: 760px; }
  h1 { font-size: 44px; line-height: 1.12; letter-spacing: -.02em; font-weight: 750; margin: 0 0 10px; }
  .lead { font-size: 17px; color: var(--soft); margin: 0 0 28px; max-width: 60ch; }
  h2 { font-size: 22px; letter-spacing: -.01em; margin: 40px 0 12px; }

  .card { background: var(--card); border-radius: 16px; padding: 22px 24px; margin: 0 0 14px; }
  .card h2 { font-size: 17px; margin: 0; display: flex; gap: 12px; align-items: center; }
  .n { width: 28px; height: 28px; flex: none; border-radius: 50%; background: var(--raised); display: inline-grid; place-items: center; font-size: 13px; }
  .done .n { background: var(--ok-bg); color: var(--ok); } .locked h2 { color: var(--soft); }
  .body { padding: 10px 0 0 40px; }
  .card a.button + .hint { margin-top: 14px; }
  .hint { font-size: 14px; color: var(--soft); margin: 4px 0 12px; } .hint b, .hint a { color: var(--text); }
  ol { padding-left: 20px; margin: 6px 0 12px; font-size: 14px; } li { margin: 7px 0; }
  code { background: var(--code); border-radius: 5px; padding: 2px 6px; font: 12.5px ui-monospace, Consolas, Menlo, monospace; }

  input, textarea, select { font: inherit; font-size: 14px; color: inherit; }
  .field, select { background: var(--field); border: 1px solid var(--line); border-radius: 8px; padding: 9px 12px; } .field { display: block; width: 100%; margin: 6px 0 12px; }
  textarea.field { height: 96px; font: 12px/1.5 ui-monospace, Consolas, Menlo, monospace; resize: vertical; } ::placeholder { color: var(--soft); opacity: .8; }
  button, a.button { font: inherit; font-size: 14px; font-weight: 600; padding: 8px 18px; border-radius: 99px; border: 0; background: var(--strong); color: var(--on-strong); cursor: pointer; text-decoration: none; display: inline-block; white-space: nowrap; }
  button:hover, a.button:hover { opacity: .88; }
  button.quiet, a.quiet { background: var(--raised); color: var(--text); } button.quiet:hover, a.quiet:hover { background: var(--hover); opacity: 1; }
  button[disabled] { opacity: .5; cursor: wait; }

  .switch { display: inline-flex; align-items: center; gap: 12px; cursor: pointer; }
  .switch input { appearance: none; -webkit-appearance: none; flex: none; width: 42px; height: 24px; margin: 0; border-radius: 99px; border: 1px solid var(--line); background: var(--raised); position: relative; cursor: pointer; transition: background .15s; }
  .switch input::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: var(--soft); transition: transform .15s; }
  .switch input:checked { background: var(--accent); border-color: var(--accent); } .switch input:checked::after { transform: translateX(18px); background: #fff; }
  .switch input:disabled { opacity: .5; cursor: wait; } .big { font-size: 18px; font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }

  .row { display: flex; gap: 10px 16px; align-items: center; } .grow { flex: 1; min-width: 0; }
  .list { padding: 0; overflow: hidden; } .list .row { padding: 16px 24px; border-top: 1px solid var(--faint); } .list .row:first-child { border-top: 0; }
  .name { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .list small { color: var(--soft); font-size: 13px; display: block; }
  .pill { display: inline-block; border-radius: 99px; padding: 2px 11px; font-size: 12.5px; white-space: nowrap; background: var(--raised); color: var(--soft); }
  .pill.ok { background: var(--ok-bg); color: var(--ok); } .pill.bad { background: var(--bad-bg); color: var(--bad); }
  .actions { display: flex; gap: 8px; } .actions > * { padding: 6px 14px; }
  .msg { margin: 10px 0 0; font-size: 14px; } .msg:empty { display: none; } .msg.bad { color: var(--bad); } .msg.ok { color: var(--ok); } .card > .msg { margin-left: 40px; }
  #m5, #m6 { margin: 0 0 16px; }
  #down { background: var(--bad-bg); color: var(--bad); border-radius: 12px; padding: 12px 18px; margin: 0 0 20px; }

  @media (max-width: 820px) {
    header { grid-template-columns: 1fr auto; height: auto; padding: 14px 20px; gap: 12px; } .top { grid-column: 2; } #addForm { grid-column: 1 / -1; grid-row: 2; }
    .frame { display: block; } nav { position: static; padding: 0 12px 10px; overflow-x: auto; } nav > div { display: flex; } nav a { border-left: 0; border-bottom: 2px solid transparent; white-space: nowrap; } nav a[aria-current] { border-bottom-color: var(--text); }
    main { border-radius: 16px 16px 0 0; padding: 28px 20px 60px; } h1 { font-size: 34px; } .list .row { flex-wrap: wrap; } .list .grow { flex-basis: 60%; }
  }
</style></head><body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <div class="brand">${LOGO}<span>DesignTrace</span> <small id="ver"></small></div>
  <form id="addForm" hidden onsubmit="event.preventDefault(); addFile($('addBtn'), 'link1', 'm5')">
    <input id="link1" aria-label="Figma file link" placeholder="Paste a Figma file link to record it" autocomplete="off"><button id="addBtn">Add file</button></form>
  <div class="top"><a href="https://github.com/rdmdandy/DesignTrace#how-you-use-it" target="_blank" rel="noopener">Help</a>
    <button class="quiet" id="quitBtn" onclick="quitApp(this)" title="Stops DesignTrace completely. Open it again to turn it back on.">Quit</button></div>
</header>

<div class="frame">
<nav aria-label="Main">
  <div id="navSetup" hidden>
    <a href="#s1" id="n1"><span class="mark">1</span>Google client</a>
    <a href="#s2" id="n2"><span class="mark">2</span>Google sign-in</a>
    <a href="#s3" id="n3"><span class="mark">3</span>Figma token</a>
    <a href="#s4" id="n4"><span class="mark">4</span>First Figma file</a>
  </div>
  <div id="navHome" hidden>
    <a href="#files" id="nFiles">Figma files</a>
    <a href="#settings" id="nSettings">Settings</a>
  </div>
</nav>

<main id="main" tabindex="-1"><div class="page">
<p id="down" role="alert" hidden>DesignTrace is not answering. It may have been closed: open it again, and use the new page it opens.</p>

<div id="setup" hidden>
<h1>Set up</h1>
<p class="lead">Four steps, once. After that your Figma comments are recorded by themselves. Nothing you type here leaves this computer, except to Google and Figma.</p>

<section class="card" id="s1"><h2><span class="n">1</span>Connect Google: your own client</h2>
  <div class="body">
    <p class="hint">Google needs to know which app is asking. You create your own, so no outside company sits in between. About 10 minutes, once. A whole company can share one.</p>
    <ol>
      <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> and create a project (any name).</li>
      <li>Enable the <a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com" target="_blank" rel="noopener">Google Sheets API</a> for it.</li>
      <li>In <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform</a>, enter an app name and your email, and choose <b>External</b>. (<b>Internal</b> only lets in accounts of the company that owns the project. With it, skip steps 4 and 5.)</li>
      <li>Under <a href="https://console.cloud.google.com/auth/branding" target="_blank" rel="noopener">Branding</a>, fill in these three and save. Google asks for them before you can publish. Leave the logo empty.<br>
        Application home page: <code>https://github.com/rdmdandy/DesignTrace</code><br>
        Privacy policy link: <code>https://github.com/rdmdandy/DesignTrace/blob/main/PRIVACY.md</code><br>
        Authorised domain: <code>github.com</code></li>
      <li>Under <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Audience</a>, press <b>Publish app</b>. This only lets your sign-in last longer than 7 days; it shares nothing.</li>
      <li>Under <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a>, create a client of type <b>Desktop app</b> and download its JSON file.</li>
      <li>Open that file in a text editor and paste all of it here:</li>
    </ol>
    <textarea class="field" id="client" aria-label="Google client JSON" spellcheck="false" placeholder='{"installed":{"client_id":"…"}}'></textarea>
    <button onclick="saveClient(this)">Save</button>
  </div><p class="msg" id="m1" role="status"></p></section>

<section class="card" id="s2"><h2><span class="n">2</span>Connect Google: allow access to Sheets</h2>
  <div class="body">
    <p class="hint">Your browser opens Google. You allow this app to see and edit <b>only the sheets it creates itself</b>. It cannot open anything else in your Drive.</p>
    <a class="button" target="_blank" rel="noopener" href="/google-start?k=${key}">Sign in with Google</a>
    <p class="hint">Google says "Access blocked"? Open <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Audience</a> in the same project. If the user type is Internal, press <b>Make external</b>. If the status is Testing, press <b>Publish app</b>, or add your own Google address under <b>Test users</b> (you then sign in again every 7 days). Then try again; the JSON stays the same.</p>
  </div><p class="msg" id="m2" role="status"></p></section>

<section class="card" id="s3"><h2><span class="n">3</span>Connect Figma</h2>
  <div class="body">
    <ol>
      <li><a href="https://www.figma.com/files" target="_blank" rel="noopener">Open Figma</a> and click your name (top left), then <b>Settings &gt; Security &gt; Personal access tokens &gt; Generate new token</b>.</li>
      <li>Tick <code>File comments: Read</code>. Optional: <code>File versions: Read</code> and <code>File content: Read</code>.</li>
      <li>Copy the token and paste it here. DesignTrace only reads; it never changes your Figma file.</li>
    </ol>
    <input class="field" id="token" type="password" autocomplete="off" aria-label="Figma token" placeholder="figd_…">
    <button onclick="saveToken(this)">Check and save</button>
  </div><p class="msg" id="m3" role="status"></p></section>

<section class="card" id="s4"><h2><span class="n">4</span>Your first Figma file</h2>
  <div class="body">
    <p class="hint">Paste the link of a Figma Design file. A Google Sheet is created for it and filled with its comments.</p>
    <input class="field" id="link0" aria-label="Figma file link" placeholder="https://www.figma.com/design/…" autocomplete="off">
    <button onclick="addFile(this, 'link0', 'm4')">Create the sheet</button>
  </div><p class="msg" id="m4" role="status"></p></section>
</div>

<div id="viewFiles" hidden>
<h1>Figma files</h1>
<p class="lead">Every comment, reply and resolve is recorded in the file's own Google Sheet.</p>
<div class="card row">
  <label class="switch grow"><input type="checkbox" role="switch" id="power" onchange="power(this)"><span><span class="big" id="powerText"></span><br><span class="hint" id="live"></span></span></label>
  <button class="quiet" id="syncBtn" onclick="syncNow(this)">Sync now</button>
</div>
<p class="msg" id="m5" role="status"></p>
<div class="card list" id="list"></div>
<p class="hint">To record another file, paste its link at the top. Off pauses recording; <b>Quit</b> stops DesignTrace completely. When you turn it on again it catches up on everything Figma still has.</p>
</div>

<div id="viewSettings" hidden>
<h1>Settings</h1>
<p class="lead">Everything else, such as functions, versions and decisions, lives in your Google Sheet.</p>
<p class="msg" id="m6" role="status"></p>
<div class="card list">
  <div class="row"><label class="grow" for="interval"><span class="name">Check Figma</span><small>How often new comments are fetched</small></label>
    <select id="interval" onchange="setting({ interval: this.value })"><option value="5">Every 5 minutes</option><option value="10">Every 10 minutes</option><option value="15">Every 15 minutes</option><option value="30">Every 30 minutes</option><option value="60">Every hour</option></select></div>
  <div class="row"><label class="grow" for="bucket"><span class="name">Group comments by</span><small>The Bucket column in the Inbox tab</small></label>
    <select id="bucket" onchange="setting({ bucket: this.value })"><option value="day">Day</option><option value="week">Week</option><option value="hour">Hour</option><option value="4h">4 hours</option></select></div>
  <div class="row" id="loginRow" hidden><label class="grow" for="login"><span class="name">Start when I log in</span><small>Off unless you turn it on</small></label>
    <span class="switch"><input type="checkbox" role="switch" id="login" onchange="setting({ startAtLogin: this.checked })"></span></div>
</div>
<h2>Connections</h2>
<div class="card list">
  <div class="row"><div class="grow"><span class="name">Google Sheets</span><small>Can only open the sheets DesignTrace created</small></div><span class="pill ok">Connected</span>
    <button class="quiet" onclick="disconnect('google')">Sign in again</button></div>
  <div class="row"><div class="grow"><span class="name">Figma</span><small>Reads comments only, never changes your files</small></div><span class="pill ok">Connected</span>
    <button class="quiet" onclick="disconnect('figma')">Change token</button></div>
</div>
</div>

<div id="gone" hidden><h1>DesignTrace has quit</h1><p class="lead">Nothing is running now. Open DesignTrace again to turn it back on. You can close this page.</p></div>
</div></main></div>

<script>
const K = ${JSON.stringify(key)};
const $ = (id) => document.getElementById(id);
let adding = false, gone = false, home = false, shown = '';
async function api(path, body) {
  const res = await fetch(path + '?k=' + K, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  return res.json();
}
function say(id, text, bad) { const m = $(id); if (m.textContent !== (text || '')) m.textContent = text || ''; m.className = 'msg ' + (bad ? 'bad' : 'ok'); }
async function busy(btn, fn) {
  btn.disabled = true;
  try { await fn(); $('down').hidden = true; } catch (e) { $('down').hidden = gone; }
  adding = false; btn.disabled = false;
}
function step(n, done, locked, doneText) {
  const s = $('s' + n), nav = $('n' + n);
  [s, nav].forEach((x) => { x.classList.toggle('done', done); x.classList.toggle('locked', locked); });
  s.querySelector('.body').hidden = done || locked;
  s.querySelector('.n').textContent = nav.querySelector('.mark').textContent = done ? '✓' : n;
  if (!done && !locked) nav.setAttribute('aria-current', 'step'); else nav.removeAttribute('aria-current');
  if (done && doneText) say('m' + n, doneText);
}
function ago(iso) {
  if (!iso) return 'not synced yet';
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  return min < 1 ? 'synced just now' : min < 60 ? 'synced ' + min + ' min ago' : 'synced ' + new Date(iso).toLocaleString();
}
function el(tag, cls, text) { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }
function about(f) {
  return f.problem || [f.threads != null ? f.threads + ' threads, ' + f.open + ' open' : '', ago(f.at), f.summary && f.summary !== 'No changes' ? 'last: ' + f.summary : ''].filter(Boolean).join(' · ');
}
function fileRow(f, off) {
  const row = el('div', 'row'), what = el('div', 'grow'), actions = el('div', 'actions');
  what.append(el('span', 'name', f.name), el('small', '', about(f)));
  const sheet = el('a', 'button', 'Open sheet'); sheet.href = f.sheetUrl;
  const figma = el('a', 'button quiet', 'Figma'); figma.href = f.figmaUrl;
  [sheet, figma].forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', a.textContent + ': ' + f.name); });
  const remove = el('button', 'quiet', 'Remove'); remove.title = 'Stop recording this file. The sheet is kept.'; remove.setAttribute('aria-label', 'Remove: ' + f.name);
  remove.onclick = () => busy(remove, async () => { await api('/api/remove', { key: f.key }); say('m5', 'Stopped recording "' + f.name + '". Its sheet is kept.'); await refresh(); });
  actions.append(sheet, figma, remove);
  row.append(what, el('span', 'pill ' + (f.problem ? 'bad' : off ? '' : 'ok'), f.problem ? 'Needs attention' : off ? 'Off' : 'Recording'), actions);
  return row;
}
function view() {
  const settings = home && location.hash === '#settings';
  $('viewFiles').hidden = !home || settings; $('viewSettings').hidden = !settings; $('setup').hidden = home;
  $('navHome').hidden = $('addForm').hidden = !home; $('navSetup').hidden = home;
  $(settings ? 'nSettings' : 'nFiles').setAttribute('aria-current', 'page'); $(settings ? 'nFiles' : 'nSettings').removeAttribute('aria-current');
}
async function refresh() {
  const st = await api('/api/state');
  if (gone) return;
  $('down').hidden = true;
  $('ver').textContent = 'v' + st.version;
  home = !!(st.client && st.google && st.figma && st.files.length);
  view();
  step(1, st.client, false, 'Saved on this computer.');
  step(2, st.google, !st.client, 'Connected to Google.');
  step(3, st.figma, !st.client || !st.google, 'Connected to Figma. Token saved on this computer.');
  step(4, false, !st.client || !st.google || !st.figma);
  if (st.error) say(st.errorStep || 'm2', st.error, true);
  if (!home) return;
  const bad = st.files.filter((f) => f.problem).length, off = st.paused;
  if (!$('power').disabled) $('power').checked = !off;
  $('powerText').textContent = off ? 'DesignTrace is off' : 'DesignTrace is on';
  $('syncBtn').hidden = off;
  $('live').textContent = off ? 'Nothing is read from Figma or written to your sheets until you turn it on.' : st.syncing ? 'Syncing now…' : bad ? bad + ' file' + (bad > 1 ? 's need' : ' needs') + ' attention.' : 'Recording ' + st.files.length + ' Figma file' + (st.files.length > 1 ? 's' : '') + ' every ' + st.interval + ' minutes.';
  /* redraw only when something changed, so a keyboard user does not lose their place */
  const now = JSON.stringify([off, st.files.map((f) => [f.key, f.name, f.sheetUrl, f.figmaUrl, f.problem, about(f)])]);
  if (now !== shown) { shown = now; $('list').replaceChildren(...st.files.map((f) => fileRow(f, off))); }
  if (document.activeElement !== $('interval')) $('interval').value = st.interval;
  if (document.activeElement !== $('bucket')) $('bucket').value = st.bucket;
  $('loginRow').hidden = st.startAtLogin == null; $('login').checked = !!st.startAtLogin;
}
const saveClient = (b) => busy(b, async () => { const r = await api('/api/client', { json: $('client').value }); if (!r.error) $('client').value = ''; say('m1', r.error, true); await refresh(); });
const saveToken = (b) => busy(b, async () => { const r = await api('/api/token', { token: $('token').value }); $('token').value = ''; say('m3', r.error, true); await refresh(); });
const addFile = (b, input, msg) => busy(b, async () => {
  if (home && location.hash === '#settings') location.hash = '#files';
  adding = true; say(msg, 'Creating the sheet and reading the comments…');
  const r = await api('/api/add', { link: $(input).value });
  adding = false;
  if (r.error) return say(msg, r.error, true);
  $(input).value = ''; say(msg, ''); await refresh(); say('m5', 'Added "' + r.name + '": ' + r.summary + '.');
});
const syncNow = (b) => busy(b, async () => { say('m5', 'Syncing…'); const r = await api('/api/sync', {}); await refresh(); say('m5', r.error || 'Synced.', !!r.error); });
async function setting(change) { try { const r = await api('/api/settings', change); say('m6', r.error || 'Saved.', !!r.error); await refresh(); } catch (e) { $('down').hidden = gone; } }
const power = (b) => busy(b, async () => { await api('/api/settings', { paused: !b.checked }); say('m5', ''); await refresh(); });
const quitApp = (b) => busy(b, async () => {
  await api('/api/quit', {});
  gone = true;
  ['viewFiles', 'viewSettings', 'setup', 'navHome', 'navSetup', 'addForm', 'quitBtn'].forEach((id) => { $(id).hidden = true; }); $('gone').hidden = false;
});
async function disconnect(what) { try { await api('/api/disconnect', { what }); say(what === 'google' ? 'm2' : 'm3', ''); await refresh(); scrollTo(0, 0); } catch (e) { $('down').hidden = gone; } }
addEventListener('hashchange', () => { if (!gone) { view(); if (home) scrollTo(0, 0); } });
refresh().catch(() => { $('down').hidden = gone; });
setInterval(() => { if (!adding && !gone) refresh().catch(() => { $('down').hidden = gone; }); }, 4000);
</script></body></html>`;
