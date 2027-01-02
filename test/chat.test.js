/** The chat bubbles and the one-file page people email to each other. */
const test = require('node:test');
const fs = require('fs');
const path = require('path');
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
  const t = [{ id: 'a', frame: 'Card form', items: [say('Dan', '04 10:00', 'Legal agrees.', { was: 'I will ask legal.', edited: '2026-03-04 12:00' }), say('Amy', '04 11:00', 'Fine')] }], refs = (q) => C.search({ functions: [], threads: t }, q).map((h) => h.ref + (h.old ? ' old' : ''));
  assert.deepEqual(refs('legal'), ['a:0', 'a:0 old']);
  assert.deepEqual(refs('amy card'), ['a:1']);
  assert.deepEqual([refs('nothing'), refs('  ')], [[], []]);
});

test('search: also versions, dates, people who voted, functions, and words spread over a thread', () => {
  const d = { functions: [{ id: '1', name: 'Payment', parent: '' }], threads: [
    { id: 'a', fn: '1', frame: 'Card form', resolved: '2026-03-05 09:00', items: [say('Amy', '04 14:20', 'I cannot find the CVV field'), say('Ben', '05 08:10', 'Too narrow on my mobile', { reactions: [{ who: 'Chloe Example', emoji: ':x:' }] }), { kind: 'version', name: 'v3 Stacked on mobile', at: '2026-03-05 10:00' }] },
    { id: 'b', fn: '', frame: 'Sign up', items: [say('Dan', '14 11:00', 'Is the phone number needed?')] }] };
  const refs = (q) => C.search(d, q).map((h) => h.ref);
  assert.deepEqual(refs('stacked'), ['a:2']);
  assert.deepEqual(refs('v3'), ['a:2']);
  assert.deepEqual(refs('CVV mobile').sort(), ['a:0', 'a:1', 'a:2'], 'one word here, the other there');
  assert.deepEqual(refs('Why did we change the CVV?'), ['a:0'], 'nobody wrote "change": the closest is shown');
  assert.ok(C.search(d, 'Why did we change the CVV?').every((h) => h.loose) && !C.search(d, 'CVV mobile').some((h) => h.loose), 'and it says that it is only the closest');
  assert.deepEqual([refs('2026-03-04'), refs('zebra giraffe')], [['a:0'], []]);
  assert.deepEqual(refs('Why is the CVV stacked?').sort(), ['a:0', 'a:2']);
  assert.deepEqual([refs('04/03'), refs('4/3/2026'), refs('4 March'), refs('4th march')], [['a:0'], ['a:0'], ['a:0'], ['a:0']]);
  assert.deepEqual(refs('march').length, 4);
  assert.deepEqual([refs('chloe'), refs('dan phone')], [['a:1'], ['b:0']]);
  assert.equal(refs('payment').length, 3);
  assert.deepEqual(refs('resolved ben'), ['a:1']);
  assert.deepEqual([refs('narow'), refs('nubmer'), refs('zebra')], [['a:1'], [], []], 'one letter wrong is forgiven');
});

test('sharing without names: nobody can be recognised, also not inside the text', () => {
  const d = { file: 'File', me: 'Dee Example', functions: [{ id: '1', name: 'For Amy', parent: '' }], threads: [{ id: 'a', fn: '1', frame: 'x', link: 'https://www.figma.com/design/k/#1', items: [say('Amy Lee', '04 14:20', 'Ask @Dee Example or amy', { was: 'Ask Ben', edited: '2026-03-04 15:00', reactions: [{ who: 'Ben', emoji: ':x:' }] }), say('Dee Example', '04 14:30', 'Beneath it is fine')] }] };
  const html = C.sharePage(C.hideNames(d), 'all', { css: '', icon: '', now: '2026-03-05 10:00' });
  assert.ok(!/amy|lee|dee|\bben\b|figma\.com/i.test(html), html.slice(-900));
  assert.ok(html.includes('Person 1') && html.includes('Beneath it is fine'));
  assert.equal(d.threads[0].items[0].who, 'Amy Lee', 'the record itself is not touched');
});

test('functions make themselves from Figma, and what a person changed stays, also for later comments', () => {
  const t = (id, hint, node) => ({ id, hint, node, frame: 'x', items: [say('Amy', '04 10:00', 'Hi')] }), all = () => ({ functions: [], threads: [t('1', ['Checkout', 'Card form'], 'n1'), t('2', ['Checkout', 'Wallet'], 'n2'), t('3', [], '')] });
  const paths = (d) => d.functions.map((f) => C.path(d, f.id)).sort(), where = (d) => d.threads.map((x) => (x.fn ? C.path(d, x.fn) : ''));
  const d = C.arrange(all(), {});
  assert.deepEqual([paths(d), where(d)], [['Checkout', 'Checkout / Card form', 'Checkout / Wallet'], ['Checkout / Card form', 'Checkout / Wallet', '']]);
  /* each step: what the screen changes, saved as single values, read again with a new comment on the same artboard */
  const step = (saved, change) => { const x = C.arrange(all(), saved), was = C.sortOf(x); change(x); const next = { ...saved, ...C.changes(was, C.sortOf(x)) }, y = all(); y.threads.push(t('4', ['Checkout', 'Card form'], 'n1'), t('5', ['Checkout', 'Card form'], 'n9')); return [next, C.arrange(y, next)]; }, f = (x, n) => x.functions.find((y) => y.name === n);
  let [s, e] = step({}, (x) => { f(x, 'Card form').name = 'Pay by card'; });
  assert.deepEqual([Object.keys(s).length, where(e)], [1, ['Checkout / Pay by card', 'Checkout / Wallet', '', 'Checkout / Pay by card', 'Checkout / Pay by card']]);
  [s, e] = step({}, (x) => { x.threads[0].fn = f(x, 'Wallet').id; });
  assert.deepEqual(where(e), ['Checkout / Wallet', 'Checkout / Wallet', '', 'Checkout / Wallet', 'Checkout / Card form'], 'learns per artboard');
  [s, e] = step({}, (x) => { const g = f(x, 'Card form'); x.threads[0].fn = g.parent; x.functions = x.functions.filter((y) => y !== g); });
  assert.deepEqual([paths(e), where(e)[4]], [['Checkout', 'Checkout / Wallet'], 'Checkout'], 'removed stays removed');
  [s, e] = step({}, (x) => { x.threads[1].fn = ''; });
  assert.deepEqual([where(e)[1], paths(e)], ['', ['Checkout', 'Checkout / Card form']], 'an automatic function without threads goes away');
  assert.deepEqual(C.changes(C.sortOf(e), C.sortOf(e)), {});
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
  assert.equal(parts.length, 4);
  parts.forEach((s) => assert.doesNotThrow(() => new vm.Script(s)));
});

test('the demo page has every part its script needs from the first moment', () => {
  const src = fs.readFileSync(path.join(__dirname, '../cli/screen.js'), 'utf8').replace(/if \(!DEMO\) \{\n[\s\S]*?\n\}\n/, ''), html = require('../scripts/chat-prototype.js').prototype();
  const used = src.split('\n').filter((l) => /^(const \w+ = )?\$\('/.test(l)).flatMap((l) => [...l.split('=>')[0].matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]));
  assert.ok(used.length > 15);
  used.forEach((id) => assert.ok(html.includes('id="' + id + '"'), id + ' is not on the demo page'));
});

test('new: messages by others that were not there before, and threads resolved since', () => {
  const m = (who, id, text) => ({ ...say(who, '04 10:0' + id, text), id: 'm' + id, utc: '2026-03-04T10:0' + id });
  const was = { me: 'Dee', threads: [{ id: 'a', frame: 'Card form', items: [m('Amy', 1, 'Too small?')] }, { id: 'b', frame: 'Menu', items: [m('Ben', 2, 'Hm')] }] };
  const now = { me: 'Dee', threads: [{ id: 'a', frame: 'Card form', items: [m('Amy', 1, 'Too small?'), m('Dee', 3, 'Fixed'), m('Ben', 4, 'Thanks')] }, { id: 'b', frame: 'Menu', resolved: '2026-03-04 11:00', items: [m('Ben', 2, 'Hm')] }, { id: 'c', frame: 'Menu', items: [m('Amy', 5, 'And this?')] }] };
  assert.deepEqual(C.arrivals(was, now).map((x) => [x.t.id, x.m ? x.m.id : 'resolved', !!x.reply]), [['a', 'm4', true], ['b', 'resolved', false], ['c', 'm5', false]]);
  assert.deepEqual(C.arrivals(now, now), []);
  assert.deepEqual(C.since(now, now.threads[0], '2026-03-04T10:01').map((x) => x.id), ['m4'], 'never my own');
});

test('a thread is called by its first words, and by its artboard when there are none', () => {
  const name = (text) => C.title({ frame: 'Card form', items: [say('Amy', '04 10:00', text)] });
  assert.equal(name('I cannot\n find the CVV field.'), 'I cannot find the CVV field.');
  assert.equal(name('Decision: no promo codes'), 'no promo codes');
  assert.equal(name('  '), 'Card form');
  assert.ok(name('word '.repeat(60)).length <= 91 && name('word '.repeat(60)).endsWith('word…'));
});
