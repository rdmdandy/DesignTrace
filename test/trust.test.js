const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Record } = require('../cli/record');
const { Config } = require('../cli/config');
const { startApp } = require('../cli/app');
const C = require('../cli/chat');
const { exportCsv } = require('../cli/export');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma');
const at = (n) => new Date(Date.UTC(2025, 0, n, 12)).toISOString();
const see = (r, text, n, key = KEY) => r.seen(key, key, [{ id: '1', created_at: at(1), message: text }], {}, at(n));
async function open(t) {
  const cfg = freshConfig(), w = fakeFigma();
  cfg.saveCredentials({ figmaToken: TOKEN });
  const app = await startApp(cfg, { loop: false, fetchImpl: w.fetch });
  t.after(() => app.close());
  return { cfg, w, b: browser(app.url), app };
}
const screen = fs.readFileSync(path.join(__dirname, '../cli/screen.js'), 'utf8');
function run(from, to, context) {
  const code = screen.slice(screen.indexOf(from), screen.indexOf(to, screen.indexOf(from)));
  Function(...Object.keys(context), code)(...Object.values(context));
}
test('01 folder choice keeps unticked files private', async (t) => {
  const { cfg, b } = await open(t), team = tempFolder(), other = KEY + 'B';
  see(cfg.record, 'private', 1);
  see(cfg.record, 'public', 1, other);
  const plan = await b.post('/api/folder', { path: team });
  assert.deepEqual(fs.readdirSync(team), []);
  assert.equal(plan.files.length, 2);
  assert.equal(plan.empty, true);
  see(new Record(team, 'peer'), 'team', 1, other);
  assert.equal((await b.post('/api/folder', { path: team })).empty, false);
  assert.deepEqual(await b.post('/api/folder', { path: team, copy: [other] }), {});
  const again = new Config(cfg.dir).record;
  see(again, 'later', 2);
  assert.deepEqual(fs.readdirSync(team), [other]);
  assert.equal(again.chat(KEY).threads[0].items[0].text, 'later');
  assert.ok(again.keys().includes(KEY));
  assert.ok(fs.existsSync(path.join(cfg.standardFolder, other)));
});
test('02 intermediate decisions survive restart and export', () => {
  const r = freshConfig().record;
  ['first', 'Decision: indigo', 'last'].forEach((s, i) => see(r, s, i + 1));
  const d = new Record(r.root, r.device).chat(KEY);
  assert.equal(C.search(d, 'indigo')[0]?.at, C.local(at(2)));
  for (const text of [C.flow(d, d.threads), C.sharePage(d, 'all', { now: C.local(at(4)) }), exportCsv(d)]) {
    assert.ok(text.indexOf('first') < text.indexOf('indigo') && text.indexOf('indigo') < text.lastIndexOf('last'));
    assert.ok(text.includes(C.day(C.local(at(2)))));
  }
});
test('03 versions respect thread and time boundaries', () => {
  const m = (n) => ({ kind: 'say', id: '' + n, text: 'msg' + n, who: 'A', at: C.local(at(n)), utc: at(n) });
  const d = { functions: [], threads: [{ id: '1', items: [m(1), { ...m(3), kind: 'version', name: 'v2' }] }, { id: '2', items: [m(2), m(4)] }] };
  const html = C.flow(d, d.threads);
  assert.ok(html.indexOf('v2') < html.indexOf('Still open'));
  assert.doesNotMatch(exportCsv(d), /v2,.*msg2/);
  assert.match(exportCsv(d), /v2,.*msg4/);
});
test('04 undo skips concurrent changes', async (t) => {
  const { cfg, b } = await open(t), r = cfg.record;
  see(r, 'one', 1);
  const patch = { 'f.x.name': 'X', 'f.y.name': 'Y' };
  const x = await b.post('/api/edit', { file: KEY, patch });
  new Record(r.root, 'peer').sort(KEY, { 'f.x.name': 'Other', 'f.z.name': 'Z' });
  const undo = await b.post('/api/edit', { file: KEY, patch: { 'f.x.name': null, 'f.y.name': null }, expected: x.written });
  assert.deepEqual(r.chat(KEY).functions.map((f) => f.name), ['Other', 'Z']);
  assert.equal(undo.skipped, true);
});
test('05 damaged records keep readable history and a warning', async (t) => {
  const { cfg, b } = await open(t), r = cfg.record, file = r.mine(KEY, 'figma');
  see(r, 'one', 1); see(r, 'two', 2);
  await b.state();
  fs.writeFileSync(file, '{');
  const s = await b.state();
  assert.equal(s.files[0]?.threads, 1);
  assert.match(s.trouble, /figma-.*json/);
  assert.equal(r.chat(KEY).threads[0].items[0].text, 'two');
  assert.equal(JSON.parse(fs.readFileSync(file + '.bak')).comments[0].texts[0][1], 'one');
  see(r, 'three', 3);
  assert.equal(C.search(r.chat(KEY), 'two').length, 1);
  assert.ok(fs.readdirSync(r.dir(KEY)).some((n) => n.includes('broken')));
});
test('06 masked shares strip pasted Figma URLs', () => {
  const r = freshConfig().record;
  see(r, LINK, 1); see(r, 'Morgan https://figma.com/file/abc', 2); see(r, 'www.figma.com/design/foo', 3);
  const d = r.chat(KEY);
  assert.ok(!C.sharePage(C.hideNames(d), 'all', { now: C.local(at(4)) }).includes('figma.com'));
  assert.ok(C.search(d, 'Morgan').length);
});
test('07 empty shares disable save and preview', () => {
  const fields = {}, $ = (id) => fields[id] ||= {};
  run('const holds =', 'const makePage', { $, C, d: { threads: [] }, chosen: () => 'all' });
  $('dlg').onchange();
  assert.equal($('make').disabled, true);
  assert.equal($('look').disabled, true);
});
test('07 prepared download matches the chosen snapshot', async (t) => {
  const { cfg, b } = await open(t);
  see(cfg.record, 'original', 1);
  const prepare = (thread) => b.get('/share?prepare=1&file=' + KEY + '&thread=' + thread);
  assert.equal((await prepare('9')).status, 404);
  const { download } = await (await prepare('1')).json();
  see(cfg.record, 'changed', 2);
  const response = await b.get(download);
  assert.match(response.headers.get('content-disposition'), /attachment/);
  assert.doesNotMatch(await response.text(), /changed/);
});
test('10 batch returns failed and skipped links for retry', async (t) => {
  const { b, w } = await open(t);
  w.comment('A', 'ok');
  const bad = 'https://example.org/bad', last = LINK + 'last';
  const x = await b.post('/api/add', { link: [bad, ...Array(99).fill(LINK), last].join(' ') });
  assert.deepEqual(x.retry, [bad, last]);
  assert.equal(x.skipped, 1);
  assert.equal(x.added, 1);
});
test('11 health shows last success and disconnect', () => {
  const fields = {}, $ = (id) => fields[id] ||= {};
  $('me').dataset = {};
  const S = { figma: true, files: [{ at: 'failed', okAt: 'success', problem: 'offline', recording: true }] };
  const settings = Function('$', 'S', 'FILES', 'fill', 'esc', 'when', 'C', screen.slice(screen.indexOf('function settings()'), screen.indexOf('const prefs =')) + 'settings();');
  const draw = () => settings($, S, [], () => {}, String, String, C);
  draw(); assert.match($('powerText').textContent, /success/);
  S.figma = false; draw(); assert.equal($('power').checked, false);
});
test('09 future observations cannot override current evidence', async (t) => {
  const { cfg, b } = await open(t), r = cfg.record;
  see(r, 'current', 2);
  see(new Record(r.root, 'peer'), 'stale', 50000);
  assert.equal(r.chat(KEY).threads[0].items[0].text, 'current');
  assert.match((await b.state()).trouble, /clock/i);
  assert.equal(C.search(r.chat(KEY), 'stale').length, 1);
});
test('12 mixed records keep valid entries only', () => {
  const r = freshConfig().record;
  see(r, 'safe', 1);
  const file = r.mine(KEY, 'figma'), v = JSON.parse(fs.readFileSync(file)), good = v.comments[0];
  v.comments.push({ ...good, id: '2', threadId: 'bad"' }, { ...good, id: '3', created: '2025-02-30T00:00:00Z' });
  good.texts.push([at(2), {}]);
  v.places.bad = { above: 42 };
  fs.writeFileSync(file, JSON.stringify(v));
  assert.deepEqual([...r.load(KEY).comments.keys()], ['1']);
  assert.equal(r.chat(KEY).threads[0].items[0].text, 'safe');
  assert.ok(r.load(KEY).unread);
  assert.deepEqual(r.load(KEY).places, {});
});

test('05 missing synced file keeps the last view until it returns', () => {
  const r = freshConfig().record, other = new Record(r.root, 'peer', true);
  see(other, 'seen', 1);
  assert.equal(r.chat(KEY).threads.length, 1);
  const file = other.mine(KEY, 'figma');
  fs.renameSync(file, file + '.away');
  assert.equal(r.chat(KEY).threads.length, 1);
  assert.match(r.load(KEY).warning, /figma-peer/);
  fs.renameSync(file + '.away', file);
  assert.equal(r.load(KEY).unread, 0);
});

test('09 a corrected clock confirms the current state', () => {
  const r = freshConfig().record, peer = new Record(r.root, 'peer', true);
  see(peer, 'outdated', 1);
  see(r, 'confirmed', 50000);
  see(r, 'confirmed', 3);
  assert.equal(r.chat(KEY).threads[0].items[0].text, 'confirmed');
  assert.equal(r.load(KEY).comments.get('1').lastChanged, at(3));
});

test('12 record links and invalid sort times are never trusted', () => {
  const r = freshConfig().record;
  see(r, 'safe', 1);
  const file = r.mine(KEY, 'figma'), v = JSON.parse(fs.readFileSync(file));
  v.comments[0].link = 'https://example.org/';
  fs.writeFileSync(file, JSON.stringify(v));
  fs.writeFileSync(r.mine(KEY, 'sorted'), JSON.stringify({ set: { 'f.x.name': ['X', 'bad'], 'f.y.name': ['Good', 1] } }));
  assert.equal(r.load(KEY).comments.get('1').link, undefined);
  assert.match(r.chat(KEY).threads[0].link, /^https:\/\/www\.figma\.com\//);
  assert.deepEqual(r.chat(KEY).functions.map((f) => f.name), ['Good']);
});

test('11 retry network failures and reserve token recovery for refusals', () => {
  const fields = {}, $ = (id) => fields[id] ||= { classList: { toggle() {} } };
  const f = { key: KEY, problem: 'Offline', token: false }, S = { files: [f], figma: true };
  const live = Function('$', 'S', 'd', 'lost', 'esc', screen.slice(screen.indexOf('function live()'), screen.indexOf('/* set-up:')) + 'live();');
  live($, S, f, false, C.esc);
  assert.match($('live').innerHTML, /Check again/);
  f.token = true;
  live($, S, f, false, C.esc);
  assert.match($('live').innerHTML, /Replace token/);
  live($, null, f, true, C.esc);
  assert.match($('live').innerHTML, /not running/);
});

test('07 a failed queued edit stops the download', async () => {
  const messages = [], file = {};
  const prepare = Function('d', 'shareLink', '$', 'store', 'queue', 'say', 'call',
    screen.slice(screen.indexOf('async function prepareShare'), screen.indexOf("$('make').onclick")) + 'return prepareShare(false);');
  await prepare(file, () => '/share', () => ({ close() {} }), () => {},
    Promise.resolve().then(() => { file.saveError = 'Disk full'; }), (s) => messages.push(s), assert.fail);
  assert.deepEqual(messages, ['Disk full']);
});

test('05 a cold restart reads the backup without replacing the damaged original', () => {
  const r = freshConfig().record;
  see(r, 'remembered', 1);
  see(r, 'second', 2);
  const file = r.mine(KEY, 'figma');
  fs.writeFileSync(file, '{');
  const again = new Record(r.root, r.device);
  assert.equal(again.chat(KEY).threads[0].items[0].text, 'remembered');
  assert.equal(fs.readFileSync(file, 'utf8'), '{');
  see(again, 'remembered', 3);
  assert.equal(new Record(r.root, r.device).chat(KEY).threads[0].items[0].text, 'remembered');
});

test('02 an edit keeps the Figma creation time and the observation times', () => {
  const r = freshConfig().record;
  see(r, 'before', 2); see(r, 'after', 3);
  const d = r.chat(KEY);
  for (const n of [1, 2, 3]) assert.ok(exportCsv(d).includes(C.day(C.local(at(n)))), 'the table has both times');
  const flow = C.flow(d, d.threads); // the first text stands where it was posted, the edit where it was seen
  assert.ok(flow.includes(C.day(C.local(at(1)))) && flow.includes(C.day(C.local(at(3)))) && !flow.includes(C.day(C.local(at(2)))));
});

test('01 folder dialog previews names and only submits selected keys', () => {
  const fields = {}, $ = (id) => fields[id] ||= { showModal() {}, close() {} };
  let sent;
  const choose = Function('$', 'esc', 'submit', screen.slice(screen.indexOf('function chooseCopies'), screen.indexOf('const moved =')) + 'return chooseCopies;')($, C.esc, (button, msg, url, body) => { sent = body; });
  const plan = { path: 'Team', files: [{ key: KEY, name: '<Private>' }, { key: KEY + 'B', name: 'Shared' }] };
  $('copyFiles').querySelector = () => $('copyFiles').innerHTML.includes(' checked');
  choose({ ...plan, empty: true });
  assert.equal(($('copyFiles').innerHTML.match(/ checked/g) || []).length, 2);
  choose({ ...plan, empty: false });
  assert.doesNotMatch($('copyFiles').innerHTML, / checked|<Private>/);
  assert.match($('copyFiles').innerHTML, /&lt;Private&gt;/);
  assert.equal($('destination').textContent, 'Team');
  $('copyCancel').onclick();
  assert.equal(sent, undefined);
  choose(plan);
  $('copyFiles').querySelectorAll = () => [{ value: KEY + 'B' }];
  $('copyConfirm').onclick({ target: $('copyConfirm') });
  assert.deepEqual(sent, { path: 'Team', copy: [KEY + 'B'] });
});

test('10 first setup moves the batch result and retry links into Settings', () => {
  const fields = {}, $ = (id) => fields[id] ||= { scrollIntoView() {} };
  const form = { querySelector: () => $('link1'), dataset: { link: 'm2' } };
  $('setup').hidden = true;
  const result = { key: KEY, added: 1, failed: ['Failed'], skipped: 1, retry: ['one', 'two'] };
  run("document.querySelectorAll('[data-link]')", '/* settings */', {
    document: { querySelectorAll: () => [form] }, $, goTo() {}, prefs() { $('settings').open = true; },
    submit(button, message, url, body, after) { after(result); }
  });
  form.onsubmit({ preventDefault() {} });
  assert.match($('mAdd').textContent, /1 added.*1 failed.*1 skipped/);
  assert.equal($('link2').value, 'one two');
});

test('a clock that is a little ahead is no reason for a warning', () => {
  const cfg = freshConfig(), r = cfg.record, soon = new Date(Date.now() + 60000).toISOString(), far = new Date(Date.now() + 86400000).toISOString();
  r.seen(KEY, 'File', [{ id: '1', created_at: at(1), message: 'text' }], {}, soon); assert.equal(r.load(KEY).warning, '');
  r.seen(KEY + 'B', 'File', [{ id: '1', created_at: at(1), message: 'text' }], {}, far); assert.match(r.load(KEY + 'B').warning, /clock/);
});

test('an odd answer from Figma never makes our own file look damaged', () => {
  const r = freshConfig().record;
  for (const n of [1, 2, 3]) r.seen(KEY, 'File', [{ id: '5', created_at: 'nonsense', message: 'x', order_id: 7, client_meta: { node_id: 'odd <b>' } }, { id: '6', created_at: at(1), message: 'y', user: null }], {}, at(n));
  assert.equal(r.chat(KEY).threads.length, 2);
  assert.equal(r.load(KEY).warning, '');
  assert.ok(!fs.readdirSync(r.dir(KEY)).some((n) => /broken/.test(n)));
});

test('a long comment shows the part that was found', () => {
  const part = Function('C', 'query', screen.slice(screen.indexOf('const part = '), screen.indexOf('const result = ')) + 'return part;')(C, () => 'stacked'), long = 'word '.repeat(200) + 'the stacked fields ' + 'more '.repeat(200);
  assert.ok(part(long).includes('the stacked fields') && part(long).length < 230 && part(long).startsWith('…') && part(long).endsWith('…'));
  assert.equal(part('short and stacked'), 'short and stacked');
  assert.ok(part(long, 'amy').startsWith('word'), 'found by its writer: the start');
});

test('a status page is never narrowed by a filter from before', () => {
  assert.match(screen, /const go = \(id, dir\) => \{ if \(STATUS\.includes\(id\)\) show = \$\('show'\)\.value = 'all';/);
});
