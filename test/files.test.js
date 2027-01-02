/** Many Figma files: their folders, their names, and adding several at once. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { startApp } = require('../cli/app.js');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma.js');

const link = (k, name) => 'https://www.figma.com/design/' + k + '/' + (name || k) + '?node-id=0-1&t=abc';
async function open(t, w, cfg) {
  const app = await startApp(cfg || freshConfig(), { fetchImpl: w.fetch, loop: false });
  t.after(() => app.close());
  const b = browser(app.url);
  await b.post('/api/token', { token: TOKEN });
  return { app, b };
}
const meta = (w) => w.calls.filter((c) => c.url.endsWith('/meta')).length;

test('a file shows its real name and its Figma folder, asked once a day', async (t) => {
  const w = fakeFigma(); w.comment('Amy', 'Hi');
  Object.assign(w.files[KEY], { name: 'Checkout 2026', folder: 'Shop' });
  const { app, b } = await open(t, w);
  await b.post('/api/add', { link: LINK });
  assert.deepEqual([(await b.data()).folder, (await b.state()).files[0].name, (await b.state()).noFolders], ['Shop', 'Checkout 2026', false]);
  await app.syncNow(); await app.syncNow();
  assert.equal(meta(w), 1);
});

test('moved and renamed in Figma: seen after the next look, and the history stays', async (t) => {
  const w = fakeFigma(); w.comment('Amy', 'Hi');
  Object.assign(w.files[KEY], { name: 'Old name', folder: 'Shop' });
  const cfg = freshConfig(), one = await open(t, w, cfg);
  await one.b.post('/api/add', { link: LINK });
  Object.assign(w.files[KEY], { name: 'New name', folder: 'Archive' });
  const two = await open(t, w, cfg); await two.app.syncNow();
  const d = await two.b.data();
  assert.deepEqual([(await two.b.state()).files[0].name, d.folder, d.threads.length, cfg.settings.files[0].name], ['New name', 'Archive', 1, 'New name']);
});

test('a token without file_metadata:read: no folders, one question only, everything else works', async (t) => {
  const w = fakeFigma(); w.comment('Amy', 'Hi'); w.comment('Ben', 'Yo', { file: 'SecondFile01' });
  w.scopes = w.scopes.filter((s) => s !== 'meta');
  const { app, b } = await open(t, w);
  await b.post('/api/add', { link: LINK }); await b.post('/api/add', { link: link('SecondFile01', 'Second-file') }); await app.syncNow();
  const s = await b.state();
  assert.deepEqual([s.noFolders, s.files.map((f) => f.name), s.files.map((f) => f.problem), meta(w)], [true, ['Checkout redesign', 'Second file'], ['', ''], 1]);
  w.scopes.push('meta'); Object.assign(w.files[KEY], { folder: 'Shop' });
  await b.post('/api/token', { token: TOKEN }); await app.syncNow();
  assert.deepEqual([(await b.state()).noFolders, (await b.data()).folder], [false, 'Shop'], 'a new token is tried straight away');
});

test('a folder that could not be read this time is kept', async (t) => {
  const w = fakeFigma(); w.comment('Amy', 'Hi'); w.files[KEY].folder = 'Shop';
  const cfg = freshConfig(), one = await open(t, w, cfg);
  await one.b.post('/api/add', { link: LINK });
  w.scopes = w.scopes.filter((s) => s !== 'meta');
  const two = await open(t, w, cfg); w.comment('Ben', 'New'); await two.app.syncNow();
  assert.deepEqual([(await two.b.data()).folder, (await two.b.data()).threads.length], ['Shop', 2]);
});

test('a colleague who only opens the shared record sees the folder too', async (t) => {
  const w = fakeFigma(); w.comment('Amy', 'Hi'); w.files[KEY].folder = 'Shop';
  const team = tempFolder('team'), one = await open(t, w);
  await one.b.post('/api/folder', { path: team, copy: [] }); await one.b.post('/api/add', { link: LINK });
  const two = await open(t, w); await two.b.post('/api/folder', { path: team, copy: [] });
  assert.equal((await two.b.data()).folder, 'Shop');
});

test('twenty links pasted in one go, also without anything between them', async (t) => {
  const w = fakeFigma(), keys = Array.from({ length: 20 }, (_, i) => 'ManyFiles' + String(i).padStart(3, '0'));
  keys.forEach((k, i) => { w.comment('Amy', 'Hi ' + i, { file: k }); w.files[k].folder = 'Folder ' + (i % 3); });
  const { b } = await open(t, w);
  const x = await b.post('/api/add', { link: keys.slice(0, 10).map((k) => link(k)).join('') + '\n' + keys.slice(10).map((k) => link(k)).join(' ') + ' ' + link(keys[0]) + ' https://www.figma.com/board/abcdefghijk/Board' });
  assert.deepEqual([x.added, x.had, x.failed.length, x.key], [20, 1, 1, keys[0]]);
  const s = await b.state();
  assert.deepEqual([s.files.length, s.files.every((f) => f.threads === 1)], [20, true]);
  assert.equal((await b.data(keys[4])).folder, 'Folder 1');
});

test('Figma asks to slow down in the middle: the other files are added and read later', async (t) => {
  const w = fakeFigma(), keys = ['SlowFile0001', 'SlowFile0002', 'SlowFile0003'], real = w.fetch;
  keys.forEach((k) => w.comment('Amy', 'Hi', { file: k }));
  let asked = 0; w.fetch = (u, o) => { if (/\/comments$/.test(u) && ++asked === 2) { w.fail = 429; } return real(u, o); };
  const { app, b } = await open(t, w);
  const x = await b.post('/api/add', { link: keys.map((k) => link(k)).join(' ') });
  assert.deepEqual([x.added, x.failed], [3, []]);
  assert.equal(asked, 2, 'after that it does not ask again');
  const s = await b.state();
  assert.deepEqual(s.files.map((f) => f.threads), [1, 0, 0]);
  assert.match(s.files[1].problem, /Waiting for Figma/);
  w.fail = 0; await b.post('/api/token', { token: TOKEN }); await app.syncNow();
  assert.deepEqual((await b.state()).files.map((f) => f.threads), [1, 1, 1]);
});

test('only wrong links: says what is wrong, adds nothing', async (t) => {
  const { b } = await open(t, fakeFigma());
  assert.match((await b.post('/api/add', { link: link('NotThere0001') + ' ' + link('NotThere0002') })).error, /cannot find/);
  assert.equal((await b.state()).files.length, 0);
});
