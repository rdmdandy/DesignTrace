const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../core/core.js');
const { Workbook } = require('../cli/workbook.js');
const scenario = require('../sample/scenario.js');

const S = scenario.settings;
const sync = (wb, figma, now, settings) => {
  const plan = core.fhPlanSync({ tabs: wb.read(), figma, settings: settings || S, now });
  wb.apply(plan.ops);
  return plan;
};
const resyncer = (wb, now) => () => sync(wb, null, now);

function playScenario(upTo) {
  const wb = new Workbook();
  const plans = [];
  scenario.syncs.slice(0, upTo).forEach((s, i) => {
    plans.push(sync(wb, s.figma, s.now));
    scenario.filing[i](wb, resyncer(wb, s.now));
  });
  return { wb, plans };
}
const inboxRow = (wb, id) => wb.tabs.Inbox.find((r) => r[0] === id);
const logOf = (wb, type) => wb.tabs.Log.filter((r) => r[3] === type);

test('first sync imports every thread once', () => {
  const { wb, plans } = playScenario(1);
  assert.equal(wb.tabs.Inbox.length, 4);
  assert.equal(wb.tabs.Raw.length, 4);
  assert.equal(plans[0].firstSync, true);
  assert.equal(logOf(wb, 'First import').length, 1);
  assert.equal(inboxRow(wb, '1001')[9], 'Open');
  assert.equal(inboxRow(wb, '1001')[13], 'Card form');
  assert.equal(inboxRow(wb, '1004')[13], '', 'a comment pinned to the canvas has no frame');
});

test('syncing again with nothing new writes nothing', () => {
  const wb = new Workbook();
  const s = scenario.syncs[0];
  sync(wb, s.figma, s.now);
  const again = core.fhPlanSync({ tabs: wb.read(), figma: s.figma, settings: S, now: '2026-03-04T15:00:00.000Z' });
  assert.deepEqual(again.ops.filter((o) => o.tab !== 'Timeline'), []);
  wb.apply(again.ops);
  const third = core.fhPlanSync({ tabs: wb.read(), figma: s.figma, settings: S, now: '2026-03-04T15:05:00.000Z' });
  assert.deepEqual(third.ops, []);
});

test('the 5pm check: replies, resolved, edited and new comments all show up', () => {
  const { wb, plans } = playScenario(2);
  assert.equal(plans[1].summary, '1 new comment, 3 new replies, 2 resolved, 1 edited');
  assert.equal(wb.tabs.Inbox.length, 5, 'one row per thread, no duplicates');
  assert.equal(inboxRow(wb, '1001')[9], 'Resolved 2026-03-04 16:35');
  assert.equal(inboxRow(wb, '1001')[10], '2');
  assert.equal(inboxRow(wb, '1001')[12], 'Amy, Ben', 'a thumbs-up and an "Agreed" reply both count');
  assert.equal(inboxRow(wb, '1002')[9], 'Open', 'still an open question');
  assert.match(inboxRow(wb, '1002')[4], /Visa and Mastercard only/);
});

test('an edit keeps the old text in the Log', () => {
  const { wb } = playScenario(2);
  const edited = logOf(wb, 'Edited');
  assert.equal(edited.length, 1);
  assert.equal(edited[0][8], 'Can we show card brand logos?');
  assert.match(edited[0][7], /Visa and Mastercard only/);
});

test('the bot never changes what the designer typed', () => {
  const { wb } = playScenario(3);
  assert.equal(inboxRow(wb, '1002')[5], 'Checkout/Payment/Card form', 'typed spacing is left alone');
  assert.equal(inboxRow(wb, '1001')[8], 'CVV sits beside expiry: fewer missed fields');
  const fn = wb.tabs.Functions.map((r) => r[0]);
  assert.equal(fn.filter((p) => /Card form/.test(p)).length, 1, 'both spellings are one function');
});

test('a new comment on a frame you already filed is pre-filled', () => {
  const { wb } = playScenario(2);
  assert.equal(inboxRow(wb, '1008')[5], 'Checkout / Payment / Card form');
});

test('a comment deleted in Figma is kept and flagged, never removed', () => {
  const { wb } = playScenario(3);
  assert.equal(inboxRow(wb, '1003')[9], 'No longer in Figma');
  assert.equal(wb.tabs.Raw.find((r) => r[0] === '1003')[10], 'missing');
  assert.equal(logOf(wb, 'No longer in Figma').length, 1);
  const s = scenario.syncs[1];
  sync(wb, s.figma, '2026-03-05T10:00:00.000Z');
  assert.equal(inboxRow(wb, '1003')[9], 'Open');
  assert.equal(logOf(wb, 'Back in Figma').length, 1);
});

test('reopened threads are logged', () => {
  const { wb } = playScenario(2);
  const s = scenario.syncs[1];
  const comments = s.figma.comments.map((c) => (c.id === '1001' ? { ...c, resolved_at: null } : c));
  sync(wb, { ...s.figma, comments }, '2026-03-04T18:00:00.000Z');
  assert.equal(inboxRow(wb, '1001')[9], 'Open');
  assert.equal(logOf(wb, 'Reopened').length, 1);
});

test('rows are found by Thread ID, so sorting the sheet is safe', () => {
  const { wb } = playScenario(1);
  wb.tabs.Inbox.reverse();
  sync(wb, scenario.syncs[1].figma, scenario.syncs[1].now);
  assert.equal(wb.tabs.Inbox.length, 5);
  assert.equal(inboxRow(wb, '1001')[9], 'Resolved 2026-03-04 16:35');
  assert.equal(inboxRow(wb, '1001')[5], 'Checkout / Payment / Card form');
  assert.equal(new Set(wb.tabs.Inbox.map((r) => r[0])).size, 5);
});

test('timeline: time order is kept, "about v1" survives after v2 exists', () => {
  const { wb } = playScenario(3);
  sync(wb, null, '2026-03-05T09:10:00.000Z');
  const rows = wb.tabs.Timeline.filter((r) => r[0] === 'Checkout / Payment / Card form');
  const types = rows.map((r) => r[3] + (r[3] === 'Version' ? ' ' + r[1] : ''));
  assert.deepEqual(types, ['Function', 'Version v1', 'Comment', 'Comment', 'Reply', 'Reply',
    'Version v2', 'Decision', 'Comment', 'Version v3', 'Reply']);
  const back = rows.find((r) => /better on mobile/.test(r[5]));
  assert.equal(back[1], 'v2', 'v2 was current when Ben commented');
  assert.equal(back[7], 'v1', 'but he was talking about v1');
  assert.equal(back[8], 'v3');
  const v2 = rows.find((r) => r[3] === 'Version' && r[1] === 'v2');
  assert.match(v2[5], /CVV moved beside expiry/);
  assert.match(v2[5], /because of Amy/);
  assert.equal(v2[9], 'Amy, Ben');
  const whens = rows.slice(1).map((r) => r[2]);
  assert.deepEqual(whens, whens.slice().sort(), 'strictly chronological');
});

test('a bigger function records which smaller functions it holds', () => {
  const { wb } = playScenario(3);
  sync(wb, null, '2026-03-05T09:10:00.000Z');
  const contents = wb.tabs.Timeline.filter((r) => r[0] === 'Checkout / Payment' && r[3] === 'Contents');
  assert.equal(contents.length, 1);
  assert.match(contents[0][5], /now: Card form, Wallet/);
  wb.tabs.Functions.push(['Checkout / Payment / Split pay', '', '2026-03-09', '', '', '', '', '', '']);
  sync(wb, null, '2026-03-09T09:00:00.000Z');
  const later = wb.tabs.Timeline.filter((r) => r[0] === 'Checkout / Payment' && r[3] === 'Contents');
  assert.equal(later.length, 2);
  assert.match(later[1][5], /Contents v2: \+ Split pay/);
  assert.match(later[1][5], /now: Card form, Split pay, Wallet/);
});

test('parents of a nested function are created, at any depth', () => {
  const wb = new Workbook();
  sync(wb, scenario.syncs[0].figma, scenario.syncs[0].now);
  wb.edit('Inbox', 0, '1001', { 5: 'App / Checkout / Payment / Card / CVV' });
  sync(wb, null, scenario.syncs[0].now);
  assert.deepEqual(wb.tabs.Functions.map((r) => r[0]), ['App', 'App / Checkout', 'App / Checkout / Payment',
    'App / Checkout / Payment / Card', 'App / Checkout / Payment / Card / CVV']);
});

test('offline: no Figma data means no false deletions, and edits still reach the Timeline', () => {
  const { wb } = playScenario(1);
  const before = JSON.stringify(wb.tabs.Raw);
  const plan = sync(wb, null, '2026-03-04T15:00:00.000Z');
  assert.equal(plan.events.length, 0);
  assert.equal(JSON.stringify(wb.tabs.Raw), before);
  assert.ok(wb.tabs.Timeline.some((r) => r[3] === 'Comment'));
});

test('grouping: day, week, hour and N-hour blocks', () => {
  const at = '2026-03-04T14:32:00.000Z';
  const b = (bucket, timeZone) => core.fhBucket(at, core.fhSettings({ bucket, timeZone: timeZone || 'UTC' }));
  assert.equal(b('day'), '2026-03-04 Wed');
  assert.equal(b('week'), '2026-W10');
  assert.equal(b('hour'), '2026-03-04 14:00');
  assert.equal(b('4h'), '2026-03-04 12:00-16:00');
  assert.equal(b('nonsense'), '2026-03-04 Wed');
  assert.equal(b('day', 'Asia/Hong_Kong'), '2026-03-04 Wed');
  assert.equal(core.fhBucket('2026-03-04T20:00:00Z', core.fhSettings({ bucket: 'day', timeZone: 'Asia/Hong_Kong' })),
    '2026-03-05 Thu', 'late evening UTC is already the next day in Hong Kong');
  assert.equal(core.fhBucket('2027-01-01T10:00:00Z', core.fhSettings({ bucket: 'week' })), '2026-W53');
});

test('changing the grouping rewrites only the Bucket column', () => {
  const { wb } = playScenario(1);
  const plan = sync(wb, scenario.syncs[0].figma, scenario.syncs[0].now, { ...S, bucket: 'hour' });
  assert.equal(inboxRow(wb, '1001')[1], '2026-03-04 14:00');
  assert.equal(plan.events.length, 0);
  assert.equal(inboxRow(wb, '1001')[5], 'Checkout / Payment / Card form');
});

test('figma links: design files and branches yes, FigJam / Slides / Make no', () => {
  assert.equal(core.fhParseFigmaUrl('https://www.figma.com/design/AbC123xyz/My-file?node-id=0-1').key, 'AbC123xyz');
  assert.equal(core.fhParseFigmaUrl('https://www.figma.com/file/AbC123xyz/Old-style').key, 'AbC123xyz');
  assert.equal(core.fhParseFigmaUrl('https://www.figma.com/design/AbC123xyz/branch/BrN456/My-file').key, 'BrN456');
  assert.equal(core.fhParseFigmaUrl('AbCdEfGhIjKlMnOpQrStUv').key, 'AbCdEfGhIjKlMnOpQrStUv');
  assert.match(core.fhParseFigmaUrl('https://www.figma.com/board/AbC123xyz/Jam').error, /Only Figma Design/);
  assert.match(core.fhParseFigmaUrl('https://www.figma.com/make/AbC123xyz/App').error, /Only Figma Design/);
  assert.ok(core.fhParseFigmaUrl('https://example.com/x').error);
});

test('the Apps Script file is in step with the source', () => {
  const fs = require('fs');
  const path = require('path');
  const { build } = require('../scripts/build.js');
  const dist = fs.readFileSync(path.join(__dirname, '..', 'google-sheet', 'Code.gs'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(dist, build(), 'run: node scripts/build.js');
});

test('optional labels: Area and Action are the person\'s columns, offered as lists, never written by the bot', () => {
  const inbox = core.FH_SCHEMA.find((s) => s.name === 'Inbox');
  assert.deepEqual(inbox.headers.slice(18), ['Area', 'Action']);
  assert.deepEqual(inbox.userCols, [5, 6, 7, 8, 18, 19]);
  assert.ok(inbox.lists[18].includes('UX') && inbox.lists[19].includes('Decision required'));
  assert.equal(inbox.headers.indexOf('Link'), 17, 'the columns before them did not move');

  const { wb } = playScenario(1);
  assert.ok(wb.tabs.Inbox.every((r) => r.length === 20 && r[18] === '' && r[19] === ''));
  inboxRow(wb, '1001')[18] = 'UX';
  inboxRow(wb, '1001')[19] = 'My own label';
  const plan = sync(wb, scenario.syncs[1].figma, scenario.syncs[1].now);
  assert.ok(plan.ops.filter((o) => o.tab === 'Inbox' && o.op === 'set').every((o) => o.col + o.values[0].length - 1 <= 18), 'writes stop before the label columns');
  assert.deepEqual(inboxRow(wb, '1001').slice(18), ['UX', 'My own label']);
});
