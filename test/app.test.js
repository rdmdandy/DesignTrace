/**
 * The mini app behind the Mac app, DesignTrace.exe and `node cli/designtrace.js`:
 * set-up, background recording, settings, folder, voting, start at login. Figma
 * is simulated (sample/fake-figma.js); the server and the loop are the real code.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { startApp, summary, nameFromLink, DEFAULT_PORT } = require('../cli/app.js');
const { autostart, macAutostart, winAutostart } = require('../cli/autostart.js');
const page = require('../cli/app-page.js');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma.js');

async function open(t, w, o) {
  const cfg = (o && o.cfg) || freshConfig(), app = await startApp(cfg, { fetchImpl: w.fetch, loop: false, ...o });
  t.after(() => app.close());
  return { cfg, app, b: browser(app.url) };
}
const connect = async (b) => { assert.deepEqual(await b.post('/api/token', { token: TOKEN }), {}); assert.equal((await b.post('/api/add', { link: LINK })).key, KEY); };

test('set-up is two steps: a token, then a link', async (t) => {
  const w = fakeFigma();
  w.comment('Amy', 'Hello', { frame: '1:2', name: 'Card form' });
  const { b, cfg } = await open(t, w);
  assert.match((await b.post('/api/add', { link: LINK })).error, /Connect Figma first/);
  assert.match((await b.post('/api/token', { token: '' })).error, /Paste the token/);
  assert.match((await b.post('/api/token', { token: 'two words here' })).error, /does not look like/);
  assert.match((await b.post('/api/token', { token: 'figd_somebody-elses' })).error, /does not accept/);
  assert.equal((await b.state()).figma, false, 'a refused token is not saved');
  await connect(b);
  const s = await b.state();
  assert.deepEqual([s.me, s.voting, s.interval, s.files[0].name, s.files[0].threads, s.files[0].open], ['Dee', false, 5, 'Checkout redesign', 1, 1]);
  assert.equal((await b.post('/api/add', { link: LINK })).had, true, 'adding it twice is harmless');
  assert.match((await b.post('/api/add', { link: 'https://www.figma.com/board/abcdefghijk/x' })).error, /Design files/);
  assert.match((await b.post('/api/add', { link: 'https://www.figma.com/design/NotMyFile12345/x' })).error, /cannot find/);
  assert.equal(cfg.settings.files.length, 1, 'a file that cannot be read is not added');
});

test('a token without the "current user" or "content" permission still works', async (t) => {
  const w = fakeFigma();
  w.scopes = ['read'];
  w.comment('Amy', 'Hello', { frame: '1:2', name: 'Card form' });
  const { b } = await open(t, w);
  await connect(b);
  assert.equal((await b.state()).me, '');
  assert.equal((await b.data()).threads[0].frame, 'Artboard 1:2');
  await b.post('/api/settings', { me: 'Amy' });
  assert.equal((await b.data()).me, 'Amy');
});

test('off means off, on catches up, and Quit from the screen stops the whole app', async (t) => {
  const w = fakeFigma();
  w.comment('Amy', 'One');
  let quits = 0;
  const { b, cfg, app } = await open(t, w, { onQuit: () => { quits++; } });
  await connect(b);
  await b.post('/api/settings', { paused: true });
  assert.equal(cfg.settings.paused, true, 'it stays off after a restart, until the person turns it on');
  w.comment('Ben', 'Two');
  w.calls.length = 0;
  await app.syncNow();
  assert.match((await b.post('/api/sync', {})).error, /Recording is off/);
  assert.deepEqual(w.calls, [], 'while off: not one request');
  await b.post('/api/settings', { paused: false });
  await app.syncNow();
  assert.equal((await b.state()).files[0].threads, 2);
  assert.deepEqual(await b.post('/api/quit', {}), {});
  await app.done;
  assert.equal(quits, 1);
});

test('the timed round takes its time with many files, a person does not wait', async (t) => {
  const w = fakeFigma(), keys = [1, 2, 3, 4, 5].map((n) => 'MadeUpFile0' + n);
  keys.forEach((k) => w.comment('Amy', 'Hi', { file: k }));
  const { b, app } = await open(t, w, { loop: true, unref: true, pause: 60000 });
  await b.post('/api/token', { token: TOKEN });
  for (const k of keys) await b.post('/api/add', { link: 'https://www.figma.com/design/' + k + '/' + k });
  const wait = new Date((await b.state()).nextAt) - Date.now();
  assert.ok(wait > 4 * 60000 && wait <= 5 * 60000, 'it says when it checks next');
  w.calls.length = 0;
  const round = app.syncNow(true);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(w.calls.length, 1);
  await b.post('/api/sync', {});
  await round;
  assert.equal(w.calls.length, 5, 'one request per file: nothing asked twice');
});

test('Figma says slow down: it waits, keeps everything, and says when it tries again', async (t) => {
  const w = fakeFigma();
  w.comment('Amy', 'One');
  const { b, app } = await open(t, w);
  await connect(b);
  w.fail = 429; w.retryAfter = 120;
  await app.syncNow();
  assert.match((await b.state()).files[0].problem, /slow down/);
  w.calls.length = 0;
  await app.syncNow();
  assert.deepEqual(w.calls, [], 'it really waits');
  assert.match((await b.state()).files[0].problem, /next try is at \d\d:\d\d/);
  assert.equal((await b.data()).threads.length, 1);
});

test('names of artboards: asked once, never in the way of the comments', async (t) => {
  const w = fakeFigma();
  w.comment('Amy', 'One', { frame: '1:1', name: 'Card form', page: 'Checkout' });
  const { b, app } = await open(t, w);
  await connect(b);
  const asked = () => w.calls.filter((c) => /depth/.test(c.url)).length;
  assert.equal(asked(), 1);
  w.comment('Amy', 'Two', { frame: '1:1' });
  await app.syncNow();
  assert.equal(asked(), 1, 'a known artboard is not asked for again');
  /* an artboard called "Frame 7" gets a name later */
  w.comment('Amy', 'No name yet', { frame: '1:7', name: 'Frame 7' });
  await app.syncNow(); await app.syncNow();
  assert.equal(asked(), 2);
  w.files[KEY].frames['1:7'].name = 'Wallet';
  await b.post('/api/sync', {});
  assert.equal(asked(), 3);
  const d = await b.data();
  assert.equal(d.functions.find((f) => f.id === d.threads[2].fn).name, 'Wallet');
  w.namesFail = 429;
  w.comment('Amy', 'Three', { frame: '1:9', name: 'New one' });
  await app.syncNow(); await app.syncNow();
  assert.equal(asked(), 4, 'refused: not asked again for a while');
  const s = await b.state();
  assert.deepEqual([s.files[0].problem, s.files[0].threads], ['', 4], 'the comments arrived all the same');
});

test('voting: off at first; then one vote per person, written as a reaction in Figma', async (t) => {
  const w = fakeFigma(), id = w.comment('Amy', 'Good like this?');
  w.react('Ben', id, ':+1:');
  const { b } = await open(t, w), C = require('../cli/chat.js');
  await connect(b);
  const vote = (v) => b.post('/api/vote', { file: KEY, comment: id, vote: v }), seen = async () => C.votes((await b.data()).threads[0].items[0]).map((v) => v.key + ':' + v.who);
  assert.match((await vote('yes')).error, /is off/);
  await b.post('/api/settings', { voting: true });
  assert.match((await vote('yes')).error, /file_comments:write/, 'a token that may only read says what is missing');
  assert.deepEqual(await seen(), ['yes:Ben']);
  w.scopes.push('write');
  assert.deepEqual(await vote('yes'), {});
  assert.deepEqual(await seen(), ['yes:Ben,Dee']);
  await vote('think');
  assert.deepEqual(await seen(), ['yes:Ben', 'think:Dee'], 'a new vote replaces the old one');
  await vote('');
  assert.deepEqual(await seen(), ['yes:Ben'], 'taken back, and nobody else is touched');
  assert.match((await vote('constructor')).error, /Unknown vote/);
  await b.post('/api/settings', { me: '' });
  assert.match((await vote('yes')).error, /Choose your name/);
});

test('folder: moves along, and a folder that is not there is never made up', async (t) => {
  const w = fakeFigma(), id = w.comment('Amy', 'One');
  const { b, cfg, app } = await open(t, w);
  await connect(b);
  await b.post('/api/edit', { file: KEY, patch: { 'f.a1.name': 'Checkout', 'f.a1.parent': '', ['t.' + id]: 'a1' } });
  assert.match((await b.post('/api/folder', { path: 'relative/one' })).error, /whole path/);
  assert.match((await b.post('/api/folder', { path: path.join(tempFolder(), 'nope') })).error, /does not exist/);
  assert.match((await b.post('/api/folder', { path: __filename })).error, /not a folder/);
  const team = tempFolder('team');
  assert.deepEqual(await b.post('/api/folder', { path: '"' + team + '"', copy: [KEY] }), {}, 'a path copied with quotes is fine');
  assert.equal(cfg.settings.record, team);
  assert.equal((await b.data()).threads[0].fn, 'a1');
  assert.deepEqual(fs.readdirSync(team), [KEY], 'no test file is left behind');

  /* the drive is not connected */
  fs.renameSync(team, team + '-away');
  await app.syncNow();
  const s = await b.state();
  assert.match(s.trouble, /not there/);
  assert.match(s.files[0].problem, /not there/);
  assert.match((await b.post('/api/edit', { file: KEY, patch: { 'f.a1.name': 'X' } })).error, /not there/);
  assert.equal(fs.existsSync(team), false, 'no empty folder in its place');
  fs.renameSync(team + '-away', team);
  await app.syncNow();
  assert.equal((await b.data()).threads[0].fn, 'a1');
  assert.deepEqual(await b.post('/api/folder', { path: '', copy: [KEY] }), {}, 'and back to the private one');
  assert.equal(cfg.settings.record, undefined);
  assert.equal((await b.data()).threads[0].fn, 'a1');
});

test('stop recording keeps the record; a colleague\'s file in the folder can be read without a token', async (t) => {
  const w = fakeFigma(), team = tempFolder('team');
  w.comment('Amy', 'One');
  const one = await open(t, w);
  await connect(one.b);
  await one.b.post('/api/folder', { path: team, copy: [KEY] });
  await one.b.post('/api/remove', { key: KEY });
  const f = (await one.b.state()).files[0];
  assert.deepEqual([f.recording, f.threads, f.name], [false, 1, 'Checkout redesign']);
  const manager = await open(t, w);
  await manager.b.post('/api/folder', { path: team, copy: [] });
  const s = await manager.b.state();
  assert.deepEqual([s.figma, s.files[0].name, s.files[0].recording], [false, 'Checkout redesign', false]);
  assert.equal((await manager.b.data()).threads.length, 1);
});

test('only one at a time on this computer', async (t) => {
  const w = fakeFigma(), first = await open(t, w);
  await assert.rejects(startApp(freshConfig(), { fetchImpl: w.fetch, port: first.app.port, loop: false }), /already running/);
  assert.ok(DEFAULT_PORT > 1024 && DEFAULT_PORT < 65536);
});

test('settings of 0.3 and 0.4 keep working: the file and the token are still there', async (t) => {
  const w = fakeFigma(), cfg = freshConfig();
  w.comment('Amy', 'One');
  cfg.saveSettings({ interval: 10, bucket: 'day', files: [{ name: 'Checkout redesign', figmaKey: KEY, figmaUrl: LINK, sheetId: 's', sheetUrl: 'https://docs.google.com/x' }], folder: { id: 'g', name: 'DesignTrace' } });
  cfg.saveCredentials({ figmaToken: TOKEN, googleRefreshToken: 'old' });
  const { b, app } = await open(t, w, { cfg });
  await app.syncNow();
  const s = await b.state();
  assert.deepEqual([s.figma, s.interval, s.files.length, s.files[0].threads], [true, 10, 1, 1]);
  assert.ok(!JSON.stringify(s).includes('google'));
});

test('start at login is a single file that can be turned off again', async (t) => {
  const dir = tempFolder('agents');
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
  const startup = tempFolder('startup');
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
  const { b } = await open(t, fakeFigma(), { autostart: a });
  assert.equal((await b.state()).startAtLogin, false);
  assert.deepEqual(await b.post('/api/settings', { startAtLogin: true }), {});
  assert.equal((await b.state()).startAtLogin, true);
  await b.post('/api/settings', { startAtLogin: false });
  assert.deepEqual(fs.readdirSync(dir), []);
});


test('the screen: its scripts are valid and every part they use is on the page', () => {
  const html = page.app({ key: 'a'.repeat(36), nonce: 'n0nce' }), ids = new Set([...html.matchAll(/ id="(\w+)"/g)].map((m) => m[1]));
  const scripts = [...html.matchAll(/<script nonce="n0nce">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 4);
  scripts.forEach((s) => assert.doesNotThrow(() => new vm.Script(s)));
  [...html.matchAll(/\$\('(\w+)'\)/g)].forEach((m) => assert.ok(ids.has(m[1]) || ['name', 'step', 'stepText'].includes(m[1]), '#' + m[1]));
  assert.ok(!/ on\w+="/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), 'no code in attributes');
  const away = [...html.matchAll(/https?:\/\/[^\s"'<)\\]+/g)].map((m) => m[0]).filter((u) => !/^https:\/\/www\.figma\.com\/|^http:\/\/www\.w3\.org\/2000\/svg|^http:\/\/127\.0\.0\.1/.test(u));
  assert.deepEqual(away, [], 'no outside address except Figma');
});

test('words: what a check found, and names from links', () => {
  assert.equal(summary({ comments: 1, replies: 2, gone: 1 }), '1 new comment, 2 replies, 1 no longer in Figma');
  assert.equal(summary({}), 'Nothing new');
  assert.deepEqual([LINK, 'https://www.figma.com/design/abcDEF1234567890/Caf%C3%A9-menu?x', 'https://www.figma.com/design/abcDEF1234567890/%E0%A4%A', 'abcDEF1234567890'].map((l) => nameFromLink(l, 'abcDEF1234567890')), ['Checkout redesign', 'Café menu', 'Figma file abcDEF', 'Figma file abcDEF']);
});
