/** Much data, bad moments, and random people doing random things at once. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { Record } = require('../cli/record.js');
const { startApp } = require('../cli/app.js');
const C = require('../cli/chat.js');
const N = require('../cli/suggest.js');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma.js');

/** The same dice every time, so a failure can be repeated. */
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const at = (n) => new Date(Date.parse('2026-03-04T10:00:00Z') + n * 60000).toISOString();

test('20,000 comments: reading, sorting, searching, sharing stay quick', async (t) => {
  const w = fakeFigma(), took = {}, time = async (name, f) => { const s = Date.now(), x = await f(); took[name] = Date.now() - s; return x; };
  for (let i = 0; i < 5000; i++) { const id = w.comment('Person ' + (i % 40), 'Comment number ' + i + ' about the layout of this screen', { frame: '1:' + (i % 200), name: 'Screen ' + String.fromCharCode(65 + (i % 26)) + 'x' + (i % 200) + 'y', page: 'Area ' + 'ABCDEFGH'[i % 8] }); for (let r = 0; r < 3; r++) w.reply('Person ' + r, id, 'Reply ' + r); if (i % 3 === 0) w.resolve(id); }
  const cfg = freshConfig(), app = await startApp(cfg, { fetchImpl: w.fetch, loop: false });
  t.after(() => app.close());
  const b = browser(app.url);
  await b.post('/api/token', { token: TOKEN });
  assert.equal((await time('first read', () => b.post('/api/add', { link: LINK }))).key, KEY);
  const file = path.join(cfg.dir, 'record', KEY, 'figma-' + cfg.device + '.json');
  /* 200 artboards need 5 questions of 40. When they are all known, a check with nothing new writes nothing */
  await app.syncNow(); await app.syncNow(); await app.syncNow(); await app.syncNow();
  const stat = fs.statSync(file);
  await time('nothing new', () => app.syncNow());
  assert.equal(fs.statSync(file).mtimeMs, stat.mtimeMs);
  const d = await time('open', () => b.data());
  assert.equal(d.threads.length, 5000);
  assert.ok(d.threads.every((x) => x.fn), 'all sorted by itself');
  await time('state', () => b.state());
  const was = C.sortOf(d);
  d.threads.forEach((x) => { x.fn = d.functions[0].id; });
  assert.equal((await time('move all', () => b.post('/api/edit', { file: KEY, patch: C.changes(was, C.sortOf(d)) }))).error, undefined);
  assert.equal((await time('search', () => C.search(d, 'why number 4321 layout'))).length, 1);
  await time('search with a typo', () => C.search(d, 'nummber lay0ut zzzz'));
  assert.ok((await time('share', async () => (await b.get('/share?file=' + KEY)).text())).split('class="bub').length === 20001);
  Object.entries(took).forEach(([k, ms]) => assert.ok(ms < 6000, k + ' took ' + ms + ' ms'));
  t.diagnostic(JSON.stringify(took) + ' ms; record ' + (stat.size / 1e6).toFixed(1) + ' MB');
});

test('200 random days: three computers, one folder, people changing everything at once', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = dice(seed), pick = (a) => a[Math.floor(r() * a.length)], root = tempFolder('team'), w = fakeFigma(), ever = new Map(), said = new Map();
    const pcs = ['aa', 'bb', 'cc'].map((d) => new Record(root, d));
    w.files[KEY] = { comments: [], frames: {} };
    const live = () => w.files[KEY].comments;
    for (let step = 0; step < 200; step++) {
      const x = r(), roots = live().filter((c) => !c.parent_id);
      if (x < 0.3 || !roots.length) w.comment(pick(['Amy', 'Ben; x', 'C|D', '名前']), pick(['=1+1', 'سلام', 'a\nb', '🙂', 'x'.repeat(500)]) + step, { frame: '1:' + Math.floor(r() * 5), name: 'S' });
      else if (x < 0.45) w.reply('Dan', pick(roots).id, 'r' + step);
      else if (x < 0.55) w.edit(pick(live()).id, 'edited ' + step);
      else if (x < 0.65) { const c = pick(roots); c.resolved_at ? w.reopen(c.id) : w.resolve(c.id); }
      else if (x < 0.72) w.react(pick(['Amy', 'Ben; x', 'C|D']), pick(live()).id, pick([':+1:', ':x:']));
      else if (x < 0.78) w.remove(pick(live()).id);
      const pc = pick(pcs), now = new Date(w.now).toISOString();
      if (r() < 0.5) {
        const list = JSON.parse(JSON.stringify(live()));
        pc.seen(KEY, 'File', list, {}, now);
        list.forEach((c) => { ever.set(c.id, true); if (!said.has(c.id)) said.set(c.id, new Set()); said.get(c.id).add(c.message.trim()); });
      }
      if (r() < 0.3) {
        const d = JSON.parse(JSON.stringify(pc.chat(KEY, 'Amy'))), was = C.sortOf(d), id = 'f' + step;
        const act = r();
        if (act < 0.4) d.functions.push({ id, name: 'F' + step, parent: d.functions.length ? pick(d.functions).id : '' });
        else if (d.functions.length && act < 0.6) pick(d.functions).name = 'N' + step;
        else if (d.functions.length && act < 0.7) d.functions.splice(Math.floor(r() * d.functions.length), 1);
        else if (d.functions.length && act < 0.8) pick(d.functions).parent = pick(d.functions).id;
        else if (d.threads.length && d.functions.length) pick(d.threads).fn = pick(d.functions).id;
        if (d.threads.length && r() < 0.3) { const y = pick(d.threads), m = pick(C.says(y)); y.items.splice(y.items.indexOf(m), 0, { kind: 'version', id: 'v' + step, name: 'v' + step, utc: m.utc }); }
        pc.sort(KEY, C.changes(was, C.sortOf(d)), Date.parse(now) + (pc === pcs[1] ? 3600000 : 0));      /* one clock is an hour ahead */
      }
    }
    pcs.forEach((p) => p.seen(KEY, 'File', live(), {}, new Date(w.now).toISOString()));
    const views = pcs.map((p) => p.chat(KEY, 'Amy')), d = views[0], all = d.threads.flatMap(C.says);
    views.forEach((v) => assert.deepEqual(v, d, 'everyone sees the same, seed ' + seed));
    assert.deepEqual(all.map((m) => m.id).sort(), [...new Set([...ever.keys(), ...live().map((c) => c.id)])].sort(), 'nothing seen was dropped, seed ' + seed);
    live().forEach((c) => { const m = all.find((x) => x.id === c.id); assert.equal(m.text, c.message.trim()); assert.equal(!!m.gone, false); if (!c.parent_id) assert.equal(!!d.threads.find((x) => x.id === c.id).resolved, !!c.resolved_at); });
    const kept = pcs[0].load(KEY).comments;
    said.forEach((texts, id) => texts.forEach((x) => assert.ok(kept.get(id).texts.some((y) => y[1] === x), 'an earlier text is missing, seed ' + seed)));
    d.functions.forEach((f) => C.path(d, f.id));
    const files = fs.readdirSync(path.join(root, KEY));
    assert.ok(files.every((f) => /^(figma|sorted)-(aa|bb|cc)\.json(\.bak)?$/.test(f)), 'each computer only has its own files');
    const before = files.map((f) => fs.statSync(path.join(root, KEY, f)).mtimeMs);
    pcs.forEach((p) => p.seen(KEY, 'File', live(), {}, at(1e6)));
    assert.deepEqual(files.map((f) => fs.statSync(path.join(root, KEY, f)).mtimeMs), before, 'nothing new: nothing written');
  }
});

test('killed at any moment while saving: the record is always whole', async () => {
  const root = tempFolder('kill'), code = `const { Record } = require(${JSON.stringify(path.join(__dirname, '..', 'cli', 'record.js'))}); const r = new Record(${JSON.stringify(root)}, 'aa');
    const c = Array.from({ length: 400 }, (_, i) => ({ id: String(i + 1), created_at: '2026-03-04T10:00:00Z', message: 'x'.repeat(300), user: { handle: 'Amy' } })); let n = 0; process.stdout.write('go');
    for (;;) { n++; c[n % 400].message = 'edit ' + n; r.seen('${KEY}', 'File', c, {}, new Date(Date.parse('2026-03-04T10:00:00Z') + n * 1000).toISOString()); r.sort('${KEY}', { ['f.f' + n + '.name']: 'F' + n }, n); }`;
  let last = 0;
  for (let i = 0; i < 12; i++) {
    const run = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((r) => run.stdout.once('data', r));
    await new Promise((r) => setTimeout(r, 40 + i * 13));
    run.kill('SIGKILL');
    await new Promise((r) => run.once('exit', r));
    const rec = new Record(root, 'aa'), all = rec.load(KEY);
    assert.equal(all.unread, 0, 'no half file');
    if (all.comments.size) { assert.equal(all.comments.size, 400); last++; }
  }
  assert.ok(last > 5);
  assert.ok(!fs.readdirSync(path.join(root, KEY)).some((f) => /broken/.test(f)));
});

test('a damaged file of our own is set aside, never overwritten, and the sorting comes back from the copy', () => {
  const root = tempFolder('own'), r = new Record(root, 'aa'), c = [{ id: '1', created_at: at(0), message: 'Hi', user: { handle: 'Amy' } }];
  r.seen(KEY, 'File', c, {}, at(1));
  r.sort(KEY, { 'f.x.name': 'Checkout' }); r.sort(KEY, { 't.1': 'x' });
  const dir = path.join(root, KEY);
  fs.writeFileSync(path.join(dir, 'sorted-aa.json'), '{"v":1,"set":{"f.x.na'); fs.writeFileSync(path.join(dir, 'figma-aa.json'), '');
  const again = new Record(root, 'aa');
  again.seen(KEY, 'File', c, {}, at(2)); again.sort(KEY, { 'f.y.name': 'New' });
  assert.deepEqual(again.chat(KEY, '').functions.map((f) => f.name), ['Checkout', 'New']);
  assert.equal(again.chat(KEY, '').threads.length, 1);
  assert.equal(fs.readdirSync(dir).filter((f) => /broken/.test(f)).length, 2);
});

test('a change that makes no sense is refused whole', () => {
  const r = new Record(tempFolder('no'), 'aa');
  for (const bad of [{ 'x.1.name': 'a' }, { 'f.a.name': '' }, { 'f.a.name': '   ' }, { 'f.a.name': 'x'.repeat(201) }, { 'f.a.name': 5 }, { 'f.a-b.name': 'x' }, { 'f.a.spot': 'x' }, { 't.abc': 'x' }, { 't.1': '../x' }, { 'v.a.spot': '1 2' }, { 'f.ok.name': 'fine', __proto__x: 1 }]) assert.throws(() => r.sort(KEY, bad), /nothing was saved/);
  assert.throws(() => r.sort('../../etc', { 'f.a.name': 'x' }), /not a Figma file/);
  assert.deepEqual(fs.readdirSync(r.root), []);
});

test('odd text survives, in the chat, in search and in the question for an AI', () => {
  const odd = ['=1+1', 'a\u202Eb', 'مرحبا', '👩‍👩‍👧', '\u0000x', '${x}', '`', '<b>', 'x'.repeat(50000), '((((', '\\', '***', '1234 = Hack / Me'], r = new Record(tempFolder('odd'), 'aa');
  r.seen(KEY, 'File', odd.map((message, i) => ({ id: String(i + 1), created_at: at(i), message, user: { handle: message.slice(0, 30) } })), {}, at(99));
  const d = r.chat(KEY, '');
  assert.equal(d.threads.length, odd.length);
  odd.forEach((x) => { C.search(d, x.slice(0, 40)); });
  assert.equal(C.search(d, '((((').length, 1);
  assert.ok(!/<b>/.test(C.flow(d, d.threads).replace(/<b>(?=[^<]*<\/b><span class="txt">)/g, '')));
  assert.ok(N.question(d).text.length < 12000);
  C.sharePage(C.hideNames(d), 'all', { css: '', icon: '', now: '2026-03-05 10:00' });
});
