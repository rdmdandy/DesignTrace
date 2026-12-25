/**
 * A sync that is cut short (computer sleeps, network drops, Google refuses a
 * request, the script hits its time limit) must never cost history.
 *
 * Every sync of the sample review is stopped after each possible write, then
 * run again. The result has to be what an undisturbed sync gives: nothing
 * lost, nothing logged twice, and the old text of an edited comment kept.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../core/core.js');
const { Workbook } = require('../cli/workbook.js');
const dt = require('../cli/designtrace.js');
const scenario = require('../sample/scenario.js');
const { CLIENT, LINK, fakeWorld, freshConfig, browser } = require('../sample/fake-world.js');

const S = scenario.settings;
const copy = (x) => JSON.parse(JSON.stringify(x));
const plan = (wb, figma, now) => core.fhPlanSync({ tabs: wb.read(), figma, settings: S, now });
const eventKey = (r) => [r[3], r[4], r[5], r[6], r[7], r[8]].join(' | ');

/** The workbook just before sync number n of the sample review, filing included. */
function before(n) {
  const wb = new Workbook();
  scenario.syncs.slice(0, n).forEach((s, i) => {
    wb.apply(plan(wb, s.figma, s.now).ops);
    scenario.filing[i](wb, () => wb.apply(plan(wb, null, s.now).ops));
  });
  return wb;
}

test('the order of writes: the Log first, the stored copy of the comments last', () => {
  scenario.syncs.forEach((s, n) => {
    const ops = plan(before(n), s.figma, s.now).ops;
    const tabsInOrder = ops.map((o) => o.tab);
    assert.equal(tabsInOrder[0], 'Log', 'sync ' + (n + 1));
    const firstRaw = tabsInOrder.indexOf('Raw');
    assert.ok(firstRaw > 0 && tabsInOrder.slice(firstRaw).every((t) => t === 'Raw'), 'sync ' + (n + 1) + ': ' + tabsInOrder.join(', '));
    assert.ok(!ops.some((o) => o.tab === 'Raw' && o.op === 'replace'), 'rows of the stored copy never move');
  });
});

test('stopped after any write and run again: same result as an undisturbed sync', () => {
  let cases = 0;
  scenario.syncs.forEach((s, n) => {
    const calm = before(n);
    const ops = plan(calm, s.figma, s.now).ops;
    calm.apply(ops);
    for (let done = 0; done < ops.length; done++) {
      const wb = before(n);
      wb.apply(copy(ops.slice(0, done)));        /* ...and here the sync dies */
      wb.apply(plan(wb, s.figma, s.now).ops);    /* the next one, a moment later */
      assert.deepEqual(wb.tabs, calm.tabs, 'sync ' + (n + 1) + ', stopped after ' + done + ' of ' + ops.length + ' writes');
      assert.equal(plan(wb, s.figma, s.now).ops.length, 0, 'and then it is quiet again');
      cases++;
    }
  });
  assert.ok(cases >= 15, 'covered ' + cases + ' interruption points');
});

test('stopped and only picked up ten minutes later: nothing lost, nothing logged twice', () => {
  scenario.syncs.forEach((s, n) => {
    const calm = before(n);
    const ops = plan(calm, s.figma, s.now).ops;
    calm.apply(ops);
    const later = new Date(Date.parse(s.now) + 10 * 60000).toISOString();
    for (let done = 0; done < ops.length; done++) {
      const wb = before(n);
      wb.apply(copy(ops.slice(0, done)));
      wb.apply(plan(wb, s.figma, later).ops);
      const where = 'sync ' + (n + 1) + ', stopped after ' + done + ' writes';
      assert.deepEqual(wb.tabs.Log.map(eventKey).sort(), calm.tabs.Log.map(eventKey).sort(), where);
      assert.deepEqual(wb.tabs.Log.map((r) => r[0]), wb.tabs.Log.map((r, i) => String(i + 1)), where + ': Log numbers stay 1, 2, 3…');
      assert.deepEqual(wb.tabs.Raw.map((r) => r.slice(0, 11)), calm.tabs.Raw.map((r) => r.slice(0, 11)), where);
      assert.deepEqual(wb.tabs.Inbox.map((r) => r[0]), calm.tabs.Inbox.map((r) => r[0]), where + ': one Inbox row per thread');
      assert.deepEqual(wb.tabs.Inbox.map((r) => r.slice(4, 10)), calm.tabs.Inbox.map((r) => r.slice(4, 10)), where + ': what the person typed is intact');
    }
  });
});

test('the old text of an edited comment survives an interruption at any point', () => {
  const s = scenario.syncs[1];
  const reference = before(1);
  reference.apply(plan(reference, s.figma, s.now).ops);
  const edit = reference.tabs.Log.find((r) => r[3] === 'Edited');
  assert.ok(edit && edit[8], 'the sample review contains an edit, with its old text');
  const total = plan(before(1), s.figma, s.now).ops.length;
  for (let done = 0; done < total; done++) {
    const wb = before(1);
    wb.apply(copy(plan(wb, s.figma, s.now).ops.slice(0, done)));
    wb.apply(plan(wb, s.figma, s.now).ops);
    const edits = wb.tabs.Log.filter((r) => r[3] === 'Edited');
    assert.equal(edits.length, 1, 'stopped after ' + done);
    assert.equal(edits[0][8], edit[8]);
  }
});

test('a real repeat is still logged: resolved, reopened and resolved again', () => {
  const wb = new Workbook();
  const c = (resolved) => ({ id: '1', parent_id: '', user: { handle: 'Amy' }, created_at: '2026-03-04T10:00:00Z', resolved_at: resolved, message: 'Check this', client_meta: null, reactions: [] });
  const steps = [[null, '10:05'], ['2026-03-04T10:10:00Z', '10:15'], [null, '10:25'], ['2026-03-04T10:30:00Z', '10:35'], [null, '10:45'], ['2026-03-04T10:50:00Z', '10:55']];
  steps.forEach(([resolved, at]) => wb.apply(plan(wb, { comments: [c(resolved)] }, '2026-03-04T' + at + ':00Z').ops));
  assert.deepEqual(wb.tabs.Log.map((r) => r[3]), ['First import', 'New comment', 'Resolved', 'Reopened', 'Resolved', 'Reopened', 'Resolved']);
});

test('a damaged stored copy (a copied row, a gap) is repaired in one go', () => {
  const wb = before(1);
  wb.tabs.Raw.splice(1, 0, wb.tabs.Raw[0].slice(), new Array(13).fill(''));
  const s = scenario.syncs[1];
  const ops = plan(wb, s.figma, s.now).ops;
  assert.deepEqual(ops.filter((o) => o.tab === 'Raw').map((o) => o.op), ['replace']);
  wb.apply(ops);
  assert.equal(new Set(wb.tabs.Raw.map((r) => r[0])).size, wb.tabs.Raw.length, 'no copies left');
  assert.equal(plan(wb, s.figma, s.now).ops.length, 0);
});

/* ---------- the same, through the Google Sheets adapter: every request can be the one that fails ---------- */

async function connectedSheet(w, cfg) {
  const setup = await dt.startSetup(cfg, { fetchImpl: w.fetch });
  const b = browser(setup.url);
  await b.post('/api/client', { json: JSON.stringify(CLIENT) });
  const ask = new URL((await b.get('/google-start')).headers.get('location'));
  w.codes['code-1'] = { challenge: ask.searchParams.get('code_challenge'), redirect: ask.searchParams.get('redirect_uri') };
  await fetch(ask.searchParams.get('redirect_uri') + '/?code=code-1&state=' + ask.searchParams.get('state'), { redirect: 'manual' });
  await b.post('/api/token', { token: 'figd_good' });
  const added = await b.post('/api/add', { link: LINK });
  assert.equal(added.summary, '4 new comments');
  await setup.close();
  return cfg.settings.files[0].sheetId;
}

test('Google Sheets: any single failed request during a sync, then a retry, loses nothing', async () => {
  const s = scenario.syncs[1];
  const ctx = (w) => ({ fetchImpl: w.fetch, now: s.now });
  /* every cell of the sheet; the moment of the first import comes from the real clock, so it is masked */
  const cells = (w, id) => {
    const imported = [w.cell(id, 'Raw', 2, 12), w.cell(id, 'Log', 2, 2)];
    return JSON.stringify(Object.fromEntries(Object.keys(w.books[id].tabs).map((name) =>
      [name, w.body(id, name).map((row) => row.map((v) => (imported.includes(v) ? 'at import' : v)))])));
  };

  /* an undisturbed run, to know what is right and how many write requests a sync makes */
  const calm = fakeWorld();
  const calmCfg = freshConfig();
  const calmId = await connectedSheet(calm, calmCfg);
  calm.figma = s.figma;
  calm.calls.length = 0;
  await dt.syncAll(calmCfg, ctx(calm));
  const writes = calm.calls.filter((c) => /^POST sheets/.test(c)).length;
  assert.ok(writes >= 1);
  const right = cells(calm, calmId);
  assert.match(right, /Edited/);

  for (let failAt = 1; failAt <= writes; failAt++) {
    const w = fakeWorld(), cfg = freshConfig();
    const id = await connectedSheet(w, cfg);
    w.figma = s.figma;
    let seen = 0;
    const real = w.fetch;
    w.fetch = async (url, opts) => {
      const isWrite = /sheets\.googleapis/.test(url) && (opts || {}).method === 'POST';
      if (isWrite && ++seen === failAt) throw Object.assign(new TypeError('fetch failed'), { cause: new Error('network down') });
      return real(url, opts);
    };
    const [broken] = await dt.syncAll(cfg, ctx(w));
    assert.ok(broken.problem, 'request ' + failAt + ' of ' + writes + ' failed and that is reported');
    w.fetch = real;
    const [again] = await dt.syncAll(cfg, ctx(w));
    assert.equal(again.problem, '');
    assert.deepEqual(JSON.parse(cells(w, id)), JSON.parse(right), 'failed at request ' + failAt + ' of ' + writes + ', retried: same sheet as an undisturbed sync');
    const [quiet] = await dt.syncAll(cfg, ctx(w));
    assert.equal(quiet.writes, 0);
  }
});

test('Google Sheets: a busy sync that needs several requests, cut at each one', async () => {
  const comment = (i, over) => ({ id: String(7000 + i), parent_id: '', user: { handle: i % 2 ? 'Amy' : 'Ben' },
    created_at: new Date(Date.UTC(2026, 2, 4, 10, 0, i)).toISOString(), resolved_at: null, message: 'Comment ' + i, client_meta: null, reactions: [], ...over });
  const first = [], second = [];
  for (let i = 0; i < 150; i++) {
    first.push(comment(i));
    if (i % 10 === 9) continue;                                                        /* deleted in Figma */
    second.push(comment(i, i % 2 ? { message: 'Comment ' + i + ', reworded' } : i % 4 === 0 ? { resolved_at: '2026-03-04T16:00:00.000Z' } : {}));
  }
  for (let i = 150; i < 165; i++) second.push(comment(i));
  const now = '2026-03-04T17:00:00.000Z';
  const prepare = async () => {
    const w = fakeWorld(), cfg = freshConfig();
    w.figma = { comments: first, versions: [], frames: {} };
    const setup = await dt.startSetup(cfg, { fetchImpl: w.fetch });
    const b = browser(setup.url);
    await b.post('/api/client', { json: JSON.stringify(CLIENT) });
    const ask = new URL((await b.get('/google-start')).headers.get('location'));
    w.codes['code-1'] = { challenge: ask.searchParams.get('code_challenge'), redirect: ask.searchParams.get('redirect_uri') };
    await fetch(ask.searchParams.get('redirect_uri') + '/?code=code-1&state=' + ask.searchParams.get('state'), { redirect: 'manual' });
    await b.post('/api/token', { token: 'figd_good' });
    await b.post('/api/add', { link: LINK });
    await setup.close();
    w.figma = { comments: second, versions: [], frames: {} };
    return { w, cfg, id: cfg.settings.files[0].sheetId };
  };
  const cells = (w, id) => {
    const imported = [w.cell(id, 'Raw', 2, 12), w.cell(id, 'Log', 2, 2)];
    return Object.fromEntries(Object.keys(w.books[id].tabs).map((name) =>
      [name, w.body(id, name).map((row) => row.map((v) => (imported.includes(v) ? 'at import' : v)))]));
  };

  const calm = await prepare();
  calm.w.calls.length = 0;
  await dt.syncAll(calm.cfg, { fetchImpl: calm.w.fetch, now });
  const writes = calm.w.calls.filter((c) => /^POST sheets/.test(c)).length;
  assert.ok(writes >= 4, 'this sync takes several write requests (' + writes + ')');
  const right = cells(calm.w, calm.id);
  assert.equal(right.Log.filter((r) => r[3] === 'Edited').length, 60);
  assert.equal(right.Log.filter((r) => r[3] === 'No longer in Figma').length, 15);
  assert.equal(right.Raw.length, 165, 'deleted comments are kept');

  for (let failAt = 1; failAt <= writes; failAt++) {
    const { w, cfg, id } = await prepare();
    let seen = 0;
    const real = w.fetch;
    w.fetch = async (url, opts) => {
      if (/sheets\.googleapis/.test(url) && (opts || {}).method === 'POST' && ++seen === failAt) throw Object.assign(new TypeError('fetch failed'), { cause: new Error('network down') });
      return real(url, opts);
    };
    const [broken] = await dt.syncAll(cfg, { fetchImpl: w.fetch, now });
    assert.ok(broken.problem, 'request ' + failAt + ' failed and that is reported');
    w.fetch = real;
    const [again] = await dt.syncAll(cfg, { fetchImpl: w.fetch, now });
    assert.equal(again.problem, '');
    const got = cells(w, id);
    const where = 'failed at request ' + failAt + ' of ' + writes;
    assert.deepEqual(got.Raw, right.Raw, where);
    assert.deepEqual(got.Inbox, right.Inbox, where);
    assert.deepEqual(got.Log.map((r) => r.slice(3).join(' | ')).sort(), right.Log.map((r) => r.slice(3).join(' | ')).sort(), where + ': every event once, old texts kept');
    assert.deepEqual(got.Timeline, right.Timeline, where);
    assert.equal((await dt.syncAll(cfg, { fetchImpl: w.fetch, now }))[0].writes, 0, where + ': then quiet');
  }
});
