/**
 * User stories, from the first start to a manager's question weeks later. The
 * real app over real HTTP, against a pretend Figma where people really comment.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('../cli/app.js');
const C = require('../cli/chat.js');
const { TOKEN, KEY, LINK, fakeFigma, freshConfig, tempFolder, browser } = require('../sample/fake-figma.js');

/** One person with the app open. Their screen changes the sorting the way screen.js does. */
async function person(t, w, name) {
  const p = { cfg: freshConfig() };
  let n = 0;
  p.start = async () => { p.app = await startApp(p.cfg, { fetchImpl: w.fetch, loop: false }); t.after(() => p.app.close()); p.b = browser(p.app.url); };
  p.id = () => (Date.now() + (++n)).toString(36) + name.toLowerCase();
  p.look = () => p.b.data();
  p.check = async () => { await p.app.syncNow(); return p.look(); };
  p.sort = async (what) => { const d = await p.look(), was = C.sortOf(d); what(d); const r = await p.b.post('/api/edit', { file: KEY, patch: C.changes(was, C.sortOf(d)) }); assert.equal(r.error, undefined); return p.look(); };
  await p.start();
  assert.deepEqual(await p.b.post('/api/token', { token: TOKEN }), {});
  assert.equal((await p.b.post('/api/add', { link: LINK })).key, KEY);
  return p;
}
const by = (d, id) => d.threads.find((x) => x.id === String(id)), fn = (d, name) => d.functions.find((f) => f.name === name) || {};
const texts = (d, name) => { const ids = C.within(d, fn(d, name).id); return d.threads.filter((x) => ids.includes(x.fn)).flatMap((x) => C.says(x).map((m) => m.text)); };

test('the whole story: onboarding, the meeting, answers, changes, and coming back weeks later', async (t) => {
  const w = fakeFigma(), card = { frame: '10:1', name: 'Card form - v1', page: 'Checkout' }, sum = { frame: '10:2', name: 'Order summary', page: 'Checkout' };

  /* before: the designer sets it up with an empty file */
  w.files[KEY] = { comments: [], frames: {} };
  const dee = await person(t, w, 'Dee');
  assert.equal((await dee.look()).threads.length, 0);

  /* 14:00, the presentation of v1. Four people comment */
  const cvv = w.comment('Amy', 'I cannot find the CVV field', card);
  w.reply('Ben', cvv, 'Same here');
  const logos = w.comment('Ben', 'Can we show card logos?', card), promo = w.comment('Dan', 'Do we still need promo codes?', sum), typo = w.comment('Chloe', 'Typo in the title', sum);
  let d = await dee.check();
  assert.equal(d.threads.length, 4);

  /* she did nothing, and it is sorted already */
  assert.deepEqual(d.functions.map((f) => C.path(d, f.id)).sort(), ['Checkout', 'Checkout / Card form', 'Checkout / Order summary']);
  assert.equal(C.pick(d, { fn: '' }).length, 0, 'nothing waits to be filed');
  d = await dee.sort((x) => { by(x, cvv).items.unshift({ kind: 'version', id: 'v1', name: 'v1 First design', utc: by(x, cvv).items[0].utc }); });

  /* 17:00, she answers, decides, resolves two; Dan rewords; Chloe deletes hers */
  w.wait(120);
  w.reply('Dee', cvv, 'Moved it beside the expiry date');
  w.reply('Dee', cvv, 'Decision: CVV beside the expiry date, two of three missed it');
  w.resolve(cvv);
  w.edit(promo, 'Do we still need promo codes at launch?');
  w.react('Amy', promo, ':x:');
  w.remove(typo);
  d = await dee.check();
  assert.ok(by(d, cvv).resolved && !by(d, logos).resolved);
  assert.equal(C.says(by(d, cvv)).length, 4);
  assert.deepEqual([C.says(by(d, promo))[0].was, C.votes(C.says(by(d, promo))[0])[0].key], ['Do we still need promo codes?', 'no']);
  assert.equal(C.says(by(d, typo))[0].gone, true, 'a deleted comment stays, marked');
  assert.equal((await dee.b.state()).files[0].open, 2, 'and does not count as open');

  /* the computer is off for three weeks. Meanwhile life goes on in Figma */
  await dee.app.close();
  w.wait(3 * 7 * 24 * 60);
  w.reopen(cvv);
  w.reply('Ben', cvv, 'On my phone the row is too narrow');
  w.resolve(logos);
  const wallet = w.comment('Amy', 'Can I pay with my wallet?', { frame: '10:3', name: 'Card form - v2', page: 'Checkout' });
  w.edit(promo, 'Promo codes: drop them?');
  await dee.start();
  d = await dee.look();
  assert.ok(by(d, cvv).resolved, 'the old state is there before the first check');
  d = await dee.check();
  assert.equal(by(d, cvv).resolved, '');
  assert.match(C.flow(d, [by(d, cvv)]), /Open again · was resolved \d\d\/\d\d\/\d{4}/);
  assert.equal(C.says(by(d, promo))[0].was, 'Do we still need promo codes?', 'the very first text is kept, not the one before');
  assert.equal(by(d, wallet).fn, fn(d, 'Card form').id, 'v2 of the artboard goes to the same function by itself');
  d = await dee.sort((x) => { by(x, cvv).items.push({ kind: 'version', id: 'v2', name: 'v2 Stacked on mobile', utc: C.says(by(x, cvv)).pop().utc }); });

  /* she tidies the tree; nothing gets lost with a function that is removed */
  d = await dee.sort((x) => { fn(x, 'Card form').name = 'Card payment'; });
  assert.equal(texts(d, 'Card payment').length, 7);
  w.comment('Ben', 'One more', card);
  d = await dee.check();
  assert.equal(texts(d, 'Card payment').length, 8, 'the new name also counts for new comments');

  /* the manager asks: why do we have this design? */
  assert.deepEqual(C.search(d, 'cvv expiry').map((h) => h.text)[0], 'Decision: CVV beside the expiry date, two of three missed it');
  assert.ok(C.search(d, 'why is it stacked on mobile?').some((h) => h.m.name === 'v2 Stacked on mobile'));
  const page = await dee.b.get('/share?file=' + KEY + '&fn=' + fn(d, 'Card payment').id), html = await page.text();
  assert.match(page.headers.get('content-disposition'), /^attachment;.*Checkout-Card-payment\.html$/);
  assert.ok(html.includes('two of three missed it') && html.includes('<b>v1</b> First design') && html.includes('<b>v2</b> Stacked on mobile') && html.includes('Shared by Dee'));
  assert.ok(!html.includes('Promo codes'), 'and only the part she chose');
  const csv = await (await dee.b.get('/export?file=' + KEY)).text();
  assert.equal(csv.trim().split('\r\n').length, 1 + 8 + 2 + 2); // two edits
  assert.ok(csv.includes('Checkout / Card payment,v1 First design,04/03/2026') || csv.includes('Checkout / Card payment,v1 First design,05/03/2026'));
});

test('a new comment after a version stands below it, also when it was put at the end of a thread', async (t) => {
  const w = fakeFigma(), a = w.comment('Amy', 'One'), dee = await person(t, w, 'Dee');
  await dee.sort((d) => { by(d, a).items.push({ kind: 'version', id: 'v2', name: 'v2', utc: C.says(by(d, a))[0].utc }); });
  w.reply('Ben', a, 'Two');
  const d = await dee.check(), html = C.flow(d, d.threads);
  assert.ok(html.indexOf('One') < html.indexOf('ver-') && html.indexOf('ver-') < html.indexOf('Two'));
  assert.deepEqual(C.changes(C.sortOf(d), C.sortOf(await dee.look())), {}, 'looking at it changes nothing');
});

test('undo takes back my last step, not what came from Figma in between', async (t) => {
  const w = fakeFigma(), a = w.comment('Amy', 'One'), dee = await person(t, w, 'Dee');
  const past = C.sortOf(await dee.look());
  await dee.sort((d) => { d.functions.push({ id: 'x1', name: 'Wrong', parent: '' }); by(d, a).fn = 'x1'; });
  w.comment('Ben', 'Two');
  await dee.check();
  const d = await dee.sort((x) => C.arrange(x, past));
  assert.deepEqual([d.functions.length, d.threads.length, by(d, a).fn], [0, 2, '']);
});

test('a team in one synced folder: both sort at the same time, and nobody loses anything', async (t) => {
  const w = fakeFigma(), team = tempFolder('team'), a = w.comment('Amy', 'One'), b = w.comment('Ben', 'Two');
  const dee = await person(t, w, 'Dee'), eli = await person(t, w, 'Eli');
  for (const p of [dee, eli]) assert.deepEqual(await p.b.post('/api/folder', { path: team, copy: [KEY] }), {});
  await dee.sort((d) => { d.functions.push({ id: 'f1', name: 'Checkout', parent: '' }); by(d, a).fn = 'f1'; });
  await eli.sort((d) => { assert.equal(by(d, a).fn, 'f1', 'Eli sees it'); by(d, b).fn = 'f1'; });
  /* the same function: one renames it, the other moves it, without seeing each other's step */
  await dee.b.post('/api/edit', { file: KEY, patch: { 'f.f1.name': 'Payment' } });
  await eli.b.post('/api/edit', { file: KEY, patch: { 'f.f2.name': 'Shop', 'f.f2.parent': '', 'f.f1.parent': 'f2' } });
  for (const p of [dee, eli]) { const d = await p.look(); assert.deepEqual([C.path(d, 'f1'), by(d, a).fn, by(d, b).fn], ['Shop / Payment', 'f1', 'f1']); }
  /* a comment that only Dee's computer saw before it was deleted is there for Eli too */
  const gone = w.comment('Dan', 'Said once, then deleted');
  await dee.check();
  w.remove(gone);
  const d = await eli.check();
  assert.equal(C.says(by(d, gone))[0].text, 'Said once, then deleted');
  await dee.check();
  assert.equal(C.says(by(await eli.look(), gone))[0].gone, true);
});

test('trouble along the way: offline, an expired token, a cut-off answer. Nothing is lost or marked as deleted', async (t) => {
  const w = fakeFigma();
  w.comment('Amy', 'One'); w.comment('Ben', 'Two');
  const dee = await person(t, w, 'Dee'), before = JSON.stringify((await dee.look()).threads), problem = async () => { await dee.app.syncNow(); assert.equal(JSON.stringify((await dee.look()).threads), before); return (await dee.b.state()).files[0].problem; };
  w.offline = true; assert.match(await problem(), /offline/); w.offline = false;
  for (const [status, words] of [[401, /expired/], [403, /refused/], [404, /cannot find/], [500, /error 500/]]) { w.fail = status; assert.match(await problem(), words); assert.equal((await dee.b.state()).refused, status < 404, 'the icon asks for a new token only when Figma refused it'); }
  w.fail = 0;
  for (const body of [undefined, null, {}, { comments: null }, { status: 403, err: 'x' }]) { w.broken = { body }; assert.match(await problem(), /Nothing was changed/); }
  w.broken = null;
  assert.equal(await problem(), '', 'and it is well again by itself');
});
