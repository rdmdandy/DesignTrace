/** The chat bubbles and the one-file page people email to each other. */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const C = require('../cli/chat.js');
const { prototype, example } = require('../scripts/chat-prototype.js');

const evil = '<img src=x onerror=alert(1)>"\'&</style><script>alert(1)</script>';
const data = { file: evil, me: evil, functions: [{ id: '1', name: evil, parent: '' }, { id: '2', name: 'Inside', parent: '1' }, { id: '3', name: 'Other secret part', parent: '' }],
  threads: [{ id: 'a', fn: '2', frame: evil, resolved: '2026-03-04 16:35', items: [{ kind: 'say', who: evil, at: '2026-03-04 14:00', text: evil, likes: [evil], was: evil }, { kind: 'note', who: evil, at: '2026-03-04 14:01', text: evil }, { kind: 'version', v: evil, who: evil, at: '2026-03-04 14:02', text: evil }] },
    { id: 'b', fn: '3', frame: 'x', items: [{ kind: 'say', who: 'Amy', at: '2026-03-04 14:00', text: 'only for us' }] }] };

test('shared file: no script, nothing from outside, and comment text can never become code', () => {
  for (const html of [C.sharePage(data, 'all', { css: '', icon: '', now: '2026-03-05 10:00' }), example()]) {
    assert.ok(!/<script|<img|<iframe|<link|\son\w+\s*=\s*[^&]*>|javascript:|url\((?!"?data:|#)/i.test(html.replace(/&lt;[\s\S]*?&gt;/g, '')));
    assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
    assert.ok(!/https?:\/\//.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '').replace(/http%3A%2F%2Fwww\.w3\.org%2F2000%2Fsvg/g, '')));
  }
});

test('shared file: holds what was chosen and nothing else', () => {
  const one = C.sharePage(data, { fn: '1' }, { css: '', icon: '', now: '2026-03-05 10:00' });
  assert.ok(one.includes('Inside') && !one.includes('only for us') && !one.includes('Other secret part'));
  assert.deepEqual(C.pick(data, { thread: 'b' }).map((t) => t.id), ['b']);
  assert.equal(C.pick(data, 'all').length, 2);
});

test('people keep their own colour', () => {
  const d = { me: 'Dee', threads: [{ items: ['Amy', 'Ben', 'Dee', 'Chloe', 'Dan', 'Amy'].map((who, i) => ({ kind: 'say', who, at: '2026-03-04 14:0' + i })) }] };
  assert.deepEqual(C.people(d), ['Amy', 'Ben', 'Chloe', 'Dan']);
  assert.equal(new Set(C.people(d).map((p) => C.tone(p, C.people(d)))).size, 4);
});

test('prototype: its scripts are valid', () => {
  const parts = [...prototype().matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(parts.length, 3);
  parts.forEach((s) => assert.doesNotThrow(() => new vm.Script(s)));
});
