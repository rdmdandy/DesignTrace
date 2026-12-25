/**
 * The set-up page shown in your browser by `node cli/designtrace.js`.
 * It is served from your own computer (127.0.0.1) and talks only to the bot.
 */
module.exports = (key) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>DesignTrace set-up</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light dark; --line: #8884; --ok: #1a7f37; --bad: #b3261e; --accent: #0b57d0; }
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 680px; margin: 40px auto; padding: 0 20px; }
  h1 { font-size: 26px; margin-bottom: 4px; } .sub { opacity: .7; margin-top: 0; }
  section { border: 1px solid var(--line); border-radius: 12px; padding: 18px 20px; margin: 16px 0; }
  section.locked { opacity: .45; pointer-events: none; }
  h2 { font-size: 18px; margin: 0 0 6px; display: flex; gap: 10px; align-items: center; }
  .n { width: 26px; height: 26px; border-radius: 50%; border: 1px solid var(--line); display: inline-grid; place-items: center; font-size: 14px; }
  section.done .n { background: var(--ok); color: #fff; border-color: var(--ok); }
  input, textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 9px 10px; border: 1px solid var(--line); border-radius: 8px; background: transparent; color: inherit; margin: 6px 0; }
  textarea { height: 90px; font: 13px ui-monospace, monospace; }
  button, a.button { font: inherit; padding: 9px 16px; border-radius: 8px; border: 0; background: var(--accent); color: #fff; cursor: pointer; text-decoration: none; display: inline-block; }
  button[disabled] { opacity: .5; cursor: wait; }
  .msg { margin: 8px 0 0; font-size: 14px; } .msg.bad { color: var(--bad); } .msg.ok { color: var(--ok); }
  small, .hint { font-size: 14px; opacity: .75; } ol { padding-left: 20px; margin: 6px 0; } li { margin: 3px 0; }
  ul.files { list-style: none; padding: 0; } ul.files li { padding: 8px 0; border-top: 1px solid var(--line); }
  code { font-size: 13px; }
</style></head><body>
<h1>DesignTrace set-up</h1>
<p class="sub">Four steps, once. After that your Figma comments are recorded by themselves.
This page runs on your own computer. Nothing you type here leaves it, except to Google and Figma.</p>

<section id="s1"><h2><span class="n">1</span>Your Google client</h2>
  <div class="body">
    <p class="hint">Google needs to know which app is asking. You create your own, so no outside company sits in between. This takes about 10 minutes, once. A whole company can share one.</p>
    <ol>
      <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> and create a project (any name).</li>
      <li>Enable the <a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com" target="_blank" rel="noopener">Google Sheets API</a> for it.</li>
      <li>In <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform</a>, fill in the app name and your email. Choose <b>Internal</b> if your company uses Google Workspace, otherwise <b>External</b> and then <b>Publish app</b>.</li>
      <li>Under <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a>, create a client of type <b>Desktop app</b> and download its JSON file.</li>
      <li>Open that file in a text editor and paste all of it here:</li>
    </ol>
    <textarea id="client" placeholder='{"installed":{"client_id":"…"}}'></textarea>
    <button onclick="saveClient(this)">Save</button>
  </div><p class="msg" id="m1"></p></section>

<section id="s2"><h2><span class="n">2</span>Allow access to Google Sheets</h2>
  <div class="body">
    <p class="hint">You will be asked to let this app see and edit <b>only the sheets it creates itself</b>. It cannot open anything else in your Drive.</p>
    <a class="button" href="/google-start?k=${key}">Sign in with Google</a>
  </div><p class="msg" id="m2"></p></section>

<section id="s3"><h2><span class="n">3</span>Your Figma token</h2>
  <div class="body">
    <p class="hint">In Figma: <b>Settings &gt; Security &gt; Personal access tokens &gt; Generate new token</b>. Tick <b>File comments: Read</b>. Optional: <b>File versions: Read</b> and <b>File content: Read</b>. DesignTrace only reads; it never changes your Figma file.</p>
    <input id="token" type="password" autocomplete="off" placeholder="figd_…">
    <button onclick="saveToken(this)">Check and save</button>
  </div><p class="msg" id="m3"></p></section>

<section id="s4"><h2><span class="n">4</span>The Figma file to record</h2>
  <div class="body">
    <p class="hint">Paste the link of a Figma Design file. A new Google Sheet is created for it and filled with the comments.</p>
    <input id="link" placeholder="https://www.figma.com/design/…">
    <button onclick="addFile(this)">Create the sheet</button>
  </div><p class="msg" id="m4"></p>
  <ul class="files" id="files"></ul></section>

<section id="s5" class="locked"><h2><span class="n">✓</span>Done</h2>
  <p>Leave the terminal window open: it checks Figma every <span id="every">10</span> minutes. If you close it, nothing is lost. Start it again and it catches up.</p>
  <button onclick="finish(this)">Start syncing</button><p class="msg" id="m5"></p></section>

<script>
const K = ${JSON.stringify(key)};
const $ = (id) => document.getElementById(id);
async function api(path, body) {
  const res = await fetch(path + '?k=' + K, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  return res.json();
}
function say(id, text, bad) { const m = $(id); m.textContent = text || ''; m.className = 'msg ' + (bad ? 'bad' : 'ok'); }
async function busy(btn, fn) { btn.disabled = true; try { await fn(); } catch (e) { alertLine(e); } btn.disabled = false; }
function alertLine(e) { say('m4', 'The set-up program is not answering. Is the terminal window still open?', true); }
function step(id, done, locked, doneText) {
  const s = $(id); s.classList.toggle('done', done); s.classList.toggle('locked', locked);
  s.querySelector('.body').style.display = done && id !== 's4' ? 'none' : '';
  if (done && doneText) say('m' + id.slice(1), doneText);
}
async function refresh() {
  const st = await api('/api/state');
  step('s1', st.client, false, 'Saved.');
  step('s2', st.google, !st.client, 'Signed in.');
  step('s3', st.figma, !st.google, 'Token saved on this computer.');
  step('s4', st.files.length > 0, !st.figma);
  $('s5').classList.toggle('locked', !st.files.length);
  $('every').textContent = st.interval;
  $('files').innerHTML = '';
  st.files.forEach((f) => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = f.sheetUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open the sheet';
    li.append(f.name + ' — ', a); $('files').append(li);
  });
  if (st.error) say(st.errorStep || 'm2', st.error, true);
}
const saveClient = (b) => busy(b, async () => { const r = await api('/api/client', { json: $('client').value }); say('m1', r.error, true); await refresh(); });
const saveToken = (b) => busy(b, async () => { const r = await api('/api/token', { token: $('token').value }); $('token').value = ''; say('m3', r.error, true); await refresh(); });
const addFile = (b) => busy(b, async () => {
  say('m4', 'Creating the sheet and reading the comments…');
  const r = await api('/api/add', { link: $('link').value });
  if (r.error) return say('m4', r.error, true);
  $('link').value = ''; await refresh(); say('m4', 'Done: ' + r.summary + '.');
});
const finish = (b) => busy(b, async () => { await api('/api/done', {}); say('m5', 'Syncing has started. You can close this tab.'); });
refresh();
</script></body></html>`;
