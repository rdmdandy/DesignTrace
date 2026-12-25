/** The terminal runner, with a pretend Figma. Runs on macOS, Windows and Linux in CI. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runOnce, parseCsv, parseArgs } = require('../cli/sync.js');
const scenario = require('../sample/scenario.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-'));

function fakeFigma(figma, fail) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, token: opts.headers['X-Figma-Token'] });
    if (fail === 'offline') { const e = new Error('fetch failed'); e.cause = { code: 'ENOTFOUND' }; throw e; }
    const kind = /\/comments/.test(url) ? 'comments' : /\/versions/.test(url) ? 'versions' : 'nodes';
    if (fail && fail[kind]) return { status: fail[kind], headers: { get: () => '120' }, json: async () => ({}) };
    const nodes = {};
    Object.keys(figma.frames).forEach((id) => { nodes[id] = { document: { name: figma.frames[id] } }; });
    const body = kind === 'comments' ? { comments: figma.comments }
      : kind === 'versions' ? { versions: figma.versions, pagination: {} } : { nodes };
    return { status: 200, headers: { get: () => null }, json: async () => body };
  };
  return { fetchImpl, calls };
}

const base = (dir) => ({ dir, token: 'figd_test', fileKey: scenario.FILE_KEY, timeZone: 'UTC', bucket: 'day', state: {} });
const csvRows = (dir, tab) => parseCsv(fs.readFileSync(path.join(dir, tab + '.csv'), 'utf8'));

test('terminal: sync, edit the CSV like a person would, sync again', async () => {
  const dir = tmp();
  const s0 = scenario.syncs[0], s1 = scenario.syncs[1];
  let r = await runOnce({ ...base(dir), fetchImpl: fakeFigma(s0.figma).fetchImpl, now: s0.now });
  assert.equal(r.summary, '4 new comments');
  assert.equal(r.problem, '');
  assert.equal(csvRows(dir, 'Inbox').length, 5, 'header + 4 threads');

  /* the designer opens Inbox.csv, types two functions, saves */
  const file = path.join(dir, 'Inbox.csv');
  const rows = csvRows(dir, 'Inbox');
  rows.find((x) => x[0] === '1001')[5] = 'Checkout / Payment / Card form';
  rows.find((x) => x[0] === '1001')[6] = 'v1';
  rows.find((x) => x[0] === '1002')[5] = 'Notes, with "quotes"\nand a second line';
  fs.writeFileSync(file, rows.map((x) => x.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n'));

  r = await runOnce({ ...base(dir), fetchImpl: fakeFigma(s1.figma).fetchImpl, now: s1.now });
  assert.equal(r.summary, '1 new comment, 3 new replies, 2 resolved, 1 edited');
  const inbox = csvRows(dir, 'Inbox');
  assert.equal(inbox.length, 6);
  assert.equal(inbox.find((x) => x[0] === '1001')[5], 'Checkout / Payment / Card form');
  assert.equal(inbox.find((x) => x[0] === '1001')[9], 'Resolved 2026-03-04 16:35');
  assert.equal(inbox.find((x) => x[0] === '1002')[5], 'Notes, with "quotes"\nand a second line');
  assert.ok(csvRows(dir, 'Timeline').some((x) => x[3] === 'Comment' && x[4] === 'Amy'));
  assert.ok(!fs.existsSync(path.join(dir, 'workbook.json.tmp')), 'no half-written file left behind');
  assert.ok(!fs.readFileSync(path.join(dir, 'workbook.json'), 'utf8').includes('figd_test'), 'the token is never written to disk');
});

test('terminal: offline and Figma errors keep the record and catch up later', async () => {
  const dir = tmp();
  const s0 = scenario.syncs[0], s1 = scenario.syncs[1];
  await runOnce({ ...base(dir), fetchImpl: fakeFigma(s0.figma).fetchImpl, now: s0.now });
  const before = fs.readFileSync(path.join(dir, 'workbook.json'), 'utf8');

  let r = await runOnce({ ...base(dir), fetchImpl: fakeFigma(s0.figma, 'offline').fetchImpl, now: s1.now });
  assert.match(r.problem, /Offline/);
  assert.equal(fs.readFileSync(path.join(dir, 'workbook.json'), 'utf8'), before);

  const state = {};
  r = await runOnce({ ...base(dir), state, fetchImpl: fakeFigma(s0.figma, { comments: 429 }).fetchImpl, now: s1.now });
  assert.match(r.problem, /slow down/);
  assert.equal(state.retryAfter, 120, 'waits as long as Figma asks');
  for (const code of [401, 403]) {
    r = await runOnce({ ...base(dir), fetchImpl: fakeFigma(s0.figma, { comments: code }).fetchImpl, now: s1.now });
    assert.match(r.problem, /refused the token/);
  }

  r = await runOnce({ ...base(dir), fetchImpl: fakeFigma(s1.figma).fetchImpl, now: s1.now });
  assert.equal(r.problem, '');
  assert.equal(csvRows(dir, 'Inbox').length, 6, 'everything that happened while offline is there');
});

test('terminal: a damaged record file is reported, not silently replaced', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'workbook.json'), '{"tabs": {"Inbox": [[');
  await assert.rejects(runOnce({ ...base(dir), fetchImpl: fakeFigma(scenario.syncs[0].figma).fetchImpl }));
  assert.equal(fs.readFileSync(path.join(dir, 'workbook.json'), 'utf8'), '{"tabs": {"Inbox": [[');
});

test('terminal: arguments', () => {
  assert.deepEqual(parseArgs(['https://x', '--watch', '5', '--bucket', 'week', '--tz', 'Asia/Tokyo']),
    { link: 'https://x', watch: 5, bucket: 'week', timeZone: 'Asia/Tokyo' });
  assert.equal(parseArgs(['link', '--watch', 'abc']).watch, 10);
});
