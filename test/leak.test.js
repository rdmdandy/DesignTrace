/**
 * What a company's IT team would check: where data goes, who can read it, and
 * whether the token or anyone's comments could get out some other way.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { startApp } = require('../cli/app.js');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma.js');

const root = path.join(__dirname, '..');
const every = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath || e.path, e.name));
const SECRET = 'PrivateSentence-4711', evil = '<img src=x onerror=alert(1)></script><script>alert(2)</script>"\'&';

/** One full day of use. Returns everything that was written, logged, or sent. */
async function day(t, o) {
  const w = fakeFigma(), cfg = freshConfig(), log = [];
  const a = w.comment('Amy', SECRET, { frame: '1:1', name: 'Card form', page: 'Checkout' });
  w.reply('Ben', a, evil);
  const app = await startApp(cfg, { fetchImpl: w.fetch, loop: false, log: (l) => log.push(l), ...o });
  t.after(() => app.close());
  const b = browser(app.url);
  await b.post('/api/token', { token: TOKEN });
  await b.post('/api/add', { link: LINK });
  await b.post('/api/settings', { voting: true });
  w.scopes.push('write');
  await b.post('/api/vote', { file: KEY, comment: a, vote: 'yes' });
  w.fail = 500; await app.syncNow(); w.fail = 0; await app.syncNow();
  return { w, cfg, app, b, log, a };
}

test('the only address it ever calls is Figma, encrypted, and no redirect is followed', async (t) => {
  const { w } = await day(t);
  assert.ok(w.calls.length > 5);
  w.calls.forEach((c) => {
    assert.equal(new URL(c.url).origin, 'https://api.figma.com');
    assert.equal(c.redirect, 'error', 'the token must not travel to another address');
    assert.ok(!c.url.includes(TOKEN) && !c.url.includes(SECRET), 'nothing private in an address');
    assert.ok(Object.keys(c.headers).every((h) => ['X-Figma-Token', 'Content-Type'].includes(h)), 'no name, no id, no tracking');
  });
  const writes = w.calls.filter((c) => c.method !== 'GET');
  assert.deepEqual(writes.map((c) => c.method + ' ' + new URL(c.url).pathname.replace(/comments\/\d+/, 'comments/N')), ['POST /v1/files/' + KEY + '/comments/N/reactions'], 'the only thing ever written is the vote the person made');
});

test('with voting off, nothing is ever written to Figma', async (t) => {
  const w = fakeFigma(), id = w.comment('Amy', 'x');
  w.scopes.push('write');
  const app = await startApp(freshConfig(), { fetchImpl: w.fetch, loop: false });
  t.after(() => app.close());
  const b = browser(app.url);
  await b.post('/api/token', { token: TOKEN }); await b.post('/api/add', { link: LINK });
  await b.post('/api/vote', { file: KEY, comment: id, vote: 'yes' });
  await b.post('/api/edit', { file: KEY, patch: { ['t.' + id]: '' } });
  await app.syncNow();
  assert.ok(w.calls.every((c) => c.method === 'GET'));
});

test('the code has one place that can reach the internet, no dependencies, and no telemetry', () => {
  const code = every(path.join(root, 'cli')).concat(every(path.join(root, 'core')));
  code.forEach((f) => {
    const s = fs.readFileSync(f, 'utf8'), name = path.basename(f);
    [...s.matchAll(/require\('([^']+)'\)/g)].forEach((m) => assert.ok(/^\.{1,2}\//.test(m[1]) || ['fs', 'os', 'path', 'http', 'crypto', 'child_process'].includes(m[1]), name + ' uses ' + m[1]));
    if (name !== 'figma.js') assert.ok(!/fetchImpl\(|https\.|net\.connect|WebSocket|sendBeacon|XMLHttpRequest|EventSource/.test(s), name);
    if (!['figma.js', 'screen.js'].includes(name)) assert.ok(!/\bfetch\(/.test(s), name);
    assert.ok(!/\beval\(|new Function\(/.test(s), name);
    assert.ok(!/analytics|telemetry|sentry|mixpanel|segment\.io/i.test(s), name);
  });
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).dependencies, undefined);
  assert.equal(fs.existsSync(path.join(root, 'node_modules')), false);
});

test('the token is in one file, and nowhere else: not in pages, answers, the record, exports or the log', async (t) => {
  const { cfg, b, log } = await day(t);
  const holding = every(cfg.dir).filter((f) => fs.readFileSync(f, 'utf8').includes(TOKEN)).map((f) => path.basename(f));
  assert.deepEqual(holding, ['credentials.json']);
  for (const p of ['/', '/api/state', '/api/data?file=' + KEY, '/share?file=' + KEY, '/share?file=' + KEY + '&names=0', '/export?file=' + KEY]) assert.ok(!(await (await b.get(p)).text()).includes(TOKEN), p);
  assert.ok(log.length > 1);
  assert.ok(!/PrivateSentence|figd_|Amy|Checkout|DEMOfile/.test(log.join('\n')), 'the log holds no comments, names, files or keys');
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(cfg.file('credentials.json')).mode & 0o077, 0, 'only you can read it');
    every(path.join(cfg.dir, 'record')).forEach((f) => assert.equal(fs.statSync(f).mode & 0o077, 0, f));
  }
  assert.deepEqual(await b.post('/api/disconnect', {}), {});
  assert.deepEqual(every(cfg.dir).filter((f) => fs.readFileSync(f, 'utf8').includes(TOKEN)), [], 'removed means removed');
});

test('a damaged token file is reported without showing what is in it', async (t) => {
  const cfg = freshConfig();
  cfg.saveCredentials({ figmaToken: TOKEN });
  fs.writeFileSync(cfg.file('credentials.json'), '{"figmaToken":"' + TOKEN + '" oops');
  const app = await startApp(cfg, { fetchImpl: fakeFigma().fetch, loop: false });
  t.after(() => app.close());
  const answer = JSON.stringify(await browser(app.url).state());
  assert.ok(answer.includes('credentials.json') && !answer.includes(TOKEN) && !answer.includes('figd'));
});

test('the record holds no e-mail address, picture or account number, and not the name of this computer', async (t) => {
  const { cfg } = await day(t), all = every(path.join(cfg.dir, 'record')).map((f) => f + fs.readFileSync(f, 'utf8')).join('\n');
  assert.ok(all.includes(SECRET), 'it is the record');
  assert.ok(!/@example\.com|pictures\.example|u-Amy|img_url/.test(all));
  assert.ok(!all.slice(all.indexOf('record')).toLowerCase().includes(require('os').hostname().toLowerCase()));
});

const raw = (port, o) => new Promise((resolve, reject) => { const q = http.request({ host: '127.0.0.1', port, ...o }, (r) => { let s = ''; r.on('data', (x) => { s += x; }); r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, text: s })); }); q.on('error', reject); q.end(o.body); });

test('other programs, web pages and computers get nothing', async (t) => {
  const { app, b } = await day(t), k = '?k=' + b.key, json = { 'Content-Type': 'application/json' };
  const refused = [
    ['no key', { path: '/api/data?file=' + KEY }], ['a wrong key', { path: '/?k=guess' }], ['share without a key', { path: '/share?file=' + KEY }], ['export without a key', { path: '/export?file=' + KEY }],
    ['another name for this computer (DNS rebinding)', { path: '/' + k, headers: { Host: 'evil.example:' + app.port } }], ['localhost instead of the address', { path: '/api/state' + k, headers: { Host: 'localhost:' + app.port } }],
    ['a form on another page', { path: '/api/quit' + k, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'a=1' }], ['writing without a key', { path: '/api/token', method: 'POST', headers: json, body: '{}' }],
    ['a file outside', { path: '/..%2f..%2fcredentials.json' + k }], ['a file key that is a path', { path: '/api/data' + k + '&file=..%2f..' }], ['an action that is not one', { path: '/constructor' + k, method: 'POST', headers: json, body: '{}' }],
    ['an unreadable request', { path: '/api/edit' + k, method: 'POST', headers: json, body: '{' }], ['a huge request', { path: '/api/edit' + k, method: 'POST', headers: json, body: '"' + 'x'.repeat(4100000) + '"' }]
  ];
  for (const [name, o] of refused) { const r = await raw(app.port, o).catch(() => ({ status: 413, text: '' })); assert.ok(r.status >= 400 || /"error"/.test(r.text), name + ' ' + r.status); assert.ok(!r.text.includes(SECRET), name); }
  const big = await raw(app.port, { path: '/api/edit' + k, method: 'POST', headers: json, body: '"' + 'x'.repeat(4100000) + '"' }).catch(() => null);
  if (big) assert.equal(big.headers.connection, 'close', 'a request that was cut off never shares its connection with the next one');
  const page = await raw(app.port, { path: '/' + k });
  assert.match(page.headers['content-security-policy'], /default-src 'none'; script-src 'nonce-[^']+'; .*connect-src 'self'; .*frame-ancestors 'none'/);
  assert.equal(page.headers['access-control-allow-origin'], undefined);
  assert.equal(page.headers['referrer-policy'], 'no-referrer');
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.ok(!page.text.includes(SECRET), 'comments are not in the page itself');
  assert.equal((await raw(app.port, { path: '/api/state' + k })).status, 200, 'and it is still well');
});

test('it listens on this computer only', async (t) => {
  const { app } = await day(t), nets = Object.values(require('os').networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal);
  for (const n of nets) await assert.rejects(raw(app.port, { host: n.address, path: '/api/health', timeout: 1500 }), n.address);
});

test('a shared file cannot run or load anything, whatever people wrote', async (t) => {
  const { b, a } = await day(t);
  await b.post('/api/edit', { file: KEY, patch: { 'f.x1.name': evil, 'f.x1.parent': '', ['t.' + a]: 'x1', 'v.v1.name': evil, 'v.v1.spot': a + ' ' + a + ' 2026-03-04T14:00:00.000Z' } });
  const r = await b.get('/share?file=' + KEY), html = await r.text();
  assert.match(html, /Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"/);
  assert.ok(html.includes('&lt;img') && !/<script|<img|<iframe|<link|<form/i.test(html));
  assert.ok(!html.includes(b.key) && !html.includes('127.0.0.1') && !html.includes('designtrace-home'), 'nothing about this computer');
});

test('the spreadsheet export cannot run a formula', async (t) => {
  const { exportCsv } = require('../cli/export.js'), bad = ['=HYPERLINK("http://x")', '+1', '-1', '@SUM(1)', '\t=1', ' =1', '\r=1'];
  const csv = exportCsv({ file: 'x', functions: [{ id: '1', name: '=cmd', parent: '' }], threads: [{ id: '1', fn: '1', frame: '@x', items: bad.map((text) => ({ kind: 'say', who: '=evil', at: '2026-03-04 14:00', text })) }] });
  const cells = csv.slice(1).split('\r\n').slice(1, -1).join(',').split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"/, ''));
  assert.ok(cells.length > 60);
  cells.forEach((c) => assert.ok(!/^\s*[=+\-@]/.test(c), JSON.stringify(c)));
});

test('a colleague\'s damaged or hostile file in the shared folder is harmless', async (t) => {
  const { cfg, b, a } = await day(t), dir = path.join(cfg.dir, 'record', KEY), before = JSON.stringify((await b.data()).threads);
  const put = (n, v) => fs.writeFileSync(path.join(dir, n), typeof v === 'string' ? v : JSON.stringify(v));
  put('sorted-bad1.json', '{"set": {"f.x'); put('figma-bad2.json', ''); put('figma-bad3.json', '[]'); put('sorted-bad4.json', { set: null });
  put('sorted-bad5.json', { set: { __proto__: ['x', 9], 'f.__proto__.name': ['x', 9], 'f.a.name': [{}, 9], 'f.b.name': ['x'.repeat(999), 9], ['t.' + a]: ['../..', 9], 'v.q.spot': ['junk', 9], 'zz': ['x', 9], 'f.c.parent': 5 } });
  put('figma-bad6.json', { comments: [null, 5, { id: 'x' }, { id: 'y', texts: 'no' }], places: { __proto__: { frame: 'x' }, 'a b': 1 }, log: 7 });
  assert.equal(JSON.stringify((await b.data()).threads), before);
  assert.equal({}.frame, undefined);
  put('sorted-loop.json', { set: { 'f.aa.name': ['A', 9e15], 'f.aa.parent': ['bb', 9e15], 'f.bb.name': ['B', 9e15], 'f.bb.parent': ['aa', 9e15] } });
  assert.ok((await b.data()).functions.some((f) => f.name === 'A' && true), 'two functions inside each other do not hang it');
});

test('nothing private is in the repository', () => {
  const { execFileSync } = require('child_process');
  let files; try { files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => f && /\.(js|json|md|html|txt|yml|cs|swift|ps1|sh|bat|command|plist)$/.test(f) && fs.existsSync(path.join(root, f))); } catch (e) { return; }
  files.forEach((f) => {
    const s = fs.readFileSync(path.join(root, f), 'utf8');
    [...s.matchAll(/figd_[\w-]{12,}/g)].forEach((m) => assert.ok(/^figd_(made-up|somebody|wrong)/.test(m[0]), f + ' holds something like a token'));
    assert.ok(!/[\w.+-]+@(gmail|outlook|hotmail|yahoo|icloud)\.[a-z]+/i.test(s.replace(/you@gmail\.com/g, '')), f + ' holds an e-mail address');
    assert.ok(!/C:\\Users\\(?!you\b)[A-Za-z]|\/Users\/(?!you\b|someone\b)[A-Za-z]+\//.test(s.replace(/\\\\/g, '\\')), f + ' holds a path of a person');
    [...s.matchAll(/figma\.com\/(?:design|file)\/([A-Za-z0-9]{20,})/g)].forEach((m) => assert.ok(/DEMO|MadeUp|abcDEF/.test(m[1]), f + ' links to a real Figma file: ' + m[1].slice(0, 4)));
  });
});

test('when the app that started it goes away, the engine stops', async () => {
  const run = spawn(process.execPath, [path.join(root, 'cli', 'designtrace.js')], { env: { ...process.env, DESIGNTRACE_HOME: tempFolder(), DESIGNTRACE_PORT: '0', DESIGNTRACE_HELD: '1', DESIGNTRACE_NO_BROWSER: '1' }, stdio: ['pipe', 'pipe', 'pipe'] });
  await new Promise((r, no) => { run.stdout.once('data', r); run.once('exit', no); });
  const code = new Promise((r) => run.once('exit', r));
  run.stdin.end();
  assert.equal(await code, 0);
});
