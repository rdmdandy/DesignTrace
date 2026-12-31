/** The chat bubbles and the one-file page people email to each other. */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('vm');
const C = require('../cli/chat.js');
const { prototype, example } = require('../scripts/chat-prototype.js');

const evil = '<img src=x onerror=alert(1)>"\'&</style><script>alert(1)</script>';
const data = { file: evil, me: evil, functions: [{ id: '1', name: evil, parent: '' }, { id: '2', name: 'Inside', parent: '1' }, { id: '3', name: 'Other secret part', parent: '' }],
  threads: [{ id: 'a', fn: '2', frame: evil, resolved: '2026-03-04 16:35', items: [{ kind: 'say', who: evil, at: '2026-03-04 14:00', text: evil, reactions: [{ who: evil, emoji: ':x:' }], was: evil, edited: '2026-03-04 14:01' }, { kind: 'say', who: evil, at: '2026-03-04 14:01', text: 'Decision: ' + evil }, { kind: 'say', who: evil, at: '2026-03-04 14:01', text: 'AI update: ' + evil }, { kind: 'version', name: evil, at: '2026-03-04 14:02' }] },
    { id: 'b', fn: '3', frame: 'x', items: [{ kind: 'say', who: 'Amy', at: '2026-03-04 14:00', text: 'only for us' }] }] };

test('shared file: no script, nothing from outside, and comment text can never become code', () => {
  for (const html of [C.sharePage(data, 'all', { css: '', icon: '', now: '2026-03-05 10:00' }), example()]) {
    assert.ok(!/<script|<img|<iframe|<link|\son\w+\s*=\s*[^&]*>|javascript:|url\((?!"?data:|#)/i.test(html.replace(/&lt;[\s\S]*?&gt;/g, '')));
    assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
    assert.ok(!/https?:\/\//.test(html.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '').replace(/<a class="go" href="https:\/\/www\.figma\.com\/[^"]*"/g, '').replace(/http%3A%2F%2Fwww\.w3\.org%2F2000%2Fsvg/g, '')));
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

const say = (who, at, text, more) => ({ kind: 'say', who, at: '2026-03-' + at, text, ...more });
const drawn = (threads, o) => C.flow({ me: 'Dee', functions: [], threads }, threads, o);

test('votes: reactions in Figma become yes, no and needs thinking, once per person', () => {
  const m = { reactions: [[':white_check_mark:', 'Amy'], [':+1::skin-tone-2:', 'Amy'], [':+1:', 'Ben'], [':x:', 'Dan'], [':thinking_face:', 'Chloe'], [':heart:', 'Eve']].map(([emoji, who]) => ({ emoji, who })) };
  assert.deepEqual(C.votes(m).map((v) => [v.sign, v.who]), [['✅', ['Amy', 'Ben']], ['❌', ['Dan']], ['🤔', ['Chloe']]]);
});

test('vote: one per person, and pressing it again takes it back', () => {
  const m = { reactions: [{ who: 'Dee', emoji: ':+1:' }, { who: 'Dee', emoji: ':heart:' }, { who: 'Amy', emoji: ':x:' }] }, seen = () => C.votes(m).map((v) => v.key + ' ' + v.who);
  assert.equal(C.cast(m, 'Dee', 'think'), true);
  assert.deepEqual(seen(), ['no Amy', 'think Dee']);
  assert.equal(C.cast(m, 'Dee', 'think'), false);
  assert.deepEqual(seen(), ['no Amy']);
  assert.ok(m.reactions.some((r) => r.emoji === ':heart:'));
});

test('state: follows Figma, also for a thread of one comment', () => {
  const one = { id: 'a', items: [say('Amy', '04 10:00', 'Hi')] }, ai = { id: 'b', items: [say('Dee', '04 10:00', 'AI update: done')] };
  assert.deepEqual([one, ai, { ...one, resolved: '2026-03-04 11:00' }, { ...ai, resolved: '2026-03-04 11:00' }].map((t) => C.state(t).short), ['Open', '✦ AI updated', '✓ Resolved', '✓ Resolved · AI']);
  assert.ok(drawn([one]).includes('Still open') && drawn([{ ...one, resolved: '2026-03-04 11:00' }]).includes('✓ Resolved in Figma · 11:00'));
});

test('every thread links to its place in Figma, and to nowhere else', () => {
  const one = { id: 'a', items: [say('Amy', '04 10:00', 'Hi')] }, link = 'https://www.figma.com/design/k/?node-id=1-2#77';
  assert.ok(drawn([{ ...one, link }]).includes('href="' + link + '"'));
  ['javascript:alert(1)', 'https://www.figma.com.evil.test/', undefined].forEach((bad) => assert.ok(!drawn([{ ...one, link: bad }]).includes('class="go"')));
});

test('date and version share one line, and a date is not repeated across threads', () => {
  const v = (name, at) => ({ kind: 'version', name, at: '2026-03-' + at }), marks = (h) => (h.match(/class="mark"/g) || []).length;
  assert.equal(marks(drawn([{ id: 'a', items: [v('v1', '04 09:00'), say('Amy', '04 10:00', 'x')] }, { id: 'b', items: [say('Ben', '04 11:00', 'y')] }])), 1);
  // a version at the end of one thread joins the next day's line
  const two = drawn([{ id: 'a', items: [say('Amy', '04 10:00', 'x'), v('v2', '04 12:00')] }, { id: 'b', items: [say('Ben', '05 11:00', 'y')] }]);
  assert.equal(marks(two), 2);
  assert.match(two, /<span class="ver"[^>]*><b>v2<\/b> <small>04\/03\/2026<\/small><\/span><span class="date">05\/03\/2026/);
});

test('edited: the first text is its own bubble, higher up, and the new one links to it', () => {
  const h = drawn([{ id: 'a', items: [say('Dan', '04 10:00', 'new text', { was: 'old text', edited: '2026-03-04 12:00' }), say('Amy', '04 11:00', 'between')] }]);
  assert.ok(h.indexOf('old text') < h.indexOf('between') && h.indexOf('between') < h.indexOf('new text'));
  assert.ok(h.includes('id="first-a:0"') && h.includes('href="#first-a:0"') && !h.includes('<details'));
});

test('search: finds comments by word, person and frame, and the first text of an edited one', () => {
  const t = [{ id: 'a', frame: 'Card form', items: [say('Dan', '04 10:00', 'Legal agrees.', { was: 'I will ask legal.', edited: '2026-03-04 12:00' }), say('Amy', '04 11:00', 'Fine')] }], refs = (q) => C.search(t, q).map((h) => h.ref + (h.old ? ' old' : ''));
  assert.deepEqual(refs('legal'), ['a:0', 'a:0 old']);
  assert.deepEqual(refs('amy card'), ['a:1']);
  assert.deepEqual([refs('nothing'), refs('  ')], [[], []]);
});

test('shared file: a parent is named once above its functions, not in every line', () => {
  const f = [{ id: '1', name: 'Checkout', parent: '' }, { id: '2', name: 'Card form', parent: '1' }, { id: '3', name: 'Promo', parent: '1' }], t = (id, fn) => ({ id, fn, frame: 'x', items: [say('Amy', '04 10:00', 'Hi')] }), o = { css: '', icon: '', now: '2026-03-05 10:00' };
  const d = { file: 'File', me: 'Dee', functions: f, threads: [t('a', '2'), t('b', '3')] }, all = C.sharePage(d, 'all', o), one = C.sharePage(d, { fn: '2' }, o);
  assert.match(all, /<nav[^>]*><ul><li><b>Checkout<\/b><ul><li><a href="#f2">Card form<span>1<\/span><\/a><\/li><li><a href="#f3">Promo/);
  assert.ok(!all.includes('Checkout / '));
  assert.match(one, /<p class="crumbs">Checkout<\/p><h1>Card form<\/h1>/);
  assert.deepEqual(C.trail(d, '3').map((x) => x.name), ['Checkout', 'Promo']);
});

test('prototype: its scripts are valid', () => {
  const parts = [...prototype().matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(parts.length, 3);
  parts.forEach((s) => assert.doesNotThrow(() => new vm.Script(s)));
});
