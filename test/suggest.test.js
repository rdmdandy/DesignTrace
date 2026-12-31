/** Names for functions: from Figma, or from the person's own AI. */
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../cli/suggest.js');
const figma = require('../cli/figma.js');

let n = 0;
const id = () => 'id' + (++n);
const say = (text) => [{ kind: 'say', id: 'm' + (++n), who: 'Amy Example', at: '2026-03-04 10:00', text }];
const file = (threads, functions) => ({ functions: functions || [], threads: threads.map((t, i) => ({ id: String(1000 + i), fn: '', frame: '', items: say('comment ' + i), ...t })) });

test('names that say nothing are not used; versions of one screen are one name', () => {
  ['Frame 12', 'Group', 'iPhone 14 & 15 Pro - 3', 'Desktop - 1', 'MacBook Air - 1', 'Page 1', 'WIP', '🚧', '12', '', 'Untitled', 'v2'].forEach((x) => assert.deepEqual(N.hint({ frame: x, above: [] }), [], x));
  ['Card form', '🚧 Card form', 'Card form v2', 'Card form - v1.2', 'Card form (V3)', 'Card form copy 2', 'Card form – Desktop', 'Card form - Mobile v3', 'Card form – Final FINAL', 'Card form – Exploration', 'Card form - 1440', '→ Card form - version 4'].forEach((x) => assert.deepEqual(N.hint({ frame: x, above: ['Page 1'] }), ['Card form'], x));
  ['Review', 'Overview', 'Mobile menu', 'Private', '付款', 'Paiement'].forEach((x) => assert.deepEqual(N.hint({ frame: x, above: [] }), [x]));
});

test('page and section become parents, the biggest text stands in for "Frame 12"', () => {
  assert.deepEqual(N.hint({ above: ['Checkout', 'Payment'], frame: 'Card form' }), ['Checkout', 'Payment', 'Card form']);
  assert.deepEqual(N.hint({ above: ['Checkout'], frame: 'Frame 12', heading: 'Pay by card' }), ['Checkout', 'Pay by card']);
  assert.deepEqual(N.hint({ above: ['Designs'], frame: 'Checkout / Card form / v2' }), ['Checkout', 'Card form']);
  assert.deepEqual(N.hint({ above: ['Checkout'], frame: 'checkout' }), ['Checkout']);
  assert.deepEqual([N.title({ frame: 'Frame 1', heading: 'Welcome' }), N.title({ frame: 'Frame 1' }), N.title({ frame: 'Card form v2' }), N.title({ gone: true })], ['Welcome', 'Frame 1', 'Card form v2', '']);
});

test('own AI: the question holds no names of people; the answer can only name things', () => {
  const d = file([{ frame: 'Card form' }, {}, {}, { fn: 'c' }], [{ id: 'c', name: 'Checkout', parent: '' }]), q = N.question(d);
  assert.equal(q.count, 3);
  assert.ok(!q.text.includes('Amy') && q.text.includes('- Checkout') && q.text.includes('1000 [Card form] comment 0') && !q.text.includes('comment 3'));
  const g = N.answer(d, 'Sure! Here you go:\n```\n1000 = Checkout / Card form\n| 1001 | **Checkout / Card form** |\n- 1002: <img src=x onerror=alert(1)>\n9999 = Not a thread\n1003 = Already sorted\n1000 = Twice\n```');
  assert.deepEqual(g.map((x) => [x.names, x.threads]), [[['Checkout', 'Card form'], ['1000', '1001']], [['<img src=x onerror=alert(1)'], ['1002']]]);
  N.apply(d, g.slice(0, 1), id);
  assert.deepEqual([d.functions.map((f) => f.name), d.threads[0].fn, d.threads[0].fn === d.threads[1].fn], [['Checkout', 'Card form'], 'id' + n, true]);
  assert.deepEqual(N.answer(d, 'I cannot help with that.'), []);
  assert.equal(N.question(file(Array.from({ length: 300 }, () => ({})))).left, 180);
});

test('a comment beside the artboards gets the nearest one, but not one that is far away', async () => {
  const box = (x) => ({ x, y: 0, width: 400, height: 800 }), doc = { document: { type: 'DOCUMENT', id: '0', children: [{ type: 'CANVAS', id: '1', name: 'Checkout', children: [{ type: 'FRAME', id: '2', name: 'Card form', absoluteBoundingBox: box(0) }, { type: 'FRAME', id: '3', name: 'Summary', absoluteBoundingBox: box(1000) }, { type: 'TEXT', id: '4', name: 'note', absoluteBoundingBox: box(600) }] }] } };
  const got = await figma.places(async () => ({ status: 200, json: async () => doc }), 't', 'MadeUpFile01', [], [{ id: '7', x: 450, y: 100 }, { id: '8', x: 950, y: 100 }, { id: '9', x: 90000, y: 0 }]);
  assert.deepEqual([got.c7.frame, got.c8.frame, got.c9.gone], ['Card form', 'Summary', true]);
});
