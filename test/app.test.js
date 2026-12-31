/**
 * The mini app (0.3): the engine behind the Mac app and `node cli/designtrace.js`.
 * One screen, background syncing, settings, start at login. Google and Figma are
 * simulated (sample/fake-world.js); the server and the loop are the real code.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const dt = require('../cli/designtrace.js');
const { startApp, DEFAULT_PORT } = require('../cli/app.js');
const { autostart, macAutostart, winAutostart } = require('../cli/autostart.js');
const page = require('../cli/app-page.js');
const scenario = require('../sample/scenario.js');
const { CLIENT, LINK, fakeWorld, freshConfig, browser } = require('../sample/fake-world.js');

async function connect(w, b) {
  await b.post('/api/client', { json: JSON.stringify(CLIENT) });
  const ask = new URL((await b.get('/google-start')).headers.get('location'));
  w.codes['code-1'] = { challenge: ask.searchParams.get('code_challenge'), redirect: ask.searchParams.get('redirect_uri') };
  const back = await fetch(ask.searchParams.get('redirect_uri') + '/?code=code-1&state=' + ask.searchParams.get('state'), { redirect: 'manual' });
  await b.post('/api/token', { token: 'figd_good' });
  return back;
}

test('app: set up once, then it records in the background and the screen shows it', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const lines = [];
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true, log: (l) => lines.push(l) });
  t.after(() => app.close());
  const b = browser(app.url);
  assert.ok(!lines.length);
  let st = await b.state();
  assert.deepEqual(lines, ['The screen is open.'], 'the Mac check waits for this line');
  assert.deepEqual([st.client, st.google, st.figma, st.files.length, st.native, st.startAtLogin], [false, false, false, 0, false, null]);

  const back = await connect(w, b);
  assert.equal(back.headers.get('location'), '/?k=' + b.key, 'in a browser, Google sign-in comes back to the screen');
  const added = await b.post('/api/add', { link: LINK });
  assert.equal(added.summary, '4 new comments');

  st = await b.state();
  assert.equal(st.files.length, 1);
  const f = st.files[0];
  assert.equal(f.name, 'Checkout redesign');
  assert.equal(f.figmaUrl, 'https://www.figma.com/design/' + scenario.FILE_KEY + '/Checkout-redesign', 'the link back to Figma, without the node part');
  assert.match(f.sheetUrl, /^https:\/\/docs\.google\.com\/spreadsheets\/d\/sheet1/);
  assert.deepEqual([f.threads, f.open, f.problem], [4, 4, '']);
  assert.ok(f.at, 'when it was last synced');

  /* the 2:30pm comments arrive in Figma; the next round picks them up */
  w.figma = scenario.syncs[1].figma;
  assert.deepEqual(await b.post('/api/sync', {}), {});
  st = await b.state();
  assert.equal(st.files[0].summary, '1 new comment, 3 new replies, 2 resolved, 1 edited');
  assert.deepEqual([st.files[0].threads, st.files[0].open], [5, 3]);
  assert.ok(lines.some((l) => /Checkout redesign: 1 new comment/.test(l)));

  /* Figma goes away: the screen says so, the sheet keeps what it has, and it recovers */
  w.figmaFail = 500;
  await b.post('/api/sync', {});
  st = await b.state();
  assert.ok(st.files[0].problem, 'the problem is shown');
  assert.equal(st.files[0].threads, 5, 'the last known counts stay');
  w.figmaFail = 0;
  await b.post('/api/sync', {});
  assert.equal((await b.state()).files[0].problem, '');

});

test('app: settings, remove a file, sign in again', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  const id = cfg.settings.files[0].sheetId;

  assert.match((await b.post('/api/settings', { interval: 1 })).error, /5, 10, 15, 30 or 60/);
  await b.post('/api/settings', { interval: 30 });
  assert.equal(cfg.settings.interval, 30);
  assert.equal(w.cell(id, 'Inbox', 2, 2), '2026-03-04 Wed');
  await b.post('/api/settings', { bucket: 'week' });
  await b.post('/api/sync', {});
  assert.equal((await b.state()).bucket, 'week');
  assert.equal(w.cell(id, 'Inbox', 2, 2), '2026-W10', 'grouping by week reaches the sheet');
  assert.match((await b.post('/api/settings', { startAtLogin: true })).error, /runs as an app/);

  await b.post('/api/disconnect', { what: 'google' });
  let st = await b.state();
  assert.deepEqual([st.client, st.google, st.figma], [true, false, true]);
  await b.post('/api/sync', {});
  assert.equal(w.body(id, 'Inbox').length, 4, 'nothing is touched while signed out');

  await b.post('/api/remove', { key: scenario.FILE_KEY });
  st = await b.state();
  assert.equal(st.files.length, 0);
  assert.ok(w.books[id], 'the sheet itself is kept');
});

test('app: the menu-bar icon can ask without a key only whether it is alive', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, loop: false, native: true, key: 'k'.repeat(30) });
  t.after(() => app.close());
  const b = browser(app.url);
  assert.equal(b.key, 'k'.repeat(30));
  const health = await (await fetch(b.base.origin + '/api/health')).json();
  assert.deepEqual(Object.keys(health).sort(), ['app', 'ok', 'version']);
  assert.equal(health.app, 'designtrace');
  assert.equal((await fetch(b.base.origin + '/api/state')).status, 403);

  /* in the Mac app, Google sign-in happens in the normal browser and ends on a plain page */
  const back = await connect(w, b);
  assert.equal(back.headers.get('location'), '/signed-in');
  const done = await (await fetch(b.base.origin + '/signed-in')).text();
  assert.match(done, /Signed in/);
  assert.ok(!done.includes(b.key), 'the page shown in the normal browser does not carry the key');
  assert.equal((await b.state()).native, true);

  /* a cancelled sign-in: the menu-bar icon looking at the state does not swallow the message */
  const ask = new URL((await b.get('/google-start')).headers.get('location'));
  await fetch(b.base.origin + '/?state=' + ask.searchParams.get('state') + '&error=access_denied', { redirect: 'manual' });
  assert.match((await (await b.get('/api/state?peek=1')).json()).error, /cancelled/);
  assert.match((await b.state()).error, /cancelled/);
  assert.equal((await b.state()).error, null, 'shown once');
});

test('app: only one at a time on this computer', async (t) => {
  const w = fakeWorld();
  const first = await startApp(freshConfig(), dt.engine, { fetchImpl: w.fetch, port: 0, loop: false });
  t.after(() => first.close());
  await assert.rejects(startApp(freshConfig(), dt.engine, { fetchImpl: w.fetch, port: first.port, loop: false }), /already running/);
  await first.close();
  assert.ok(DEFAULT_PORT > 1024 && DEFAULT_PORT < 65536);
});

test('app: start at login is a single file that can be turned off again', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-agents-'));
  const a = macAutostart('/Applications/Design & Trace.app', dir);
  assert.equal(a.enabled(), false);
  a.set(true);
  assert.deepEqual(fs.readdirSync(dir), ['io.github.rdmdandy.designtrace.plist']);
  const plist = fs.readFileSync(a.file, 'utf8');
  assert.match(plist, /<string>\/Applications\/Design &amp; Trace\.app<\/string>/);
  assert.match(plist, /<string>--hidden<\/string>/);
  assert.match(plist, /<key>RunAtLoad<\/key><true\/>/);
  assert.equal(a.enabled(), true);

  /* the app was moved: the login item follows it */
  const moved = macAutostart('/Users/someone/Applications/DesignTrace.app', dir);
  moved.refresh();
  assert.match(fs.readFileSync(a.file, 'utf8'), /\/Users\/someone\/Applications\/DesignTrace\.app/);
  a.set(false);
  assert.deepEqual(fs.readdirSync(dir), []);
  a.set(false);

  /* opened straight from the download: macOS runs a temporary copy, so do not point the login item at it */
  const temp = macAutostart('/private/var/folders/x/T/AppTranslocation/ABC/d/DesignTrace.app', dir);
  assert.throws(() => temp.set(true), /Applications folder/);
  assert.throws(() => macAutostart('/Volumes/DesignTrace/DesignTrace.app', dir).set(true), /Applications folder/);
  assert.deepEqual(fs.readdirSync(dir), []);

  assert.equal(autostart({}, 'darwin'), null, 'only offered inside the Mac app');

  /* Windows: one small file in the Startup folder, same idea */
  const startup = fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-startup-'));
  const win = winAutostart('C:\\Tools 100%\\DesignTrace\\DesignTrace.exe', startup);
  assert.equal(win.enabled(), false);
  win.set(true);
  assert.deepEqual(fs.readdirSync(startup), ['DesignTrace.cmd']);
  const cmd = fs.readFileSync(win.file, 'utf8');
  assert.match(cmd, /start "" "C:\\Tools 100%%\\DesignTrace\\DesignTrace\.exe" --hidden/);
  assert.ok(!/reg add|schtasks|sc create|powershell/i.test(cmd), 'no registry entry, scheduled task, service or script');
  winAutostart('D:\\Moved\\DesignTrace.exe', startup).refresh();
  assert.match(fs.readFileSync(win.file, 'utf8'), /D:\\Moved\\DesignTrace\.exe/);
  win.set(false);
  assert.deepEqual(fs.readdirSync(startup), []);
  assert.ok(autostart({ DESIGNTRACE_APP_PATH: 'C:\\x\\DesignTrace.exe', DESIGNTRACE_STARTUP_FOLDER: startup }, 'win32'), 'offered when started by DesignTrace.exe');
  assert.equal(autostart({}, 'win32'), null);

  /* and through the screen */
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, loop: false, autostart: a });
  t.after(() => app.close());
  const b = browser(app.url);
  assert.equal((await b.state()).startAtLogin, false);
  assert.deepEqual(await b.post('/api/settings', { startAtLogin: true }), {});
  assert.equal((await b.state()).startAtLogin, true);
  await b.post('/api/settings', { startAtLogin: false });
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('app screen: the script in the page is valid and nothing in it is filled in from data', () => {
  const html = page('a'.repeat(36));
  assert.ok(!html.includes('class="native"') && page('a'.repeat(36), true).includes('class="native"'), 'the app window hides what only a browser can do');
  const ids = new Set([...html.matchAll(/ id="(\w+)"/g)].map((m) => m[1]));
  [...html.matchAll(/\$\('(\w+)'\)/g)].forEach((m) => assert.ok(ids.has(m[1]), 'the script uses #' + m[1] + ', so it must be on the page'));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new vm.Script(scripts[0]));
  assert.ok(!/innerHTML\s*=\s*[^';]*\b(f|st|r)\./.test(scripts[0]), 'file names and messages go in as text, never as HTML');
  assert.ok(!/https?:\/\/(?!console\.cloud\.google\.com|www\.figma\.com|github\.com\/rdmdandy\/DesignTrace(?:#|[<\"]|\/blob\/main\/PRIVACY\.md[<\"]))[a-z]/.test(html.replace(/http:\/\/(127\.0\.0\.1|www\.w3\.org\/2000\/svg)/g, '')), 'no outside addresses except the Google console links, the Figma links and the help, home and privacy page of this project');
});

test('app: off means off, on catches up, and Quit from the screen stops the whole app', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  let quits = 0;
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true, onQuit: () => { quits++; } });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  assert.equal((await b.state()).paused, false);

  await b.post('/api/settings', { paused: true });
  assert.equal((await b.state()).paused, true);
  assert.equal(cfg.settings.paused, true, 'it stays off after a restart, until the person turns it on');
  w.figma = scenario.syncs[1].figma;
  w.calls.length = 0;
  await app.syncNow();                                   /* what the timer would do */
  assert.match((await b.post('/api/sync', {})).error, /Recording is off/);
  assert.deepEqual(w.calls, [], 'while off: not one request to Figma or Google');
  assert.equal((await b.state()).files[0].threads, 4);

  await b.post('/api/settings', { paused: false });
  await app.syncNow();
  const st = await b.state();
  assert.equal(st.paused, false);
  assert.equal(st.files[0].threads, 5, 'turned on again: it caught up');

  assert.deepEqual(await b.post('/api/quit', {}), {});
  await app.done;
  assert.equal(quits, 1);
});

test('app: one Drive folder for the sheets; new ones go in, older ones move when asked', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  const first = cfg.settings.files[0].sheetId;
  assert.equal((await b.state()).folder, null);

  w.driveOff = true;
  const refused = await b.post('/api/folder', { what: 'create' });
  assert.match(refused.error, /not switched on/);
  assert.match(refused.link, /^https:\/\/console\.cloud\.google\.com\/apis\/library\/drive/);
  w.driveOff = false;
  assert.deepEqual(await b.post('/api/folder', { what: 'create' }), {});
  let st = await b.state();
  assert.equal(st.folder.name, 'DesignTrace');
  assert.equal(st.toMove, 1);
  assert.equal(w.books[first].parents, undefined, 'nothing moves until asked');

  await b.post('/api/folder', { what: 'move' });
  assert.deepEqual(w.books[first].parents, [st.folder.id]);
  assert.equal((await b.state()).toMove, 0);
  w.figma = scenario.syncs[1].figma;
  await b.post('/api/sync', {});
  assert.equal((await b.state()).files[0].threads, 5, 'a moved sheet keeps recording');

  const second = await b.post('/api/add', { link: 'https://www.figma.com/design/Second000Key/Profile' });
  assert.deepEqual([w.books[second.sheetId].parents, second.notice], [[st.folder.id], '']);
  w.folders[st.folder.id].trashed = true;
  const third = await b.post('/api/add', { link: 'https://www.figma.com/design/Third0000Key/Search' });
  assert.match(third.notice, /in My Drive, not in the folder/);
  assert.ok(third.summary, 'a missing folder never stops a file from being recorded');
  await b.post('/api/folder', { what: 'forget' });
  assert.equal((await b.state()).folder, null);
  assert.ok(w.folders[st.folder.id], 'the folder itself is kept');
});

test('app: "Refresh the look" changes looks, never a value', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  const book = w.books[cfg.settings.files[0].sheetId];
  /* as an older version left it */
  delete book.tabs['Start here'];
  delete book.tabs.Inbox.groups;
  w.type(book.id, 'Inbox', 2, 9, 'Because of the test on Monday');
  const before = JSON.stringify(book.tabs, (k, v) => (k === 'groups' ? undefined : v));
  w.requests.length = 0;
  assert.deepEqual(await b.post('/api/look', { key: scenario.FILE_KEY }), {});
  assert.ok(book.tabs['Start here'].cells.length > 10);
  assert.ok(book.tabs.Inbox.groups);
  const { 'Start here': start, ...rest } = book.tabs;
  assert.equal(JSON.stringify(rest, (k, v) => (k === 'groups' ? undefined : v)), before);
  const kinds = new Set(w.requests.map((r) => Object.keys(r)[0]));
  assert.deepEqual([...kinds].filter((k) => /delete|update(Cells|Filter)|BasicFilter|Protected/i.test(k)), [], 'filters and protection stay as the person left them');
  assert.deepEqual(await b.post('/api/look', { key: scenario.FILE_KEY }), {}, 'pressing it twice is fine');
  assert.match((await b.post('/api/look', { key: 'nope' })).error, /not in the list/);
});

test('app: replacing the Google client asks first when it would cut off the sheets', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  assert.deepEqual(await b.post('/api/client', { json: JSON.stringify(CLIENT) }), {}, 'the same client again changes nothing');
  assert.equal((await b.state()).google, true);

  const other = JSON.stringify({ installed: { ...CLIENT.installed, client_id: '99999-other.apps.example' } });
  assert.match((await b.post('/api/client', { json: other })).confirm, /another Google project/);
  assert.equal(cfg.googleClient.installed ? cfg.googleClient.installed.client_id : cfg.googleClient.client_id, CLIENT.installed.client_id, 'nothing saved yet');
  assert.equal((await b.state()).google, true, 'and nothing disconnected');
  assert.deepEqual(await b.post('/api/client', { json: other, sure: true }), {});
  assert.equal((await b.state()).google, false, 'a new client needs a new sign-in');
});

test('app: it says when it checks next; many files are checked slowly, "Sync now" is not', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  assert.equal(cfg.settings.interval, 5);
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true, pause: 60000 });
  t.after(() => app.close());
  const b = browser(app.url);
  assert.equal((await b.state()).nextAt, null, 'not before set-up is finished');
  await connect(w, b);
  for (const k of ['One00000Key', 'Two00000Key', 'Three000Key']) await b.post('/api/add', { link: 'https://www.figma.com/design/' + k + '/' + k });
  const wait = new Date((await b.state()).nextAt) - Date.now();
  assert.ok(wait > 4 * 60000 && wait <= 5 * 60000);

  w.calls.length = 0;
  const round = app.syncNow(true);                       /* what the timer does: it stops for breath after the first file */
  while (!w.calls.length || (await b.state()).files.filter((f) => f.summary === 'No changes').length < 1) await new Promise((r) => setTimeout(r, 10));
  assert.equal(new Set(w.calls.filter((c) => /comments/.test(c))).size, 1);
  await b.post('/api/sync', {});                         /* a person asks: no waiting */
  await round;
  assert.equal(new Set(w.calls.filter((c) => /comments/.test(c))).size, 3);
});

test('app screen: finished steps open again, and what was filled in is locked until asked', () => {
  const html = page('a'.repeat(36));
  for (const n of [1, 2, 3, 4]) assert.match(html, new RegExp('id="t' + n + '" aria-expanded="false" aria-controls="b' + n + '"'));
  assert.equal((html.match(/Unlock to replace/g) || []).length, 2, 'the Google client and the Figma token');
  for (const scope of ['file_comments:read', 'file_versions:read', 'file_content:read']) assert.ok(html.includes('<code>' + scope + '</code>'));
  assert.match(html, /auth\/audience/);
  assert.match(html, /drive\.googleapis\.com/);
});

test('app: two comments filed under one part and one under another: a tree comes out; tabs may be renamed, columns not moved', async (t) => {
  const w = fakeWorld(), cfg = freshConfig();
  const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
  t.after(() => app.close());
  const b = browser(app.url);
  await connect(w, b);
  await b.post('/api/add', { link: LINK });
  const book = w.books[cfg.settings.files[0].sheetId], names = () => w.body(book.id, book.tabs['Product map'] ? 'Product map' : 'Functions').map((r) => [r[0], r[6]]);
  w.type(book.id, 'Inbox', 2, 6, 'Function A / A-b');
  w.type(book.id, 'Inbox', 3, 6, 'Function A / A-b');
  await b.post('/api/sync', {});
  assert.deepEqual(names(), [['Function A', '0'], ['Function A / A-b', '2']]);
  w.type(book.id, 'Functions', 3, 5, 'my note');
  w.type(book.id, 'Inbox', 4, 6, 'Function A/A-a');
  await b.post('/api/sync', {});
  assert.deepEqual(names(), [['Function A', '0'], ['Function A / A-a', '1'], ['Function A / A-b', '2']], 'the new part goes to its place in the tree');
  assert.equal(w.cell(book.id, 'Functions', 4, 5), 'my note', 'and a note stays with its row');

  /* a person's own order is left alone */
  const c = book.tabs.Functions.cells;
  [c[1], c[3]] = [c[3], c[1]];
  w.type(book.id, 'Inbox', 5, 6, 'Another');
  await b.post('/api/sync', {});
  assert.deepEqual(names().map((r) => r[0]), ['Function A / A-b', 'Function A / A-a', 'Function A', 'Another']);

  /* renamed tabs are still the same tabs */
  const rename = (from, to) => { book.tabs[to] = { ...book.tabs[from], title: to }; delete book.tabs[from]; };
  rename('Inbox', "Team's feedback");
  rename('Functions', 'Product map');
  w.figma = scenario.syncs[1].figma;
  await b.post('/api/sync', {});
  assert.equal((await b.state()).files[0].problem, '');
  assert.deepEqual([book.tabs.Inbox, book.tabs.Functions], [undefined, undefined], 'no second, empty tab');
  assert.equal(w.body(book.id, "Team's feedback").length, 5);
  assert.ok(w.requests.some((r) => r.setDataValidation && /'Product map'!A2:A/.test(JSON.stringify(r))), 'the list points at the renamed tab');

  /* a column in between: stop, say what to undo, write nothing */
  const inbox = book.tabs["Team's feedback"];
  inbox.cells.forEach((r) => r && r.splice(3, 0, ''));
  const before = JSON.stringify(book.tabs);
  await b.post('/api/sync', {});
  assert.match((await b.state()).files[0].problem, /A column was added, moved or deleted in the tab "Inbox".*"Author" should be column 4 and is now column 5/);
  assert.equal(JSON.stringify(book.tabs), before);
  inbox.cells.forEach((r) => r && r.splice(3, 1));
  await b.post('/api/sync', {});
  assert.equal((await b.state()).files[0].problem, '');
});

test('app: if Google refuses one part of the look, the sheet is still made and filled', async (t) => {
  for (const kind of ['addConditionalFormatRule', 'addDimensionGroup', 'updateBorders']) {
    const w = fakeWorld(), cfg = freshConfig();
    w.refuse = kind;
    const app = await startApp(cfg, dt.engine, { fetchImpl: w.fetch, port: 0, unref: true });
    t.after(() => app.close());
    const b = browser(app.url);
    await connect(w, b);
    const added = await b.post('/api/add', { link: LINK });
    assert.equal(added.summary, '4 new comments', kind);
    assert.ok(w.formats.includes('setBasicFilter:101'), 'the rest of the look is there');
  }
});
