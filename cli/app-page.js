/**
 * The DesignTrace app screen: one page, plain HTML, no dependencies, dark.
 * First it is the set-up (four steps, once), then the list of Figma files with
 * their Google Sheets. The Mac app shows it in its own window; everywhere else
 * it opens in the browser.
 *
 * Colours, components and the logo come from theme.js (the design system). The
 * layout follows https://react-aria.adobe.com/. Only what this page alone
 * needs is styled here.
 *
 * The key in every link belongs to this one start of the app, so other
 * programs' web pages cannot drive it (cli/app.js checks it).
 */
const theme = require('./theme.js');
const steps = require('./setup-steps.js');

/** One set-up step: a header that opens and closes, also after it is done. */
const step = (n, title, body) => `
<section class="card step" id="s${n}"><h2><button type="button" class="fold" id="t${n}" aria-expanded="false" aria-controls="b${n}" onclick="fold(${n})"><span class="n pop${n}">${n}</span><span class="grow">${title}</span>${theme.chevron}</button></h2>
  <p class="msg" id="m${n}" role="status"></p>
  <div class="body" id="b${n}" hidden>${body}</div></section>`;

/** What was filled in stays locked until the person asks to change it. Nothing is lost by looking. */
const locked = (n, what, input) => `
  <div class="lock" id="lock${n}" hidden><span class="grow">${what} is saved on this computer.</span><button type="button" onclick="unlock(${n}, true)">Unlock to replace</button></div>
  <div id="in${n}">${input}<button type="button" class="cancel" id="cancel${n}" hidden onclick="unlock(${n}, false)">Keep the saved one</button></div>`;

module.exports = (key, native) => `<!doctype html>
<html lang="en"${native ? ' class="native"' : ''}><head><meta charset="utf-8"><title>DesignTrace</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(theme.icon(32, { small: true }))}">
<style>${theme.css}${steps.css}
  html { scrollbar-gutter: stable; }
  .skip { position: absolute; left: -9999px; } .skip:focus { left: 12px; top: 12px; z-index: 9; background: var(--yellow); color: var(--ink); padding: 8px 14px; border-radius: 99px; }
  header { height: 72px; display: grid; grid-template-columns: 1fr minmax(0, 480px) 1fr; align-items: center; gap: 20px; padding: 0 24px; position: sticky; top: 0; background: var(--shell); z-index: 4; }
  .brand { display: flex; align-items: center; gap: 10px; font: 800 20px/1 var(--display); letter-spacing: -.015em; } .brand small { font: 400 12px/1 var(--mono); letter-spacing: 0; color: var(--soft); }
  .top { grid-column: 3; display: flex; justify-content: flex-end; align-items: center; gap: 20px; font-size: 14px; } .top a { text-decoration: none; } .top a:hover { text-decoration: underline; }
  #addForm { grid-column: 2; grid-row: 1; display: flex; align-items: center; background: var(--field); border: 1px solid var(--line); border-radius: 99px; padding: 3px 4px 3px 16px; }
  #addForm:focus-within { outline: 2px solid var(--pink-text); outline-offset: 1px; } #addForm input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; padding: 6px 0; } #addForm button { padding: 6px 16px; }

  .frame { display: grid; grid-template-columns: 224px minmax(0, 1fr); }
  nav { padding: 14px 12px 24px 24px; position: sticky; top: 72px; align-self: start; }
  nav a { display: flex; align-items: center; gap: 12px; min-height: 40px; font-size: 14px; text-decoration: none; color: var(--soft); }
  nav a:hover { color: var(--text); } nav a .squiggle { visibility: hidden; } nav a[aria-current] { color: var(--text); font-weight: 600; } nav a[aria-current] .squiggle { visibility: visible; }
  main { background: var(--base); border-radius: 16px 0 0 0; min-height: calc(100vh - 72px); padding: 44px 40px 72px; position: relative; overflow: clip; }
  .page { max-width: 780px; position: relative; }

  .step { padding: 0; } .step h2 { margin: 0; } .fold { display: flex; width: 100%; align-items: center; gap: 14px; padding: 18px 24px; background: none; border-radius: 16px; font: 700 17px/1.4 var(--display); text-align: left; white-space: normal; } .fold:hover { background: #242424; }
  .fold[aria-expanded=true] .chev { transform: rotate(180deg); } .fold[aria-disabled=true] { color: var(--soft); cursor: default; } .step.locked .n { background: var(--raised); color: var(--soft); } .step.done .n { background: var(--ok-bg); color: var(--ok); border-color: var(--ok-bg); }
  .step > .msg { margin: 0; padding: 0 24px 18px 68px; } .step > .msg:empty { display: none; } .body { padding: 2px 24px 22px 68px; } .body ol { padding-left: 20px; margin: 6px 0 12px; font-size: 14px; } .body li { margin: 7px 0; }
  .body details.more { margin: 14px 0 0; font-size: 14px; } .more summary { cursor: pointer; color: var(--soft); } .more p { margin: 10px 0; }
  .lock { display: flex; gap: 12px; align-items: center; background: var(--field); border: 1px dashed var(--line); border-radius: 10px; padding: 10px 10px 10px 16px; font-size: 14px; margin: 14px 0 4px; } .paste { border-top: 1px solid var(--faint); padding-top: 16px; margin-top: 16px; } .cancel { margin-left: 8px; }
  .two { display: grid; grid-template-columns: minmax(0, 1fr) 250px; gap: 20px; align-items: start; } .file { font-size: 14px; margin: 0 0 6px; } .file input { padding: 0; } .native .file { display: none; }

  .actions { display: flex; gap: 8px; align-items: center; } .actions > button, .actions > a { padding: 7px 15px; }
  .menu { position: relative; } .menu summary { list-style: none; cursor: pointer; border-radius: 99px; padding: 7px 13px; background: var(--raised); font-weight: 600; font-size: 14px; line-height: 20px; } .menu summary::-webkit-details-marker { display: none; } .menu summary:hover { background: var(--hover); }
  .menu div { position: absolute; right: 0; top: 42px; z-index: 3; width: 290px; padding: 4px; border: 1px solid #444; border-radius: 10px; background: #2c2c2c; box-shadow: 0 10px 28px #0008; } .menu button { display: block; width: 100%; text-align: left; white-space: normal; background: none; border-radius: 8px; padding: 8px 12px; } .menu button:hover { background: #3d3d3d; } .menu small { font-weight: 400; }
  #list { overflow: visible; } #m5, #m6 { margin: 0 0 16px; }
  #down { background: var(--bad-bg); color: var(--bad); border-radius: 12px; padding: 12px 18px; margin: 0 0 20px; }

  @media (max-width: 1080px) { .party { opacity: .45; } }
  @media (max-width: 820px) {
    header { grid-template-columns: 1fr auto; height: auto; padding: 14px 20px; gap: 12px; } .top { grid-column: 2; } #addForm { grid-column: 1 / -1; grid-row: 2; }
    .frame { display: block; } nav { position: static; padding: 0 20px 8px; overflow-x: auto; } nav > div { display: flex; gap: 18px; } nav a { white-space: nowrap; }
    main { border-radius: 16px 16px 0 0; padding: 28px 20px 60px; } h1 { font-size: 34px; } .list > .row { flex-wrap: wrap; } .list .grow { flex-basis: 60%; } .body { padding-left: 24px; } .step > .msg { padding-left: 24px; } .two { grid-template-columns: minmax(0, 1fr); } .party { display: none; }
  }
</style></head><body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <div class="brand">${theme.icon(42)}<span>DesignTrace</span> <small id="ver"></small></div>
  <form id="addForm" hidden onsubmit="event.preventDefault(); addFile($('addBtn'), 'link1', 'm5')">
    <input id="link1" aria-label="Figma file link" placeholder="Paste a Figma file link to record it" autocomplete="off"><button class="main" id="addBtn">Add file</button></form>
  <div class="top"><a href="/guide" target="_blank" rel="noopener">Guide</a><a href="https://github.com/rdmdandy/DesignTrace#how-you-use-it" target="_blank" rel="noopener">Help</a>
    <button id="quitBtn" onclick="quitApp(this)" title="Stops DesignTrace completely. Open it again to turn it back on.">Quit</button></div>
</header>

<div class="frame">
<nav aria-label="Main"><div id="nav">
  <a href="#files" id="nFiles">${theme.squiggle}Figma files</a>
  <a href="#settings" id="nSettings">${theme.squiggle}Settings</a>
  <a href="#setup" id="nSetup">${theme.squiggle}Set-up steps</a>
</div></nav>

<main id="main" tabindex="-1">${theme.party()}<div class="page">
<p id="down" role="alert" hidden>DesignTrace is not answering. It may have been closed: open it again, and use the new page it opens.</p>

<div id="viewSetup" hidden>
<h1>Set up</h1>
<p class="lead" id="setupLead">Four steps, once. After that your Figma comments are recorded by themselves.</p>
${step(1, 'Connect Google: your own client', `
    <p class="hint">Google needs to know which app is asking. You create your own, so no outside company sits in between. About 10 minutes, once.</p>
    <div class="walk ext" id="walk">
      <fieldset class="who"><legend>Who will run DesignTrace?</legend>
        <label><input type="radio" name="who" value="ext" checked onchange="who(this.value)">Me, or people with different email addresses</label>
        <label><input type="radio" name="who" value="int" onchange="who(this.value)">Only people in my company's Google Workspace</label></fieldset>
      ${steps.googleSteps}
      <details class="more ext"><summary>Later: stop signing in again every 7 days</summary>${steps.PUBLISH}</details>
    </div>
    <div class="paste"><h3 style="font: 600 14.5px/1.4 inherit; margin: 0 0 6px">Give the JSON file to DesignTrace</h3>
    ${locked(1, 'Your Google client', `
      <p class="file"><label>Choose the file: <input type="file" id="clientFile" accept=".json,application/json" onchange="readClient(this)"></label></p>
      <textarea class="field" id="client" aria-label="Google client JSON" spellcheck="false" placeholder='Or open it in a text editor and paste all of it: {"installed":{"client_id":"…"}}'></textarea>
      <button class="main" id="saveClientBtn" onclick="saveClient(this)">Save</button>`)}</div>`)}
${step(2, 'Connect Google: allow access to Sheets', `
    <p class="hint">Google opens in your browser. You allow DesignTrace to see and edit <b>only the sheets and the folder it creates itself</b>. If Google says "hasn't verified this app", choose Continue or Advanced: the app is your own.</p>
    <a class="button main" id="signIn" target="_blank" rel="noopener" href="/google-start?k=${key}">Sign in with Google</a>
    <details class="more"><summary>Google says "Access blocked"?</summary>
      <p>Open <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Audience</a> in the same project. <b>"Only within its organisation":</b> press Make external. <b>"Has not completed verification" or "access_denied":</b> add your address under Test users. Then sign in again. The JSON stays the same.</p></details>`)}
${step(3, 'Connect Figma', `
    <div class="two"><div><ol>
      <li><a href="https://www.figma.com/files" target="_blank" rel="noopener">Open Figma</a> and click your name (top left), then <b>Settings &gt; Security &gt; Personal access tokens &gt; Generate new token</b>.</li>
      <li>Tick <b>only these three</b> and leave the rest empty:<br><code>file_comments:read</code> the comments<br><code>file_versions:read</code> version names (optional)<br><code>file_content:read</code> frame names (optional)</li>
      <li>Choose how long it lasts. When it ends, DesignTrace tells you and you make a new one here.</li>
      <li>Copy the token and paste it below. DesignTrace never changes your Figma file.</li>
    </ol></div>${steps.figmaPicture}</div>
    ${locked(3, 'Your Figma token', `
      <input class="field" id="token" type="password" autocomplete="off" aria-label="Figma token" placeholder="figd_…">
      <button class="main" onclick="saveToken(this)">Check and save</button>`)}`)}
${step(4, 'Your first Figma file', `
    <p class="hint">Paste the link of a Figma Design file. A Google Sheet is created for it and filled with its comments.</p>
    <input class="field" id="link0" aria-label="Figma file link" placeholder="https://www.figma.com/design/…" autocomplete="off">
    <button class="main" onclick="addFile(this, 'link0', 'm4')">Create the sheet</button>`)}
<p class="hint">What you fill in here stays on this computer. It is only sent to Google and Figma.</p>
</div>

<div id="viewFiles" hidden>
<h1>Figma files</h1>
<p class="lead">Every comment, reply and resolve, in the file's own Google Sheet.</p>
<div class="card row">
  <label class="switch grow"><input type="checkbox" role="switch" id="power" onchange="power(this)"><span><span class="big" id="powerText"></span><br><span class="hint" id="live"></span></span></label>
  <button id="syncBtn" onclick="syncNow(this)">Sync now</button>
</div>
<p class="msg" id="m5" role="status"></p>
<div class="card list" id="list"></div>
<p class="hint"><b>New to the sheet?</b> Its first tab, "Start here", shows what each tab is for and how to sort comments by function. An older sheet gets it with ⋯ &gt; Refresh the look.</p>
<p class="hint">To record another file, paste its link at the top. Off pauses recording; <b>Quit</b> stops DesignTrace completely. When you turn it on again it catches up on everything Figma still has.</p>
</div>

<div id="viewSettings" hidden>
<h1>Settings</h1>
<p class="lead">Your notes, functions and versions live in the Google Sheet.</p>
<p class="msg" id="m6" role="status"></p>
<div class="card list">
  <div class="row"><div class="grow"><span class="name">Google Drive folder</span><small id="folderText"></small></div>
    <div class="actions"><button id="folderMove" hidden onclick="folder(this, 'move')"></button><a class="button" id="folderOpen" hidden target="_blank" rel="noopener">Open folder</a><button id="folderNew" hidden onclick="folder(this, 'create')">Create folder</button>
      <details class="menu" id="folderMenu" hidden><summary aria-label="More about the folder">⋯</summary><div><button onclick="folder(this, 'forget')">Stop using this folder<br><small>New sheets go to My Drive again. The folder and its sheets stay as they are.</small></button></div></details></div></div>
  <div class="row"><label class="grow" for="interval"><span class="name">Check Figma</span><small id="checked"></small></label>
    <select id="interval" onchange="setting({ interval: this.value })"><option value="5">Every 5 minutes</option><option value="10">Every 10 minutes</option><option value="15">Every 15 minutes</option><option value="30">Every 30 minutes</option><option value="60">Every hour</option></select></div>
  <div class="row"><label class="grow" for="bucket"><span class="name">Group comments by</span><small>Week and hours add a "Bucket" column to the Inbox tab</small></label>
    <select id="bucket" onchange="setting({ bucket: this.value })"><option value="day">Day</option><option value="week">Week</option><option value="hour">Hour</option><option value="4h">4 hours</option></select></div>
  <div class="row" id="loginRow" hidden><label class="grow" for="login"><span class="name">Start when I log in</span><small>Off unless you turn it on</small></label>
    <span class="switch"><input type="checkbox" role="switch" id="login" onchange="setting({ startAtLogin: this.checked })"></span></div>
</div>
<h2>Connections</h2>
<div class="card list">
  <div class="row"><div class="grow"><span class="name">Google</span><small>Only the sheets and the folder DesignTrace created</small></div><span class="pill ok">Connected</span>
    <button onclick="go(2)">Sign in again</button></div>
  <div class="row"><div class="grow"><span class="name">Figma</span><small>Read only: comments, versions and frame names</small></div><span class="pill ok">Connected</span>
    <button onclick="go(3, true)">Change token</button></div>
</div>
<h2>Who needs what</h2>
<div class="card list">
  <div class="row"><div class="grow"><span class="name">To read the record</span><small>Nothing to install. Share the folder or the sheet with them in Google.</small></div></div>
  <div class="row"><div class="grow"><span class="name">To run DesignTrace too</span><small>They install it and use the same Google client file. While that client is in Testing, <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">add their address as a test user</a>. One person per Figma file is enough: two make two separate sheets.</small></div></div>
</div>
</div>

<div id="gone" hidden><h1>DesignTrace has quit</h1><p class="lead">Nothing is running now. Open DesignTrace again to turn it back on. You can close this page.</p></div>
</div></main></div>

<script>
const K = ${JSON.stringify(key)};
const $ = (id) => document.getElementById(id);
const DONE = { 1: 'Saved on this computer.', 2: 'Connected to Google.', 3: 'Connected to Figma.', 4: 'Your file is being recorded.' };
let adding = false, gone = false, home = false, shown = '', done = {}, open = {}, unlocked = {}, sure = false;
async function api(path, body) {
  const res = await fetch(path + '?k=' + K, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  return res.json();
}
function say(id, text, bad, link) {
  const m = $(id);
  if (m.dataset.said === (text || '') + (link || '')) return;
  m.dataset.said = (text || '') + (link || ''); m.textContent = text || ''; m.className = 'msg ' + (bad ? 'bad' : 'ok');
  if (link && link.startsWith('https://console.cloud.google.com/')) { const a = el('a', '', 'Open the page'); a.href = link; a.target = '_blank'; a.rel = 'noopener'; m.append(' ', a); }
}
async function busy(btn, fn) {
  btn.disabled = true;
  try { await fn(); $('down').hidden = true; } catch (e) { $('down').hidden = gone; }
  adding = false; btn.disabled = false;
}
function el(tag, cls, text) { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window: only the ticks are forgotten */ } } };

/* ---- set-up steps: every step can be opened again; what was filled in is locked until asked ---- */
const can = (n) => n === 1 || n === 3 || (n === 2 ? done[1] : done[1] && done[2] && done[3]);
function drawSteps() {
  const next = [1, 2, 3, 4].find((n) => !done[n] && can(n));
  for (const n of [1, 2, 3, 4]) {
    const s = $('s' + n), isOpen = can(n) && (open[n] == null ? n === next : open[n]);
    s.classList.toggle('done', !!done[n]); s.classList.toggle('locked', !can(n));
    s.querySelector('.n').textContent = done[n] ? '✓' : n;
    $('t' + n).setAttribute('aria-expanded', isOpen); $('t' + n).setAttribute('aria-disabled', !can(n)); $('b' + n).hidden = !isOpen;
    if (n === 1 || n === 3) { const shut = done[n] && !unlocked[n]; $('lock' + n).hidden = !shut; $('in' + n).hidden = !!shut; $('cancel' + n).hidden = !(done[n] && unlocked[n]); }
    if (done[n] && !$('m' + n).classList.contains('bad')) say('m' + n, DONE[n]);
    if (!done[n] && $('m' + n).textContent === DONE[n]) say('m' + n, '');
  }
  $('signIn').textContent = done[2] ? 'Sign in again' : 'Sign in with Google';
}
function fold(n) { if (!can(n)) return; open[n] = $('t' + n).getAttribute('aria-expanded') !== 'true'; drawSteps(); }
function unlock(n, yes) { unlocked[n] = yes; sure = false; $('saveClientBtn').textContent = 'Save'; say('m' + n, done[n] ? DONE[n] : ''); $(n === 1 ? 'client' : 'token').value = ''; $('clientFile').value = ''; drawSteps(); if (yes) $(n === 1 ? 'client' : 'token').focus(); else $('t' + n).focus(); }
function go(n, edit) { open = { 1: false, 2: false, 3: false, 4: false, [n]: true }; if (edit) unlocked[n] = true; location.hash = '#setup'; drawSteps(); setTimeout(() => $('t' + n).focus(), 50); }
function settle(n) { open[n] = null; unlocked[n] = false; }
function who(v) { $('walk').className = 'walk ' + v; store.set('who', v); document.querySelector('[name=who][value=' + v + ']').checked = true; }
const subs = () => [...document.querySelectorAll('.sub')];
function drawSubs() { const did = (store.get('subs') || '').split(','); subs().forEach((d) => d.classList.toggle('did', did.includes(d.dataset.sub))); }
function nextSub(btn) {
  const d = btn.closest('.sub'), did = new Set((store.get('subs') || '').split(',').filter(Boolean));
  did.add(d.dataset.sub); store.set('subs', [...did].join(',')); drawSubs(); d.classList.add('did'); d.open = false;
  const rest = subs().filter((x) => x.offsetParent), after = rest[rest.indexOf(d) + 1];
  if (after) { after.open = true; after.querySelector('summary').focus(); } else if (!$('in1').hidden) $('client').focus();
}
document.addEventListener('click', async (e) => {
  const c = e.target.closest('.copy');
  if (c) {
    try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Copied'; }
    catch (err) { getSelection().selectAllChildren(c.previousElementSibling); c.textContent = document.execCommand('copy') ? 'Copied' : 'Selected'; }
    setTimeout(() => { c.textContent = 'Copy'; }, 1500);
  }
  document.querySelectorAll('.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.menu[open]').forEach((m) => { m.open = false; m.querySelector('summary').focus(); }); });

/* ---- the list of files ---- */
function min(ms) { return Math.max(1, Math.round(ms / 60000)) + ' min'; }
function ago(iso) {
  if (!iso) return 'Not checked yet';
  const t = Date.now() - new Date(iso);
  return t < 45000 ? 'Checked just now' : t < 3600000 ? 'Checked ' + min(t) + ' ago' : 'Checked ' + new Date(iso).toLocaleString();
}
function next(st) { if (st.syncing) return 'Checking now…'; if (!st.nextAt) return ''; const t = new Date(st.nextAt) - Date.now(); return t < 30000 ? 'next check in a moment' : 'next check in ' + min(t); }
function about(f) {
  return f.problem ? f.problem + (f.okAt ? ' ' + ago(f.okAt).replace('Checked', 'Last worked') + '.' : '')
    : [f.threads != null ? f.threads + ' threads, ' + f.open + ' open' : '', ago(f.at), f.summary && f.summary !== 'No changes' ? 'last: ' + f.summary : ''].filter(Boolean).join(' · ');
}
function menuItem(title, text, run) { const b = el('button', '', title); b.append(document.createElement('br'), el('small', '', text)); b.onclick = () => { b.closest('.menu').open = false; busy(b, run); }; return b; }
function fileRow(f, off) {
  const row = el('div', 'row'), what = el('div', 'grow'), actions = el('div', 'actions');
  what.append(el('span', 'name', f.name), el('small', '', about(f)));
  const sheet = el('a', 'button main', 'Open sheet'); sheet.href = f.sheetUrl;
  const figma = el('a', 'button', 'Figma'); figma.href = f.figmaUrl;
  [sheet, figma].forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', a.textContent + ': ' + f.name); });
  const menu = el('details', 'menu'), sum = el('summary', '', '⋯'), box = el('div', ''); sum.setAttribute('aria-label', 'More: ' + f.name);
  box.append(
    menuItem('Refresh the look', 'Today\\'s widths, colours and hidden columns for this sheet. Replaces your own formatting of those. Never your text.', async () => {
      say('m5', 'Refreshing the look…'); const r = await api('/api/look', { key: f.key }); say('m5', r.error || 'Done. "' + f.name + '" has the new look and a "Start here" tab.', !!r.error, r.link); }),
    menuItem('Stop recording', 'Takes this file off the list. Its sheet is kept.', async () => { await api('/api/remove', { key: f.key }); say('m5', 'Stopped recording "' + f.name + '". Its sheet is kept.'); await refresh(); }));
  menu.append(sum, box); actions.append(sheet, figma, menu);
  row.append(what, el('span', 'pill ' + (f.problem ? 'bad' : off ? '' : 'ok'), f.problem ? 'Needs attention' : off ? 'Off' : 'Recording'), actions);
  return row;
}
function view() {
  const at = !home || location.hash === '#setup' || /^#s\\d$/.test(location.hash) ? 'Setup' : location.hash === '#settings' ? 'Settings' : 'Files';
  ['Setup', 'Settings', 'Files'].forEach((v) => { $('view' + v).hidden = v !== at; if (v === at) $('n' + v).setAttribute('aria-current', 'page'); else $('n' + v).removeAttribute('aria-current'); });
  $('nFiles').hidden = $('nSettings').hidden = $('addForm').hidden = !home;
  $('setupLead').textContent = home ? 'All done. Open any step to find its links again, or to replace what you filled in.' : 'Four steps, once. After that your Figma comments are recorded by themselves.';
}
async function refresh() {
  const st = await api('/api/state');
  if (gone) return;
  $('down').hidden = true;
  $('ver').textContent = 'v' + st.version;
  const was = JSON.stringify(done);
  done = { 1: st.client, 2: st.google, 3: st.figma, 4: st.files.length > 0 };
  home = done[1] && done[2] && done[3] && done[4];
  if (was !== JSON.stringify(done)) [1, 2, 3, 4].forEach((n) => { if (done[n] && !JSON.parse(was)[n]) { open[n] = null; if (n === 2) say('m2', DONE[2]); } });
  if (st.error) say(st.errorStep || 'm2', st.error, true);
  drawSteps(); view();
  if (!home) return;
  const bad = st.files.filter((f) => f.problem).length, off = st.paused, count = st.files.length;
  if (!$('power').disabled) $('power').checked = !off;
  $('powerText').textContent = off ? 'DesignTrace is off' : 'DesignTrace is on';
  $('syncBtn').hidden = off;
  $('live').textContent = off ? 'Nothing is read from Figma or written to your sheets until you turn it on.'
    : (bad ? bad + ' file' + (bad > 1 ? 's need' : ' needs') + ' attention' : 'Recording ' + count + ' Figma file' + (count > 1 ? 's' : '')) + (next(st) ? ', ' + next(st).toLowerCase() : '') + '.';
  const last = st.files.map((f) => f.at).filter(Boolean).sort().pop();
  $('checked').textContent = off ? 'DesignTrace is off' : [ago(last), next(st)].filter(Boolean).join(', ') + '.';
  /* redraw only when something changed and no menu is open, so nobody loses their place */
  const now = JSON.stringify([off, st.files.map((f) => [f.key, f.name, f.sheetUrl, f.figmaUrl, f.problem, about(f)])]);
  if (now !== shown && !$('list').querySelector('.menu[open]') && !$('list').contains(document.activeElement)) { shown = now; $('list').replaceChildren(...st.files.map((f) => fileRow(f, off))); }
  else if (now !== shown) st.files.forEach((f, i) => { const s = $('list').querySelectorAll('.row .grow > small')[i]; if (s) s.textContent = about(f); });
  $('folderText').textContent = st.folder ? '"' + st.folder.name + '". New sheets go in here. Share the folder once and your team can read them all.' : 'New sheets go to My Drive. Create one folder for them, and share it once with your team.';
  $('folderNew').hidden = !!st.folder; $('folderOpen').hidden = $('folderMenu').hidden = !st.folder; if (st.folder) $('folderOpen').href = st.folder.url;
  $('folderMove').hidden = !st.toMove; $('folderMove').textContent = 'Move ' + st.toMove + ' sheet' + (st.toMove > 1 ? 's' : '') + ' here';
  if (document.activeElement !== $('interval')) $('interval').value = st.interval;
  if (document.activeElement !== $('bucket')) $('bucket').value = st.bucket;
  $('loginRow').hidden = st.startAtLogin == null; $('login').checked = !!st.startAtLogin;
}
const readClient = async (input) => { if (input.files[0]) { $('client').value = await input.files[0].text(); saveClient($('saveClientBtn')); } };
const saveClient = (b) => busy(b, async () => {
  const r = await api('/api/client', { json: $('client').value, sure });
  if (done[1] && !unlocked[1]) return refresh();      /* cancelled while waiting for the answer */
  if (r.confirm) { sure = true; b.textContent = 'Replace anyway'; return say('m1', r.confirm, true); }
  sure = false; b.textContent = 'Save'; if (r.error) return say('m1', r.error, true);
  $('client').value = ''; $('clientFile').value = ''; settle(1); say('m1', DONE[1]); await refresh();
});
const saveToken = (b) => busy(b, async () => { const r = await api('/api/token', { token: $('token').value }); $('token').value = ''; if (r.error) return say('m3', r.error, true); settle(3); say('m3', DONE[3]); await refresh(); });
const addFile = (b, input, msg) => busy(b, async () => {
  if (home && location.hash === '#settings') location.hash = '#files';
  adding = true; say(msg, 'Creating the sheet and reading the comments…');
  const r = await api('/api/add', { link: $(input).value });
  adding = false;
  if (r.error) return say(msg, r.error, true);
  $(input).value = ''; say(msg, ''); location.hash = '#files'; await refresh(); say('m5', 'Added "' + r.name + '": ' + r.summary + '.' + (r.notice ? ' ' + r.notice : ''), !!r.notice);
});
const syncNow = (b) => busy(b, async () => { say('m5', 'Checking…'); const r = await api('/api/sync', {}); await refresh(); say('m5', r.error || 'Checked.', !!r.error); });
const folder = (b, what) => busy(b, async () => {
  $('folderMenu').open = false; say('m6', what === 'forget' ? '' : 'Asking Google Drive…');
  const r = await api('/api/folder', { what }); await refresh();
  say('m6', r.error || { create: 'Folder made. Open it to share it with your team.', move: 'Moved. The links to the sheets stay the same.', forget: 'New sheets go to My Drive again.' }[what], !!r.error, r.link);
});
async function setting(change) { try { const r = await api('/api/settings', change); say('m6', r.error || 'Saved.', !!r.error); await refresh(); } catch (e) { $('down').hidden = gone; } }
const power = (b) => busy(b, async () => { await api('/api/settings', { paused: !b.checked }); say('m5', ''); await refresh(); });
const quitApp = (b) => busy(b, async () => {
  await api('/api/quit', {});
  gone = true;
  ['viewFiles', 'viewSettings', 'viewSetup', 'nav', 'addForm', 'quitBtn'].forEach((id) => { $(id).hidden = true; }); $('gone').hidden = false;
});
addEventListener('hashchange', () => { if (!gone) { view(); if (location.hash !== '#main') scrollTo(0, 0); } });
who(store.get('who') === 'int' ? 'int' : 'ext'); drawSubs();
{ const first = subs().find((d) => d.offsetParent !== undefined && !d.classList.contains('did') && !d.classList.contains($('walk').classList.contains('ext') ? 'int' : 'ext')); if (first) first.open = true; }
refresh().catch(() => { $('down').hidden = gone; });
setInterval(() => { if (!adding && !gone) refresh().catch(() => { $('down').hidden = gone; }); }, 4000);
</script></body></html>`;
