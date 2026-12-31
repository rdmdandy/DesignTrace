/** What Figma says, and what changed since last time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../core/core.js');

test('figma links: design files and branches yes, FigJam / Slides / Make no', () => {
  const key = (u) => core.fhParseFigmaUrl(u);
  assert.equal(key('https://www.figma.com/design/AbC123def456ghi/Name?node-id=1-2').key, 'AbC123def456ghi');
  assert.equal(key('https://www.figma.com/file/AbC123def456ghi/Name').key, 'AbC123def456ghi');
  assert.equal(key('https://www.figma.com/design/AbC123def456ghi/branch/XyZ987/Name').key, 'XyZ987');
  assert.equal(key(' AbC123def456ghi ').key, 'AbC123def456ghi');
  ['board', 'slides', 'make', 'proto'].forEach((k) => assert.match(key('https://www.figma.com/' + k + '/AbC123def456ghi/x').error, /Design files/));
  ['', 'hello', 'https://example.com'].forEach((u) => assert.ok(key(u).error));
});

test('reactions: names with odd characters come back whole', () => {
  const list = [['Amy', ':+1:'], ['Smith; John', ':x:'], ['A|B', ':eyes:'], ['名前', ':thinking_face:'], ['x:y', ':+1::skin-tone-2:']].map(([handle, emoji]) => ({ user: { handle }, emoji }));
  const c = core.fhNormalizeComment({ id: 1, created_at: '2026-03-04T14:00:00Z', message: ' a\r\nb ', reactions: list.concat(list) });
  assert.deepEqual(core.fhReactionsList(c.reactions).map((r) => r.user + ' ' + r.emoji).sort(), list.map((r) => r.user.handle + ' ' + r.emoji).sort());
  assert.equal(c.message, 'a\nb');
  assert.deepEqual(core.fhReactionsList(''), []);
});

test('odd answers: no user, bad dates, the same comment twice', () => {
  const c = core.fhNormalizeComment({ id: 7, created_at: 'nonsense', message: null });
  assert.deepEqual([c.author, c.created, c.message, c.threadId], ['Unknown', '', '', '7']);
  assert.equal(core.fhDiff({}, [c, c], '2026-03-04T15:00:00.000Z').raw.length, 1);
});
