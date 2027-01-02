/**
 * The app screen, in the browser: the tree, the threads and the chat. It draws with cli/chat.js.
 * DT.files is set in the prototype (design/chat-prototype.html): then nothing is saved.
 * In the app DT.key is set: the data comes from cli/app.js, and every change goes back there.
 */
{
const DEMO = !!DT.files;
let FILES = DT.files || [], d = FILES[0] || { key: '', file: '', me: '', functions: [], threads: [] };
const C = DTChat, $ = (id) => document.getElementById(id), esc = C.esc, wide = () => matchMedia('(min-width: 901px)').matches;
/* two ways into the same threads, each a tab: how far they are, or what they are about (the functions, with what has none first) */
const VIEWS = { '*': 'All comments', '?': 'Open', '!': 'Decisions', '+': 'Resolved', '': 'Ungrouped' }, STATUS = ['*', '?', '!', '+'], home = (id) => (STATUS.includes(id) ? 'status' : 'fns'), isView = (id) => id in VIEWS, nameOf = (id) => VIEWS[id] || C.leaf(d, id);
let much = 40, rows = 150, left = 0;
let fn = '*', side = 'status', open = null, drag = null, picking = false, sel = new Set(), ver = null, past = null, show = 'all', scope = 'all', hit = null;
const roll = () => wide() ? $('flow') : document.scrollingElement;
/* sorts in the order things were made */
let clock = 0; const newId = () => (clock = Math.max(clock + 1, Date.now())).toString(36) + Math.random().toString(36).slice(2, 8);
const view = (v) => { document.body.dataset.view = v; if (v === 'room') { lastY = 0; top2.classList.remove('small'); topFits(); } if (!wide()) document.scrollingElement.scrollTo({ top: 0, behavior: 'instant' }); if (v === 'room') setTimeout(tell, 600); land(v); };
/* who uses a keyboard or a screen reader lands on the new page, not on a button that is gone */
const land = (v) => { const at = document.activeElement; if (at && at !== document.body && at.checkVisibility()) return; const row = (k, x) => x && document.querySelector('[data-' + k + '="' + CSS.escape(x) + '"]'), to = v === 'room' ? $('frame') : v === 'tree' ? row('fn', fn) : row('talk', open) || $('title'); if (to) to.focus({ preventScroll: true }); };
const fits = (t) => show === 'all' || (show === 'done') === !!t.resolved, query = () => $('find').value.trim();
const inside = (id) => { if (id === '*') return () => true; if (id === '!') return C.decided; if (id === '?') return (t) => !t.resolved; if (id === '+') return (t) => !!t.resolved; const ids = new Set(id === '' ? [''] : C.within(d, id)); return (t) => ids.has(t.fn); };
const shown = () => { const is = inside(fn); return d.threads.filter((t) => is(t) && fits(t)).sort((a, b) => C.start(a) < C.start(b) ? -1 : 1); };
const count = (id) => { const is = inside(id), any = STATUS.includes(id); return d.threads.filter((t) => is(t) && (any || fits(t))).length; };
/* who has which colour: worked out once for each look at a file, not for every row */
const crowd = new WeakMap(), people = (f) => { if (!crowd.has(f)) crowd.set(f, C.people(f)); return crowd.get(f); };
/* search: a list of comments, in this thread, this file or all files */
const lit = (s, q = query()) => { const w = C.words(q).map((x) => x.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')); return w.length ? s.split(new RegExp('(' + w.join('|') + ')', 'gi')).map((x, i) => i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x)).join('') : esc(s); };
const results = new Map(), found = (where) => { const k = [where, show, open, d.key, query()].join('\n'); if (!results.has(k)) { const all = (where === 'all' ? FILES : [d]).flatMap((f) => C.search({ ...f, threads: f.threads.filter((t) => fits(t) && (where !== 'thread' || t.id === open)) }, query()).map((h) => ({ ...h, f }))), best = all.reduce((n, h) => Math.max(n, h.loose || 99), 0); results.set(k, all.filter((h) => (h.loose || 99) === best)); } return results.get(k); };
const loose = (list) => (list.length && list[0].loose ? '<p class="closest">No comment has all of these words. Closest:</p>' : ''), dayOf = (at) => '<span class="when">' + C.day(at) + '</span>';
/* a page with nothing on it says why, and offers the next step as a button */
const empty = (text, ...acts) => '<div class="empty"><p>' + text + '</p>' + acts.filter(Boolean).map(([k, label]) => (k === 'figma' ? '<a class="button" href="https://www.figma.com/design/' + (DEMO ? 'MadeUpExampleFile' : esc(d.key)) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : '<button data-next="' + esc(k) + '">' + label + '</button>')).join('') + '</div>', FIGMA = ['figma', 'Open the file in Figma ↗'];
/* a long comment shows the part that was found */
const part = (s, q = query()) => { if (s.length < 260) return s; const low = s.toLowerCase(), first = C.words(q).map((w) => low.indexOf(w)).filter((n) => n >= 0).sort((a, b) => a - b)[0] || 0, at = first < 100 ? 0 : first - 70; return (at ? '…' : '') + s.slice(at, at + 220).trim() + (at + 220 < s.length ? '…' : ''); };
const result = (h, i) => { const s = C.state(h.t), v = h.m.kind === 'version'; return '<button class="talk" data-hit="' + i + '"' + (hit && hit.ref === h.ref && hit.f.key === h.f.key && hit.old === h.old ? ' aria-current="true"' : '') + '>' + (v ? '<span class="av v" aria-hidden="true">v</span>' : '<span class="av t' + C.tone(h.m.who, people(h.f)) + '" aria-hidden="true">' + esc(C.initials(h.m.who)) + '</span>') + '<span><strong><span>' + (v ? 'Version' : lit(h.m.who)) + '</span><small class="' + s.cls + '">' + s.short + '</small></strong><span class="full">' + lit(part(h.text)) + (h.old ? ' <i>(earlier text)</i>' : '') + '</span><span class="from">' + (C.leaf(h.f, h.t.fn) === h.t.frame ? '' : '<span class="leaf">' + esc(C.leaf(h.f, h.t.fn)) + '</span>') + lit(h.t.frame) + ' · ' + dayOf(h.at) + (scope === 'all' && h.f !== d ? '<br>' + esc(h.f.file) : '') + '</span></span></button>'; };
/* where something is: parents as links, never repeated in the lists below */
const crumbs = (list, tail) => { const all = list.map((f) => '<button data-crumb="' + esc(f.id) + '">' + esc(f.name) + '</button>').concat(tail ? '<b>' + esc(tail) + '</b>' : []), n = all.length, line = '<i aria-hidden="true">/</i>';
  return all.map((x, i) => '<span class="' + (n > 2 && i && i < n - 1 ? 'mid' : i ? 'end' : '') + '">' + (i ? line : '') + x + '</span>' + (n > 2 && !i ? '<span class="dots">' + line + '<button data-path aria-label="Show the whole path">…</button></span>' : '')).join(''); };
/* the top of a thread on a phone: small while the person reads down, and as it was when they go back up or press it. What is below never jumps: the room it gives up stays empty */
const top2 = document.querySelector('.top'); let base = 0, lastY = 0;
const topIs = (small, path) => { top2.classList.toggle('small', !!small); $('trail').classList.toggle('open', !!path); top2.style.setProperty('--gap', base - top2.offsetHeight + 'px'); };
const topFits = () => { const small = top2.classList.contains('small'); top2.classList.remove('small'); $('trail').classList.remove('open'); base = top2.offsetHeight; topIs(small); };
addEventListener('resize', topFits);
addEventListener('scroll', () => { const y = scrollY, by = y - lastY, small = top2.classList.contains('small'); if (wide() || document.body.dataset.view !== 'room') return; if (Math.abs(by) < 24 && y > 30) return; lastY = y;
  if (y <= 30) topIs(false); else if (by > 0) topIs(true); else if (small && y + innerHeight < document.documentElement.scrollHeight - 60) topIs(false); }, { passive: true });
top2.addEventListener('click', (e) => { if (!wide() && top2.classList.contains('small') && !e.target.closest('button, a')) { lastY = scrollY; topIs(false); } });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-path]'), nav = b && b.closest('.crumbs'); document.querySelectorAll('.crumbs.open').forEach((x) => { if (x !== nav && !(x.contains(e.target))) { if (x.id === 'trail') topIs(top2.classList.contains('small')); else x.classList.remove('open'); } }); if (nav) { if (nav.id === 'trail') topIs(false, true); else nav.classList.add('open'); } });
/* one tree to choose a place from, for threads and for functions */
const choose = (title, now, top, skip, go, ids) => { $('newHere').hidden = !ids; $('newHere').onclick = () => { $('place').close(); naming(null, '', ids); }; const row = (id, name, inner) => '<li><button data-to="' + esc(id) + '"' + (id === now ? ' disabled' : '') + '><span>' + esc(name) + '</span>' + (id === now ? '<small>Now here</small>' : '') + '</button>' + (inner || '') + '</li>';
  const tree = (id) => { const k = C.kids(d, id).filter((f) => f.id !== skip); return k.length ? '<ul>' + k.map((f) => row(f.id, f.name, tree(f.id))).join('') + '</ul>' : ''; };
  $('wt').textContent = title; $('where').innerHTML = '<ul>' + row('', top) + '</ul>' + tree(''); $('where').onclick = (e) => { const b = e.target.closest('[data-to]'); if (b) { $('place').close(); go(b.dataset.to); } }; $('place').showModal(); };
/* every row is one page and does one thing: open it. What is inside something is only on its own page, never in the same list */
const ICON = { '?': '<circle cx="10" cy="10" r="7"/>', '*': '<path d="M3 5.5h14v9H9l-3.5 3v-3H3z"/>', '': '<path d="M3 11l2.5-6h9L17 11v5H3zM3 11h4.2l1.1 2h3.4l1.1-2H17"/>', '!': '<path d="M5 17.5v-15M5 3.5h10l-2.2 3.7L15 11H5"/>', '+': '<circle cx="10" cy="10" r="7"/><path d="M6.8 10.2l2.3 2.3 4.2-4.7"/>', f: '<path d="M2.5 5h5l1.7 2h8.3v9.5h-15z"/>' };
const PEN = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16l.8-3.6L13.6 3.6a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2L7.6 15.2z"/></svg>';
const page = (id, name, now) => '<li' + (isView(id) ? '' : ' class="slip"') + '><button class="fn' + (now ? ' now' : '') + '" draggable="' + !isView(id) + '" data-fn="' + esc(id) + '"' + (now ? ' aria-current="true"' : '') + '><svg class="' + (isView(id) ? '' : 'dir') + '" viewBox="0 0 20 20" aria-hidden="true">' + (ICON[id] || ICON.f) + '</svg><span>' + esc(name) + '</span><small>' + count(id) + '</small><svg class="chev" viewBox="0 0 10 20" aria-hidden="true"><path d="M2 5l5 5-5 5"/></svg></button>' + (isView(id) ? '' : '<button class="pen" data-pen="' + esc(id) + '" aria-label="Rename ' + esc(name) + '" title="Rename">' + PEN + '</button>') + '</li>';
const pages = (list) => (list.length ? '<ul class="pages">' + list.join('') + '</ul>' : '');
/** The way back from here: the function around it, or the first page. */
const above = () => (isView(fn) ? '' : (d.functions.find((f) => f.id === fn) || {}).parent || '');
const gently = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
const slide = (dir) => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; [document.body.dataset.view === 'tree' && !wide() ? 'tree' : document.body.dataset.view === 'room' && !wide() ? 'flow' : 'talks', 'title'].forEach((id) => $(id).animate([{ transform: 'translateX(' + dir * (wide() ? 24 : 70) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' })); };
const go = (id, dir) => { if (STATUS.includes(id)) show = $('show').value = 'all'; fn = id; side = home(id); much = 40; rows = 150; open = ver = null; draw(); view('list'); slide(dir); };
const older = (n) => (n > rows ? '<p class="empty"><button id="older">Show more (' + (n - rows) + ')</button></p>' : ''), newestFirst = (list) => list.map((t) => [C.newest(t), t]).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)).map((x) => x[1]);
const talk = (t) => { const m = C.says(t), last = m[m.length - 1], s = C.state(t), v = C.votes(m.slice().reverse().find((x) => C.votes(x).length) || {});
  return '<button class="talk" draggable="true" data-talk="' + esc(t.id) + '"' + (picking ? ' aria-pressed="' + sel.has(t.id) + '"' : t.id === open ? ' aria-current="true"' : '') + '>' + (picking ? '<span class="pickme" aria-hidden="true">' + (sel.has(t.id) ? '✓' : '') + '</span>' : '<span class="av t' + C.tone(m[0].who, people(d)) + '" aria-hidden="true">' + esc(C.initials(m[0].who)) + '</span>') +
    '<span><strong><span class="name2">' + esc(C.title(t)) + '</span><em>New</em><small class="' + s.cls + '">' + s.short + '</small></strong>' + (fn === '!' ? '<p>' + esc(C.decision(t).text) + '</p>' : m.length > 1 ? '<p>' + esc(last.who + ': ' + last.text) + '</p>' : '') + '<span class="from">' + (t.frame === nameOf(fn) ? '' : (t.fn !== fn && C.leaf(d, t.fn) !== t.frame ? '<span class="leaf">' + esc(C.leaf(d, t.fn)) + '</span>' : '') + esc(t.frame) + ' · ') + dayOf(last.at) + '</span>' + (v.length ? '<span class="tally">' + v.map((x) => '<span title="' + x.name + '">' + x.sign + ' ' + x.who.length + '</span>').join('') + '</span>' : '') + '</span></button>'; };
/* keep: stay where the chat is scrolled. Otherwise it opens at the first message, to be read from the top down. */
function draw(keep) {
  const at = document.activeElement, k = at && ['talk', 'fn', 'ver', 'hit'].find((x) => at.dataset[x] != null), key = k && '[data-' + k + '="' + CSS.escape(at.dataset[k]) + '"]', top = roll().scrollTop; paint();
  if (document.body.dataset.view === 'room' && !wide() && !$('flow').childElementCount) view('list');   /* what was open here is gone, by Undo or a colleague: its list has the next step */
  store();
  const back = key && document.querySelector(key); if (back) back.focus({ preventScroll: true }); if (wide() || keep) roll().scrollTo({ top: keep ? top : 0, behavior: 'instant' });
  if (!keep) { lastY = 0; top2.classList.remove('small'); } topFits();
}
function paintTree() {
  const root = isView(fn) ? fn : (C.trail(d, fn)[0] || {}).id, views = (l) => l.filter((v) => v || v === fn || count(v)).map((v) => page(v, VIEWS[v], v === fn));
  document.querySelectorAll('[data-side]').forEach((b) => { const on = b.dataset.side === side; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) $('tree').setAttribute('aria-labelledby', b.id); });
  $('tree').innerHTML = side === 'status' ? pages(views(STATUS)) : pages(views(['']).concat(C.kids(d, '').map((f) => page(f.id, f.name, f.id === root)))) + (d.functions.length ? '' : '<p class="hint">Functions appear by themselves, from the names in Figma.</p>') + '<button id="new">+ New function</button>';
}
function paint() {
  results.clear();   /* one search for each look, not one for each place that needs its result */
  if (!isView(fn) && !d.functions.some((f) => f.id === fn)) fn = '*';   /* renamed in Figma, or removed on another computer */
  paintTree(); $('fileName').textContent = d.file || 'Figma file';
  const list = shown(), q = query(), name = nameOf(fn), up = C.trail(d, fn).slice(0, -1); if (!list.some((t) => t.id === open)) open = null; if (scope === 'thread' && !open) scope = 'file'; sel = new Set([...sel].filter((id) => list.some((t) => t.id === id)));
  $('title').textContent = q ? 'Found' : name; $('toTree').title = 'Back to ' + (above() ? C.leaf(d, above()) : home(fn) === 'status' ? 'Status' : 'Functions'); $('toTree').setAttribute('aria-label', $('toTree').title); $('above').classList.remove('open'); $('above').innerHTML = q || isView(fn) ? '' : crumbs(up); $('toTree').classList.toggle('first', !above()); $('more').hidden = !!q || isView(fn);
  const inner = q || isView(fn) ? [] : C.kids(d, fn), own = inner.length ? list.filter((t) => t.fn === fn) : list; $('pick').setAttribute('aria-pressed', picking); $('pick').title = picking ? 'Done' : 'Select threads'; $('pick').setAttribute('aria-label', $('pick').title); $('pick').hidden = q || !own.length || (!isView(fn) && !picking); $('edit').hidden = !!q || isView(fn) || picking; $('plan').hidden = q || picking || fn !== ''; $('chat').hidden = !!q || !list.length;
  $('show').classList.toggle('set', show !== 'all'); $('scopes').hidden = !q;
  if (q) document.querySelectorAll('[data-scope]').forEach((b) => { b.hidden = b.dataset.scope === 'thread' && !open; b.setAttribute('aria-pressed', b.dataset.scope === scope); b.lastElementChild.textContent = found(b.dataset.scope).length; });
  const none = !q && !isView(fn) && !d.threads.some(inside(fn));
  $('talks').innerHTML = none ? pages(inner.map((f) => page(f.id, f.name))) + $('zero').innerHTML : q ? loose(found(scope)) + found(scope).slice(0, rows).map(result).join('') + older(found(scope).length) || (show !== 'all' ? empty('No ' + (show === 'done' ? 'resolved' : 'open') + ' comment found.', ['all', 'Look in all comments']) : scope !== 'all' && found('all').length ? empty('Not in this ' + scope + '.', ['wide', 'Show it from all files']) : empty('Nothing found. Try one word, a name, a version or a date such as 04/03/2026.', ['clear', 'Clear the search'], d.threads.some(C.decided) && ['decisions', 'See all decisions'])) : pages(inner.map((f) => page(f.id, f.name))) + (inner.length && own.length ? '<h3>Directly in ' + esc(name) + '</h3>' : '') + newestFirst(own).slice(0, rows).map(talk).join('') + older(own.length) || (!d.threads.length ? empty('No comments yet. A comment in Figma appears here within ' + (S ? S.interval : 5) + ' minutes.', FIGMA) : show !== 'all' && d.threads.some(inside(fn)) ? empty('No ' + (show === 'done' ? 'resolved' : 'open') + ' threads here.', ['all', 'Show all']) : fn === '!' ? empty('No decisions yet. Start a reply in Figma with “Decision:” and it is kept here.', FIGMA, ['comments', 'See all comments']) : empty(fn === '?' ? 'Nothing is open.' : fn === '+' ? 'Nothing is resolved yet.' : 'Every thread has a function.', ['comments', 'See all comments']));
  $('movebar').hidden = q || !picking || !sel.size; $('moveall').textContent = 'Move ' + sel.size + (sel.size === 1 ? ' thread' : ' threads');
  const t = d.threads.find((x) => x.id === open), more = t ? 0 : Math.max(0, list.length - much), now = t ? [t] : list.slice(0, much), s = t && C.state(t);
  $('frame').textContent = t ? C.title(t) : name; $('status').hidden = $('move').hidden = $('reply').hidden = $('share2').hidden = !t; if (t) $('reply').href = t.link; $('trail').innerHTML = crumbs(!t ? up : t.fn ? C.trail(d, t.fn) : [{ id: '', name: 'Ungrouped' }], t && t.frame !== C.leaf(d, t.fn) ? t.frame : '');
  if (t) { $('status').textContent = s.short; $('status').className = 'pill ' + s.cls; }
  $('jumps').innerHTML = C.jumps(now).replace('<p', '<div').replace('</p>', '</div>'); $('flow').innerHTML = (now.length ? C.flow(d, now, { edit: true, fn, heads: !t }) : '') + (more ? '<p class="empty"><button id="later">Show later threads (' + more + ')</button></p>' : ''); if (q) $('flow').querySelectorAll('.txt').forEach((x) => { x.innerHTML = lit(x.textContent); });
  const v = ver && find(ver); $('verbar').hidden = !v; if (v) { const b = document.querySelector('[data-ver="' + CSS.escape(ref(v.t, v.m)) + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); else $('verbar').hidden = true; }
  now.forEach((x) => { const rows = fresh(d, x).map((m) => $('flow').querySelector('[data-row="' + CSS.escape(ref(x, m)) + '"]:not(.old)')).filter(Boolean); if (!rows.length) return;
    rows.forEach((r) => r.classList.add('fresh')); const on = rows[0].previousElementSibling, line = document.createElement('p'); line.className = 'newline'; line.textContent = 'New'; (on && on.classList.contains('where') ? on : rows[0]).before(line); });
  badges();
}

/* what is new: a message by someone else that was not on the screen yet. It is kept per file, in this browser only */
const marks = {}, KEEP = (f) => 'designtrace-seen-' + f.key;
const seen = (f) => { if (marks[f.key]) return marks[f.key]; let x = null; if (!DEMO) try { x = JSON.parse(localStorage.getItem(KEEP(f))); } catch (e) { /* then nothing is new */ }
  if (!x || typeof x !== 'object') { x = { '': f.threads.flatMap(C.says).map((m) => m.utc).sort().pop() || '' }; if (f.key) marks[f.key] = x; keepSeen(f); } return (marks[f.key] = x); };
const keepSeen = (f) => { if (!DEMO && f.key && marks[f.key]) try { localStorage.setItem(KEEP(f), JSON.stringify(marks[f.key])); } catch (e) { /* only this visit, then */ } };
const fresh = (f, t) => C.since(f, t, seen(f)[t.id] || seen(f)[''] || '');
/* how many threads of a file have something new: counted once, until something comes in or is read */
const told2 = new WeakMap(), newIn = (f) => { if (!told2.has(f)) told2.set(f, f.threads.filter((t) => fresh(f, t).length).length); return told2.get(f); };
function badges() {
  const is = new Set(d.threads.filter((t) => fits(t) && fresh(d, t).length).map((t) => t.id));
  document.querySelectorAll('[data-talk]').forEach((b) => b.classList.toggle('new', is.has(b.dataset.talk)));
  document.querySelectorAll('[data-fn]').forEach((b) => { const has = inside(b.dataset.fn), n = d.threads.filter((t) => is.has(t.id) && has(t)).length; if (n) { b.dataset.fresh = '+' + n; b.title = n + ' new'; } else { delete b.dataset.fresh; b.removeAttribute('title'); } });
  const others = FILES.some((f) => f !== d && newIn(f)); $('file').classList.toggle('news', others); $('file').title = others ? 'New comments in another file' : '';
  document.title = (is.size ? '(' + is.size + ') ' : '') + 'DesignTrace'; point();
}
const frameOf = () => { const b = $('flow').getBoundingClientRect(); return wide() ? [b.top, b.bottom] : [top2.getBoundingClientRect().bottom, innerHeight]; }, inRoom = () => wide() || document.body.dataset.view === 'room';
const onScreen = (r) => { const b = r.getBoundingClientRect(), [top, low] = frameOf(), mid = (b.top + b.bottom) / 2; return b.height > 0 && mid > top && mid < low - 10; };
/** A small button that leads to a new message above or below what is on the screen. */
function point() { const r = inRoom() ? [...$('flow').querySelectorAll('.fresh')] : [], x = $('below'); x.hidden = !r.length || r.some(onScreen); if (!x.hidden) x.textContent = (r[0].getBoundingClientRect().top < frameOf()[0] ? '↑ ' : '↓ ') + (r.length === 1 ? 'New message' : r.length + ' new messages'); }
$('below').onclick = () => { const r = $('flow').querySelector('.fresh'); if (r) flash(r); };
/* read means: on the screen, while the person is there and moves */
let glance = 0;
const look = (e) => { if (glance || (e.target.closest && e.target.closest('.play'))) return; glance = setTimeout(() => { glance = 0; if (document.hidden || !inRoom()) return; const rows = [...$('flow').querySelectorAll('.fresh')].filter(onScreen); if (rows.length) { rows.forEach((r) => { const x = byRef(r.dataset.row), s = seen(d); if (x.m && x.m.utc > (s[x.t.id] || '')) s[x.t.id] = x.m.utc; r.classList.remove('fresh'); }); told2.delete(d); keepSeen(d); } badges(); }, 3000); };
['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown'].forEach((e) => document.addEventListener(e, look, { passive: true }));
/** Something came in from Figma. The new row opens up in the list; the chat stays where the person is reading. */
function arrived(list, wasLow) {
  clearTimeout(glance); glance = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, here = list.filter((x) => x.f === d), said = list.filter((x) => x.m);
  if (!still) here.forEach((x) => { const row = document.querySelector('[data-talk="' + CSS.escape(x.t.id) + '"]'); if (row && x.m) { const h = row.offsetHeight; row.animate([{ height: 0, paddingTop: 0, paddingBottom: 0, opacity: 0, overflow: 'hidden' }, { height: h + 'px', opacity: 1, overflow: 'hidden' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); row.classList.add('came'); }
    const bub = x.m && $('flow').querySelector('[data-row="' + CSS.escape(ref(x.t, x.m)) + '"]'); if (bub) bub.classList.add('came'); });
  if (inRoom() && wasLow && $('flow').querySelector('.fresh')) roll().scrollTo({ top: 1e6, behavior: still ? 'instant' : 'smooth' });
  setTimeout(point, 500);
  const x = said[said.length - 1] || list[list.length - 1]; if (!x) return;
  if (said.length && inRoom() && said.every((y) => y.f === d && $('flow').querySelector('[data-row="' + CSS.escape(ref(y.t, y.m)) + '"]'))) return;
  say(!said.length ? (list.length === 1 ? 'Resolved in Figma: ' + C.title(x.t) : list.length + ' threads resolved in Figma') : said.length === 1 ? x.m.who + (x.reply ? ' replied on ' : ' commented on ') + x.t.frame + (x.f === d ? '' : ' in ' + x.f.file) : said.length + ' new comments from Figma', false,
    () => jump({ f: x.f, t: x.t, m: x.m || C.says(x.t).pop(), ref: ref(x.t, x.m || C.says(x.t).pop()) }));
}
const atEnd = () => roll().scrollHeight - roll().scrollTop - roll().clientHeight < 80;
const say = (s, undo, go) => { const x = $('toast'); x.firstChild.textContent = s; $('undo').hidden = !undo; $('see').hidden = !go; $('see').onclick = () => { x.hidden = true; go(); }; x.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { x.hidden = true; }, undo || go ? 7000 : 3500); };
const change = (label, f) => {
  const before = C.sortOf(d);
  f();
  past = { key: d.key, patch: C.changes(C.sortOf(d), before) };
  store(past); draw(true); say(label, true);
};
$('undo').onclick = async () => {
  const action = past;
  if (!action || action.key !== d.key) return;
  $('toast').hidden = true; ver = null;
  if (DEMO) { C.arrange(d, { ...C.sortOf(d), ...action.patch }); draw(true); return; }
  busy++;
  queue = queue.then(async () => {
    if (!action.written) return;
    const x = await call('/api/edit', { file: action.key, patch: action.patch, expected: action.written });
    if (x.skipped) say('Someone else changed this. Their changes were kept.');
  }).catch((e) => say(e.message)).finally(() => { busy--; });
  await queue;
  await pull();
  if (!isView(fn) && !d.functions.some((f) => f.id === fn)) { fn = '*'; draw(true); }
};

/* sorting threads */
const put = (ids, to) => { const inRoom = ids.includes(open); change((ids.length > 1 ? ids.length + ' threads' : 'Moved') + ' to ' + nameOf(to), () => { d.threads.forEach((t) => { if (ids.includes(t.id)) { t.fn = to; t.auto = false; } }); sel.clear(); picking = false; }); if (inRoom && !open) view('list'); };
/* the sheet from the right: which threads are in this function. Ungrouped is there at once, the other functions are one page further, as outside. Nothing moves before the button is pressed */
let take = null;
const X = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>', BACK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 3.5L6 10l6.5 6.5"/></svg>';
const diff = () => { const t = d.threads; return { add: t.filter((x) => x.fn !== take.fn && take.on.has(x.id)), out: t.filter((x) => x.fn === take.fn && !take.on.has(x.id)) }; };
const bringRow = (t, q, text) => { const s = C.state(t), leaf = C.leaf(d, t.fn), on = take.on.has(t.id); return '<button class="talk" data-take="' + esc(t.id) + '" aria-pressed="' + on + '"><span class="pickme" aria-hidden="true">' + (on ? '✓' : '') + '</span><span><strong><span class="name2">' + lit(C.title(t), q) + '</span><small class="' + s.cls + '">' + s.short + '</small></strong>' + (text ? '<p>' + lit(part(text, q), q) + '</p>' : '') + '<span class="from">' + (q && leaf !== t.frame ? '<span class="leaf">' + esc(leaf) + '</span>' : '') + (!q && leaf === t.frame ? '' : lit(t.frame, q) + ' · ') + dayOf(C.newest(t)) + '</span></span></button>'; };
const bringPart = (head, list) => { const n = take.more.has(head) ? list.length : 8; return !list.length ? '' : (head ? '<h3>' + esc(head) + '</h3>' : '') + list.slice(0, n).map((t) => bringRow(t, '')).join('') + (list.length > n ? '<button class="rest" data-rest="' + esc(head) + '">Show all ' + list.length + '</button>' : ''); };
function bring() {
  const q = $('seekThread').value.trim(), own = (id) => newestFirst(d.threads.filter((t) => t.fn === id)), name = C.leaf(d, take.fn), at = take.at;
  const rows = C.kids(d, at || '').map((f) => [f, d.threads.filter((t) => t.fn !== take.fn && C.within(d, f.id).includes(t.fn)).length]).filter((x) => x[1]).map(([f, n]) => '<li><button class="fn" data-into="' + esc(f.id) + '"><svg class="dir" viewBox="0 0 20 20" aria-hidden="true">' + ICON.f + '</svg><span>' + esc(f.name) + '</span><small>' + n + '</small><svg class="chev" viewBox="0 0 10 20" aria-hidden="true"><path d="M2 5l5 5-5 5"/></svg></button></li>');
  $('bt').textContent = at ? C.leaf(d, at) : (own(take.fn).length ? 'Threads in ' : 'Add to ') + name; $('outOf').innerHTML = at ? BACK : X; $('outOf').setAttribute('aria-label', at ? 'Back' : 'Close');
  if (q) { const seen = new Set(), hits = C.search(d, q).filter((h) => !seen.has(h.t.id) && seen.add(h.t.id)); $('bring').innerHTML = loose(hits) + hits.slice(0, take.more.has('?') ? hits.length : 100).map((h) => bringRow(h.t, q, h.text === C.says(h.t)[0].text ? '' : (h.m.who ? h.m.who + ': ' : '') + h.text)).join('') + (hits.length > 100 && !take.more.has('?') ? '<p class="empty"><button data-rest="?">Show more (' + (hits.length - 100) + ')</button></p>' : '') || empty('No thread found.', ['clear2', 'Clear the search']); }
  else $('bring').innerHTML = (at ? pages(rows) + bringPart('', own(at)) : bringPart('In ' + name, own(take.fn)) + bringPart('Ungrouped', own('')) + (rows.length ? '<h3>Functions</h3>' + pages(rows) : '')) || empty('No comments in this file yet.', FIGMA);
  bringSum();
}
const bringSum = () => { const { add, out } = diff(), a = add.length, o = out.length; $('bringFoot').hidden = !a && !o; $('bringIn').textContent = a && o ? 'Add ' + a + ', take out ' + o : a ? 'Add ' + a + (a === 1 ? ' thread' : ' threads') : 'Take out ' + o + (o === 1 ? ' thread' : ' threads'); };
const fill2 = () => { if (isView(fn)) return; take = { fn, at: '', on: new Set(d.threads.filter((t) => t.fn === fn).map((t) => t.id)), more: new Set() }; $('seekThread').value = ''; bring(); $('sheet').showModal(); $('bring').scrollTop = 0; };
const bringTo = (at, dir) => { take.at = at; take.more.delete(''); $('seekThread').value = ''; bring(); $('bring').scrollTop = 0; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ['bring', 'bt'].forEach((id) => $(id).animate([{ transform: 'translateX(' + dir * 60 + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' })); };
const shut = () => { const x = $('sheet'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { x.close(); return; } x.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 200, easing: 'ease-in' }).onfinish = () => x.close(); };
const back2 = () => { if (take.at) bringTo((d.functions.find((f) => f.id === take.at) || {}).parent || '', -1); else shut(); };
const unsaved = () => { const { add, out } = diff(); return add.length + out.length; };
$('edit').onclick = fill2; $('outOf').onclick = back2; $('seekThread').oninput = () => { bring(); $('bring').scrollTop = 0; };
$('bring').onclick = (e) => { const into = e.target.closest('[data-into]'), rest = e.target.closest('[data-rest]'), b = e.target.closest('[data-take]'); if (into) bringTo(into.dataset.into, 1); else if (rest) { take.more.add(rest.dataset.rest); bring(); } else if (b) { const id = b.dataset.take, on = !take.on.has(id); if (on) take.on.add(id); else take.on.delete(id); b.setAttribute('aria-pressed', on); b.firstChild.textContent = on ? '✓' : ''; bringSum(); } };
$('bringIn').onclick = () => { const { add, out } = diff(), to = take.fn, name = C.leaf(d, to), n = (l) => l.length + (l.length === 1 ? ' thread' : ' threads'); shut(); change([add.length && 'Added ' + n(add) + ' to ' + name, out.length && (add.length ? out.length + ' now Ungrouped' : n(out) + ' now Ungrouped')].filter(Boolean).join(', '), () => { add.forEach((t) => { t.fn = to; t.auto = false; }); out.forEach((t) => { t.fn = ''; t.auto = false; }); }); };
/* press beside it, or swipe it back to the right: it goes, unless something is ticked that is not saved yet */
$('sheet').onclick = (e) => { if (e.target === $('sheet') && e.clientX < $('sheet').getBoundingClientRect().left && !unsaved()) shut(); };
let from2 = null; $('sheet').addEventListener('touchstart', (e) => { from2 = e.touches.length === 1 && !e.target.closest('input') ? e.touches[0] : null; }, { passive: true });
$('sheet').addEventListener('touchend', (e) => { const a = from2, b = e.changedTouches[0]; from2 = null; if (a && b.clientX - a.clientX > 70 && Math.abs(b.clientY - a.clientY) < 40 && (take.at || !unsaved())) back2(); }, { passive: true });
/* the keyboard of a phone covers the bottom: the sheet then ends above it */
if (window.visualViewport) { const v = visualViewport, fit = () => { const k = innerHeight - v.height > 120 && v.scale === 1; $('sheet').style.height = k ? v.height + 'px' : ''; $('sheet').style.top = k ? v.offsetTop + 'px' : ''; }; v.addEventListener('resize', fit); v.addEventListener('scroll', fit); }
$('pick').onclick = () => { picking = !picking; sel.clear(); draw(true); };
$('moveall').onclick = () => choose('Move to', null, 'Ungrouped', '', (to) => put([...sel], to), [...sel]);
$('move').onclick = () => choose('Move to', d.threads.find((t) => t.id === open).fn, 'Ungrouped', '', (to) => put([open], to), [open]); $('away').onclick = () => $('place').close();
const climb = (e) => { const b = e.target.closest('[data-crumb]'); if (b) go(b.dataset.crumb, -1); }; $('trail').onclick = $('above').onclick = climb;
$('talks').onclick = (e) => { if (pen(e)) return; if (e.target.closest('[data-fill]')) { fill2(); return; } if (e.target.id === 'older') { rows += 300; draw(true); return; } const p = e.target.closest('[data-fn]'); if (p) { go(p.dataset.fn, 1); return; } const r = e.target.closest('[data-hit]'); if (r) { jump(found(scope)[+r.dataset.hit]); return; } const b = e.target.closest('[data-talk]'); if (!b) return; const id = b.dataset.talk; if (!picking && (e.ctrlKey || e.metaKey)) { picking = true; if (open) sel.add(open); } if (picking) { sel.has(id) ? sel.delete(id) : sel.add(id); draw(true); } else { left = scrollY; open = id; ver = null; if (!$('see').hidden) $('toast').hidden = true; draw(); view('room'); if (!wide()) slide(1); } };
const all = () => { much = 40; open = null; ver = null; draw(); }; $('chat').onclick = () => { all(); view('room'); };

const jump = (h) => { if (!h) return; hit = h; if (d !== h.f) use(h.f); fn = h.t.fn; side = home(fn); open = h.t.id; ver = null; picking = false; draw(); view('room'); const el = h.m.kind === 'version' ? document.getElementById('ver-' + h.ref) : h.old ? document.getElementById('first-' + h.ref) : [...$('flow').querySelectorAll('[data-row="' + CSS.escape(h.ref) + '"]')].pop(); if (el) flash(el); };
const use = (f) => { d = f; fn = '*'; much = 40; open = ver = past = null; sel.clear(); $('toast').hidden = true; };
/* the next step on a page with nothing on it */
const NEXT = { all: () => { show = $('show').value = 'all'; draw(true); }, clear: () => { $('find').value = ''; draw(); $('find').focus(); }, wide: () => { scope = 'all'; draw(); }, comments: () => go('*', 1), decisions: () => { $('find').value = ''; go('!', 1); }, clear2: () => { $('seekThread').value = ''; bring(); $('seekThread').focus(); } };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-next]'); if (b) NEXT[b.dataset.next](); });
/* the two tabs */
const turn2 = (to) => { side = to; paintTree(); badges(); };
$('sides').onclick = (e) => { const b = e.target.closest('[data-side]'); if (b) turn2(b.dataset.side); };
$('sides').onkeydown = (e) => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); turn2(side === 'status' ? 'fns' : 'status'); document.querySelector('[data-side=' + CSS.escape(side) + ']').focus(); };

/* which Figma file: the folders of Figma, opened and closed, with a search above them. The files used last are on top */
const when2 = new WeakMap(), latest = (f) => { if (!when2.has(f)) when2.set(f, f.threads.reduce((a, t) => { const n = C.newest(t); return n > a ? n : a; }, '')); return when2.get(f); };
let folds = {}; try { folds = (!DEMO && JSON.parse(localStorage.getItem('designtrace-folders'))) || {}; } catch (e) { /* then as at first */ }
const unfolded = (name, list) => (Object.prototype.hasOwnProperty.call(folds, name) ? folds[name] : FILES.length < 7 || list.includes(d));
function shelf() {
  const w = $('seekFile').value.toLowerCase().split(/\s+/).filter(Boolean), by = new Map(), last = (l) => l.reduce((a, f) => (latest(f) > a ? latest(f) : a), ''), down = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
  FILES.filter((f) => { const s = (f.file + ' ' + (f.folder || '')).toLowerCase(); return w.every((x) => s.includes(x)); }).sort((a, b) => down(latest(a), latest(b))).forEach((f) => { const k = f.folder || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(f); });
  const badge = (n) => (n ? '<em>+' + n + '</em>' : ''), bad = (f) => { const s = S && S.files.find((x) => x.key === f.key); return s && s.problem; };
  const row = (f, level) => '<button role="treeitem" tabindex="-1" aria-level="' + level + '" aria-selected="' + (f === d) + '" data-file="' + esc(f.key) + '"><svg viewBox="0 0 20 20" aria-hidden="true">' + (f === d ? '<path d="M4 10.5l4 4 8-9"/>' : '') + '</svg><span>' + esc(f.file) + '</span>' + badge(newIn(f)) + '<small' + (bad(f) ? ' class="bad">Problem' : '>' + (latest(f) ? C.day(latest(f)) : '')) + '</small></button>';
  const names = [...by.keys()].filter(Boolean).sort((a, b) => down(last(by.get(a)), last(by.get(b))));
  $('shelf').innerHTML = names.map((n) => { const l = by.get(n), is = !!w.length || unfolded(n, l); return '<button role="treeitem" tabindex="-1" aria-level="1" aria-expanded="' + is + '" data-folder="' + esc(n) + '"><svg class="chev" viewBox="0 0 10 20" aria-hidden="true"><path d="M2 5l5 5-5 5"/></svg><svg class="dir" viewBox="0 0 20 20" aria-hidden="true">' + ICON.f + '</svg><span>' + esc(n) + '</span>' + (is ? '' : badge(l.reduce((a, f) => a + newIn(f), 0))) + '<small>' + l.length + '</small></button>' + (is ? l.map((f) => row(f, 2)).join('') : ''); }).join('') + (by.get('') || []).map((f) => row(f, 1)).join('') || '<p class="empty">No file with this name.</p>';
  const first = $('shelf').querySelector('[aria-selected=true]') || $('shelf').querySelector('button'); if (first) first.tabIndex = 0;
  $('noFolders').hidden = !(S && S.noFolders);
}
$('file').onclick = () => { const p = $('finder'), at = $('file').getBoundingClientRect(); $('seekFile').value = ''; shelf(); p.showPopover(); const left = wide() ? at.left : 12; p.style.left = left + 'px'; p.style.top = at.bottom + 8 + 'px'; p.style.maxHeight = innerHeight - at.bottom - 24 + 'px'; if (matchMedia('(hover: hover)').matches) $('seekFile').focus(); const on = $('shelf').querySelector('[aria-selected=true]'); if (on) on.scrollIntoView({ block: 'nearest' }); };
$('finder').addEventListener('toggle', (e) => $('file').setAttribute('aria-expanded', e.newState === 'open'));
const fold = (b, to) => { const n = b.dataset.folder; folds[n] = to; if (!DEMO) try { localStorage.setItem('designtrace-folders', JSON.stringify(folds)); } catch (e) { /* only this visit, then */ } shelf(); const back = [...$('shelf').querySelectorAll('[data-folder]')].find((x) => x.dataset.folder === n); if (back) back.focus({ preventScroll: true }); };
const pickFile = (k) => { const f = FILES.find((x) => x.key === k); $('finder').hidePopover(); if (!f) return; use(f); hit = null; show = $('show').value = 'all'; $('find').value = ''; draw(); view('tree'); };
$('shelf').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.file) pickFile(b.dataset.file); else if (!$('seekFile').value.trim()) fold(b, b.getAttribute('aria-expanded') !== 'true'); };
$('shelf').onkeydown = (e) => { const all = [...$('shelf').querySelectorAll('button')], b = e.target.closest('button'), i = all.indexOf(b), is = b && b.getAttribute('aria-expanded'), free = !$('seekFile').value.trim(), to = (x) => { if (x) x.focus(); };
  if (e.key === 'ArrowDown') to(all[i + 1]); else if (e.key === 'ArrowUp') to(all[i - 1] || $('seekFile')); else if (e.key === 'Home') to(all[0]); else if (e.key === 'End') to(all[all.length - 1]);
  else if (e.key === 'ArrowRight') { if (is === 'false' && free) fold(b, true); else if (is) to(all[i + 1]); } else if (e.key === 'ArrowLeft') { if (is === 'true' && free) fold(b, false); else if (!is) to(all.slice(0, i).reverse().find((x) => x.dataset.folder != null)); } else return; e.preventDefault(); };
$('seekFile').oninput = shelf; $('seekFile').onkeydown = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); const b = $('shelf').querySelector('button'); if (b) b.focus(); } else if (e.key === 'Enter') { const b = $('shelf').querySelector('[data-file]'); if (b && e.target.value.trim()) pickFile(b.dataset.file); } };
$('addFile').onclick = () => { $('finder').hidePopover(); prefs(); $('link2').focus(); };
$('show').onchange = (e) => { show = e.target.value; ver = null; draw(); };
$('scopes').onclick = (e) => { const b = e.target.closest('[data-scope]'); if (b) { scope = b.dataset.scope; draw(true); } };

/* names for functions, from Figma or from the person's own AI. Nothing moves before Apply */
const N = DTSuggest; let ideas = [];
const offer = (list) => { ideas = list; const n = list.reduce((a, g) => a + g.threads.length, 0);
  $('ideaText').textContent = !n ? 'No line of this answer could be used. It should look like: 1234 = Checkout / Card form' : 'For ' + n + (n === 1 ? ' thread' : ' threads') + '. Change a name or untick it. A slash makes a level. Nothing moves before you press Apply.';
  $('ideaList').innerHTML = list.map((g, i) => { const t = d.threads.find((x) => x.id === g.threads[0]); return '<div class="idea"><input type="checkbox" checked data-use="' + i + '" aria-label="Use this"><input class="field" data-name="' + i + '" aria-label="Name of the function" value="' + esc(g.names.join(' / ')) + '"><small>' + (g.fn ? '' : 'New · ') + g.threads.length + (g.threads.length === 1 ? ' thread' : ' threads') + '</small><p>' + esc(C.says(t)[0].text) + '</p></div>'; }).join('');
  $('useIdeas').hidden = !n; };
const sortWithAi = $('plan').onclick = () => { ideas = []; $('ideaText').textContent = $('ideaList').innerHTML = $('reply2').value = $('copied').textContent = ''; $('useIdeas').hidden = true; $('ideas').showModal(); };
$('copyAsk').onclick = async () => { const q = N.question(d); try { await navigator.clipboard.writeText(q.text); $('copied').textContent = 'Copied ' + q.count + (q.count === 1 ? ' thread' : ' threads') + (q.left ? '. The other ' + q.left + ' come next time.' : '.'); } catch (e) { $('reply2').value = q.text; $('reply2').select(); $('copied').textContent = 'Copy the text below yourself, then paste the answer over it.'; } };
$('reply2').oninput = (e) => { if (e.target.value.trim()) offer(N.answer(d, e.target.value)); };
$('noIdeas').onclick = () => $('ideas').close();
$('useIdeas').onclick = () => { const use = ideas.map((g, i) => ({ ...g, names: N.names(document.querySelector('[data-name="' + i + '"]').value), on: document.querySelector('[data-use="' + i + '"]').checked })).filter((g) => g.on && g.names.length), n = use.reduce((a, g) => a + g.threads.length, 0); $('ideas').close(); if (n) change('Sorted ' + n + (n === 1 ? ' thread' : ' threads'), () => N.apply(d, use, newId)); };

/* the tree */
/** One small window for every name: of a new function (id null, inside parent) or of one that is there. */
function naming(id, parent, ids) {
  const f = id && d.functions.find((x) => x.id === id); if (id && !f) return;
  $('nt').textContent = id ? 'Rename function' : parent ? 'New function inside ' + C.leaf(d, parent) : 'New function'; $('name').value = f ? f.name : ''; $('naming').showModal(); $('name').focus(); $('name').select();
  $('nameForm').onsubmit = (e) => { e.preventDefault(); const n = $('name').value.trim(); if (!n) return; $('naming').close();
    if (ids) { const room = ids.includes(open); change('Moved to ' + n, () => { const x = { id: newId(), name: n, parent: '' }; d.functions.push(x); d.threads.forEach((t) => { if (ids.includes(t.id)) { t.fn = x.id; t.auto = false; } }); sel.clear(); picking = false; }); if (room && !open) view('list'); return; }
    if (!id) { change('Made ' + n, () => { const x = { id: newId(), name: n, parent }; d.functions.push(x); fn = x.id; side = 'fns'; open = null; $('find').value = ''; }); view('list'); return; }
    const g = d.functions.find((x) => x.id === id); if (g && g.name !== n) change('Renamed to ' + n, () => { g.name = n; }); else draw(true); };
}
$('noName').onclick = () => $('naming').close(); $('naming').onclose = () => document.querySelectorAll('.slip').forEach((x) => { if (x.scrollLeft) x.scrollTo({ left: 0, behavior: gently() }); });
/* a row of a function slides to the left and shows a pen, one row at a time. With a mouse the pen shows by itself */
const pen = (e) => { const b = e.target.closest('[data-pen]'); if (b) naming(b.dataset.pen); return !!b; };
document.addEventListener('scroll', (e) => { const r = e.target; if (r.classList && r.classList.contains('slip') && r.scrollLeft > 8) document.querySelectorAll('.slip').forEach((x) => { if (x !== r && x.scrollLeft) x.scrollTo({ left: 0, behavior: gently() }); }); }, { capture: true, passive: true });
const nest = (id, to) => change(to ? 'Now inside ' + C.leaf(d, to) : 'Now at the top level', () => { d.functions.find((f) => f.id === id).parent = to; });
const DO = { fill: fill2, sub: () => naming(null, fn), ren: () => naming(fn), into: () => choose('Put ' + C.leaf(d, fn) + ' inside', d.functions.find((f) => f.id === fn).parent, 'Top level', fn, (to) => nest(fn, to)),
  del: () => change('Removed. Its threads moved one level up.', () => { const f = d.functions.find((x) => x.id === fn); d.threads.forEach((t) => { if (t.fn === fn) { t.fn = f.parent; t.auto = false; } }); d.functions.forEach((x) => { if (x.parent === fn) x.parent = f.parent; }); d.functions.splice(d.functions.indexOf(f), 1); fn = f.parent || '*'; if (!f.parent) view('tree'); }) };
$('menu').onclick = (e) => { const b = e.target.closest('[data-do]'); if (b) { $('menu').hidePopover(); if (d.functions.some((f) => f.id === fn)) DO[b.dataset.do](); } };
$('more').onclick = () => { const m = $('menu'), at = $('more').getBoundingClientRect(); m.firstChild.textContent = C.leaf(d, fn); { const own = C.within(d, fn); m.querySelector('[data-do=into]').hidden = !above() && d.functions.every((f) => own.includes(f.id)); } m.showPopover(); m.style.left = Math.max(10, Math.min(at.left, innerWidth - m.offsetWidth - 10)) + 'px'; m.style.top = Math.max(10, Math.min(at.bottom + 4, innerHeight - m.offsetHeight - 10)) + 'px'; };
$('tree').onclick = (e) => { if (pen(e)) return; if (e.target.closest('#new')) { naming(null, ''); return; } const b = e.target.closest('[data-fn]'); if (b) { $('find').value = ''; go(b.dataset.fn, 1); } };
$('find').oninput = () => { hit = null; rows = 150; draw(true); view('list'); }; $('find').onkeydown = (e) => { if (e.key === 'Enter') jump(found(scope)[0]); }; $('toTree').onclick = () => { if (query()) { $('find').value = ''; draw(); view('tree'); } else if (above()) go(above(), -1); else { view('tree'); slide(-1); } }; $('toList').onclick = () => { view('list'); scrollTo({ top: left, behavior: 'instant' }); slide(-1); };

/* versions: rename, remove, drag above another message */
const ref = C.ref, find = (v) => { const t = d.threads.find((x) => x.items.includes(v)); return t && { t, m: v }; };
const byRef = (r) => { const [id, i] = r.split(':'), t = d.threads.find((x) => x.id === id); return { t, m: t.items.find((m) => m.id === i) }; };
/* a version keeps the moment of the message it stands beside */
const beside = (v, m) => { v.at = m.edited || m.at; v.utc = m.editedUtc || m.utc; };
const last = (t) => t.items.reduce((a, b) => (a.edited || a.at) > (b.edited || b.at) ? a : b);
const place = (m, row) => { const from = find(m), to = byRef(row.dataset.row); if (from) from.t.items.splice(from.t.items.indexOf(m), 1); const revision = C.revisions(to.m)[Number(row.dataset.row.split(':')[2] || 0)];
  beside(m, row.classList.contains('old') ? revision : to.m); to.t.items.splice(to.t.items.indexOf(to.m), 0, m); };
const toEnd = (m, t) => { const from = find(m); from.t.items.splice(from.t.items.indexOf(m), 1); beside(m, last(t)); t.items.push(m); };
const edit = (m, fresh) => { ver = m; draw(true); $('vname').value = m.name; if (fresh) { $('vname').focus(); $('vname').select(); } };
const save = () => { if (!ver) return; const x = $('vname').value.trim(); if (x) ver.name = x; ver = null; draw(true); };
/* arrow keys do the same as dragging, for people without a mouse */
const step = (b, dir) => { const rows = [...$('flow').querySelectorAll('[data-row]')], up = rows.filter((r) => b.compareDocumentPosition(r) & 2), down = rows.filter((r) => b.compareDocumentPosition(r) & 4), m = byRef(b.dataset.ver).m;
  const go = dir < 0 ? up.length && (() => place(m, up[up.length - 1])) : down.length && (() => down[1] ? place(m, down[1]) : toEnd(m, byRef(down[0].dataset.row).t)); if (!go) return;
  change('Moved ' + m.name.split(' ')[0], go); const n = seek(m); if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'center' }); } };
const seek = (m) => { const f = find(m); return f && document.querySelector('[data-ver="' + CSS.escape(ref(f.t, f.m)) + '"]'); };
$('flow').onkeydown = (e) => { const b = e.target.closest('.ver'), dir = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (b && dir) { e.preventDefault(); step(b, dir); } };
$('verbar').onsubmit = (e) => { e.preventDefault(); save(); };
$('gone').onclick = () => { const m = ver; ver = null; if (!m) { draw(true); return; } change('Removed ' + m.name.split(' ')[0], () => { const x = find(m); x.t.items.splice(x.t.items.indexOf(m), 1); }); };
const flash = (el, how) => { el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); };
$('room').onclick = (e) => { if (!$('dim').hidden) return; if (e.target.id === 'later') { much += 100; draw(true); return; } const c = e.target.closest('[data-cast]'); if (c) { poll(c.closest('[data-row]').dataset.row, c.dataset.cast); return; } const b = e.target.closest('a.go,a[href^="#"],[data-ver],[data-add],[data-open]'); if (!b) return;
  if (b.className === 'go') { if (DEMO) { e.preventDefault(); say('In the real app this opens the comment at its place in Figma.'); } return; }
  if (b.tagName === 'A') { e.preventDefault(); const to = document.getElementById(b.getAttribute('href').slice(1)); if (to) flash(to); return; }
  if (b.dataset.open) { open = b.dataset.open; ver = null; draw(); return; }
  if (b.dataset.ver) { const m = byRef(b.dataset.ver).m; if (ver === m) save(); else { if (ver) save(); edit(m); } return; }
  const t = d.threads.find((x) => x.id === b.dataset.add), n = Math.max(0, ...d.threads.filter((y) => y.fn === t.fn).flatMap((y) => y.items).filter((m) => m.kind === 'version').map((m) => +(/^v(\d+)/i.exec(m.name) || [])[1] || 0)) + 1, m = { kind: 'version', id: newId(), name: 'v' + n + ' New version' };
  beside(m, last(t));
  if (ver) save(); t.items.push(m); edit(m, true); const el = seek(m); if (el) el.scrollIntoView({ block: 'center' }); };
/* voting: hover, or press and hold, or Enter on a message */
let on = null, wait = 0, press = null;
const hush = () => { clearTimeout(wait); $('vote').hidden = $('dim').hidden = true; if (on) on.classList.remove('held'); on = null; };
const ask = (row, held) => { hush(); on = row; const m = byRef(row.dataset.row).m, mine = (C.votes(m).find((v) => v.who.includes(d.me)) || {}).key, box = (row.querySelector('.bub') || row).getBoundingClientRect(), x = $('vote');
  x.innerHTML = '<p>' + (mine ? 'Press again to undo' : 'What do you think?') + '</p>' + C.VOTES.map(([key, sign, name]) => '<button data-key="' + esc(key) + '" aria-pressed="' + (key === mine) + '">' + sign + ' ' + name + '</button>').join('');
  x.hidden = false; $('dim').hidden = !held; if (held) row.classList.add('held'); const high = x.offsetHeight, right = row.classList.contains('mine'), top = box.top - high + (held ? -8 : 8);
  x.style.top = (top > (wide() ? 66 : 8) ? top : Math.min(box.bottom + (held ? 8 : -8), innerHeight - high - 8)) + 'px'; x.style.left = Math.max(10, Math.min(innerWidth - x.offsetWidth - 10, right ? box.right - x.offsetWidth : box.left)) + 'px'; };
$('flow').addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || lift) return; const b = e.target.closest('.bub, .note'), row = b && b.closest('[data-vote]'); clearTimeout(wait); if (row && row !== on) wait = setTimeout(() => ask(row), 250); else if (!row && on) wait = setTimeout(hush, 250); });
$('flow').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(hush, 250); } });
$('vote').onpointerenter = () => clearTimeout(wait); $('vote').onpointerleave = (e) => { if (e.pointerType === 'mouse') wait = setTimeout(hush, 250); };
$('flow').addEventListener('pointerdown', (e) => { const row = e.pointerType !== 'mouse' && !e.target.closest('a') && e.target.closest('[data-vote]'); if (row) press = { x: e.clientX, y: e.clientY, t: setTimeout(() => { press = null; ask(row, true); if (navigator.vibrate) navigator.vibrate(10); }, 420) }; });
const lose = () => { if (press) clearTimeout(press.t); press = null; };
document.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) lose(); }); document.addEventListener('pointerup', lose); document.addEventListener('pointercancel', lose);
$('flow').addEventListener('contextmenu', (e) => { if (matchMedia('(hover: none)').matches && e.target.closest('[data-vote]')) e.preventDefault(); });
$('dim').onclick = hush; document.addEventListener('scroll', () => { lose(); if (on) hush(); }, true);
const poll = (r, key) => { const m = byRef(r).m, v = C.VOTES.find((x) => x[0] === key); hush(); if (!DEMO) { cast(m, key); return; } let kept; change('', () => { kept = C.cast(m, d.me, key); }); say(kept ? 'You voted ' + v[1] + ' ' + v[2] : 'Vote taken back', true); };
$('vote').onclick = (e) => { const b = e.target.closest('[data-key]'); if (!b || !on) return; const r = on.dataset.row, keys = e.detail === 0; poll(r, b.dataset.key); const row = keys && document.querySelector('[data-vote][data-row="' + CSS.escape(r) + '"]'); if (row) row.focus({ preventScroll: true }); };
document.addEventListener('keydown', (e) => { const row = e.target.matches && e.target.matches('[data-vote]') && e.target; if (row && e.key === 'Enter') { e.preventDefault(); ask(row); $('vote').querySelector('button').focus(); } else if (e.key === 'Escape' && on) { const back = on; hush(); back.focus({ preventScroll: true }); } });
let told = false; const tell = () => { if (!told && matchMedia('(hover: none)').matches && document.body.dataset.view === 'room') { told = true; say('Press and hold a message to vote'); } };

/* the grab handle: works with a mouse and with a finger */
let lift = null;
$('flow').onpointerdown = (e) => { const b = e.target.closest('.ver'); if (!b || e.button || (e.pointerType !== 'mouse' && !e.target.closest('.grab'))) return; lift = { m: byRef(b.dataset.ver).m, b, x: e.clientX, y: e.clientY, id: e.pointerId }; };
const aim = (x, y) => { clear(); lift.to = null; const el = document.elementFromPoint(x, y), k = el && el.closest('[data-talk]');
  if (k) { k.classList.add('drop'); lift.to = () => toEnd(lift.m, d.threads.find((t) => t.id === k.dataset.talk)); return; }
  if (!el || !el.closest('#room')) return; const rows = [...$('flow').querySelectorAll('[data-row]')], row = rows.find((r) => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; }), slot = document.createElement('div'); slot.className = 'slot';
  if (row) { row.before(slot); lift.to = () => place(lift.m, row); } else { const end = rows[rows.length - 1]; end.after(slot); lift.to = () => toEnd(lift.m, byRef(end.dataset.row).t); } };
document.addEventListener('pointermove', (e) => { if (!lift || e.pointerId !== lift.id) return; if (!lift.ghost) { if (Math.hypot(e.clientX - lift.x, e.clientY - lift.y) < 6) return; lift.ghost = lift.b.cloneNode(true); lift.ghost.removeAttribute('id'); lift.ghost.removeAttribute('data-ver'); lift.ghost.classList.add('ghost'); document.body.append(lift.ghost); document.body.classList.add('dragging'); lift.b.classList.add('lifted');
    lift.roll = setInterval(() => { const box = $('flow').getBoundingClientRect(), low = Math.min(box.bottom, innerHeight), high = Math.max(box.top, wide() ? 0 : 90), by = lift.y < high + 50 ? -9 : lift.y > low - 50 ? 9 : 0; if (by) { roll().scrollTop += by; aim(lift.x, lift.y); } }, 16); }
  lift.x = e.clientX; lift.y = e.clientY; lift.ghost.style.left = lift.x + 'px'; lift.ghost.style.top = lift.y + 'px'; aim(lift.x, lift.y); });
const release = (drop) => { if (!lift) return; const l = lift; if (l.ghost) { clearInterval(l.roll); l.ghost.remove(); l.b.classList.remove('lifted'); document.body.classList.remove('dragging'); clear(); if (drop && l.to) change('Moved ' + l.m.name.split(' ')[0], l.to); const stop = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50); } lift = null; };
document.addEventListener('pointerup', () => release(true)); document.addEventListener('pointercancel', () => release(false)); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') release(false); });
$('reply').onclick = (e) => { if (DEMO) { e.preventDefault(); say('In the real app this opens the comment at its place in Figma.'); } };

/* dragging threads and functions onto the tree */
document.addEventListener('dragstart', (e) => { const b = e.target.closest && e.target.closest('[data-talk],[data-fn]'); drag = !b ? null : b.dataset.talk ? { talks: sel.has(b.dataset.talk) ? [...sel] : [b.dataset.talk] } : { fn: b.dataset.fn }; if (drag) e.dataTransfer.setData('text/plain', 'x'); if (drag && drag.talks && wide() && side !== 'fns') setTimeout(() => { if (drag) turn2('fns'); }); });
const clear = () => { document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop')); document.querySelectorAll('.slot').forEach((x) => x.remove()); };
const target = (e) => { if (!drag) return null; const f = e.target.closest('[data-fn]');
  if (!f || (isView(f.dataset.fn) && f.dataset.fn)) return null; const to = f.dataset.fn; if (drag.talks) return { el: f, cls: 'drop', go: () => put(drag.talks, to) };
  return drag.fn && !C.within(d, drag.fn).includes(to) ? { el: f, cls: 'drop', go: () => nest(drag.fn, to) } : null; };
document.addEventListener('dragover', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.el.classList.add(x.cls); } });
document.addEventListener('drop', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.go(); } });
document.addEventListener('dragend', () => { clear(); drag = null; });

$('share2').onclick = $('share').onclick = () => { const t = d.threads.find((x) => x.id === open); $('s1').textContent = t ? 'This thread: ' + C.title(t) : 'One thread (open it first)'; $('s2').textContent = isView(fn) && fn ? 'One function (choose it first)' : fn === '' ? 'Everything in Ungrouped' : 'This function: ' + nameOf(fn); const r = document.querySelectorAll('[name=what]'); r[0].disabled = !t; r[1].disabled = isView(fn) && fn !== ''; (t ? r[0] : r[1].disabled ? r[2] : r[1]).checked = true; holds(); $('dlg').showModal(); };
/** What will leave this computer, before it does. */
const chosen = () => { const w = document.querySelector('[name=what]:checked').value; return w === 'thread' ? { thread: open } : w === 'fn' ? { fn } : 'all'; };
const holds = () => { const l = C.pick(d, chosen()), m = l.flatMap(C.says), p = new Set(m.map((x) => x.who)).size; $('make').disabled = $('look').disabled = !m.length; $('maskHint').hidden = !$('hide').checked; $('holds').textContent = 'It will hold ' + m.length + (m.length === 1 ? ' comment' : ' comments') + ' from ' + p + (p === 1 ? ' person' : ' people') + ', with earlier texts and versions.'; };
$('dlg').onchange = holds;
const makePage = () => C.sharePage($('hide').checked ? C.hideNames(d) : d, chosen(), { css: DT.css, icon: DT.icon, now: C.local(Date.now()) });
const shareLink = () => { const w = chosen(); return '/share?file=' + d.key + (w.thread ? '&thread=' + w.thread : w === 'all' ? '' : '&fn=' + w.fn) + ($('hide').checked ? '&names=0' : ''); };
$('look').onclick = () => { if (DEMO && self !== top) { $('dlg').close(); say('In the app this opens the file. This web demo cannot open new windows.'); return; } if (DEMO) { const u = URL.createObjectURL(new Blob([makePage()], { type: 'text/html' })); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); return; } prepareShare(true); };
$('no').onclick = () => $('dlg').close();
/** Lets the browser save a page the engine makes. The Mac app hands it to the normal browser. */
const fetchFile = (p, look) => { const a = document.createElement('a'); a.href = p + '&k=' + DT.key; a.rel = 'noopener'; if (DT.native || look) a.target = '_blank'; else a.download = ''; document.body.append(a); a.click(); a.remove(); };
let looked = null;      /* what was looked at must be what is saved */
async function prepareShare(look) {
  const file = d, what = shareLink(), w = document.querySelector('[name=what]:checked').value, link = what + '&prepare=1' + (look ? '&look=1' : '');
  $('dlg').close();
  try {
    store();
    await queue;
    if (file.saveError) throw new Error(file.saveError);
    const ready = !look && looked && looked.what === what && looked.rev !== file.rev ? { changed: true } : await call(link + '&rev=' + encodeURIComponent(file.rev || 'changed'));
    if (ready.changed) {
      looked = null; await pull(); if (d.key !== file.key) return;
      $('share').onclick(); const r = document.querySelector('[name=what][value=' + w + ']'); if (!r.disabled) r.checked = true; holds();
      $('holds').textContent = 'The history has changed. ' + $('holds').textContent; return;
    }
    if (!ready.download) throw new Error('Could not prepare the file.');
    fetchFile(ready.download, look);
    looked = look ? { what, rev: file.rev } : null;
    if (!look) say('Download started');
  } catch (e) { say(e.message); }
}
$('make').onclick = () => { if (!DEMO) return prepareShare(false); const pick = document.querySelector('[name=what]:checked').value; $('dlg').close();
  if (DEMO && self !== top) { say('In the app this saves one small file. This web demo cannot save files.'); return; }
  const html = makePage(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = (pick === 'all' ? d.file : pick === 'fn' ? C.path(d, fn) : C.path(d, d.threads.find((t) => t.id === open).fn)).replace(/[^\p{L}\p{N}]+/gu, '-') + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Download started'); };

/* ---------- only in the app: loading, saving, set-up and settings ---------- */
let S = null, queue = Promise.resolve(), busy = 0, lost = false;
const call = async (p, body) => {
  if (DEMO) throw new Error('This is only a demo, so nothing was changed.');
  const res = await fetch(p + (p.includes('?') ? '&' : '?') + 'k=' + DT.key, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), x = await res.json();
  if (x.error && !(p === '/api/add' && x.failed)) throw new Error(x.error);
  return x;
};
/** Sends what is different since the last time, one after the other. If it cannot be saved, the screen goes back to what is saved. */
function store(action) {
  if (DEMO || !d.key) return;
  const f = d, is = C.sortOf(f), patch = C.changes(f.base, is);
  if (!Object.keys(patch).length) return;
  f.base = is; busy++;
  queue = queue.then(() => call('/api/edit', { file: f.key, patch })).then((x) => { if (action) action.written = x.written; if (x.was === f.rev) f.rev = x.rev; }, (e) => { f.rev = ''; f.saveError = e.message; say(e instanceof TypeError ? 'Not saved: DesignTrace is not running. Open it again.' : e.message); }).then(() => { busy--; });
}
/** Nothing is redrawn while the person is in the middle of something. */
const calm = () => !busy && !lift && !drag && !press && $('dim').hidden && $('vote').hidden && !$('menu').matches(':popover-open') && !$('dlg').open && !$('place').open && !$('ideas').open && !$('naming').open && !$('sheet').open && !$('copyDialog').open && !$('finder').matches(':popover-open');
let line = Promise.resolve();
const pull = (first) => (line = line.then(() => load(first)));
async function load(first) {
  if (DEMO) return;
  let fresh;
  try { fresh = await call('/api/state'); } catch (e) { lost = true; live(); return; }
  lost = false; S = fresh;
  if (!S.files.length) { setup(); if ($('settings').open) settings(); return; }
  $('setup').hidden = true; $('app').hidden = false;
  let redraw = first, seen = false; const news = [], low = atEnd();
  for (const f of [...S.files].sort((a, b) => (b.key === d.key) - (a.key === d.key))) {
    const i = FILES.findIndex((x) => x.key === f.key), had = FILES[i];
    if ((had && had.rev === f.rev && had.me === S.me) || !f.rev || !calm()) continue;
    let got; try { got = await call('/api/data?file=' + f.key); } catch (e) { continue; }
    if (!calm()) continue;
    got.base = C.sortOf(got); got.file = f.name;
    if (had) { news.push(...C.arrivals(had, got).map((x) => ({ ...x, f: got }))); FILES[i] = got; } else FILES.push(got);
    const here = had === d || !d.key;
    if (here) { d = got; ver = ver && d.threads.flatMap((t) => t.items).find((m) => m.id === ver.id) || null; }
    redraw = true;
    if (here) { draw(!first || seen); seen = true; if (first) live(); }   /* at once: a press must never meet old rows with new data, and the first file can be read while the others come in */
  }
  const order = S.files.map((f) => f.key), gone = FILES.filter((f) => !order.includes(f.key));
  if (gone.length) { FILES = FILES.filter((f) => !gone.includes(f)); redraw = true; if (gone.includes(d)) use(FILES[0] || { key: '', file: '', me: '', functions: [], threads: [] }); }
  FILES.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  if (redraw && calm()) draw(!first || seen);
  if (news.length) arrived(news, low);
  live();
}
const when = (utc) => { const x = C.local(utc), t = C.local(Date.now()); return x.slice(0, 10) === t.slice(0, 10) ? C.clock(x) : C.day(x) + ' ' + C.clock(x); };
/** The line under the file name. It is only there when something needs attention: that everything is fine is under Settings. */
function live() {
  const f = S && S.files.find((x) => x.key === d.key), b = $('live'); let text = '', bad = false;
  if (lost) { text = 'DesignTrace is not running. Open it again.'; bad = true; }
  else if (S.trouble || (f && f.problem)) { text = S.trouble || f.problem; bad = true; }
  else if (!S.figma) { text = 'Figma is not connected. See Settings.'; bad = true; }
  else if (S.paused) text = 'Off. Nothing is recorded.';
  else if (S.files.some((x) => x.unsafe)) { const x = S.files.find((y) => y.unsafe); text = x.name + ' · ' + x.warning; bad = true; }
  else if (f && !f.recording) text = 'Not recorded on this computer';
  else if (!f || !f.at) text = 'Checking Figma…';
  const auth = !lost && !S.trouble && f && f.problem && f.token && S.figma;
  const retry = !lost && !S.trouble && f && f.problem && !auth && S.figma && !S.paused;
  const action = lost || !text ? '' : retry ? 'Check again' : auth ? 'Replace token' : bad ? 'Settings' : S.paused ? 'Turn on' : '';
  b.innerHTML = esc(text) + (action ? ' <u>' + action + '</u>' : '');
  b.onclick = !action ? null : retry ? () => $('syncNow').click() : () => {
    prefs();
    if (auth) { $('tokenHead').scrollIntoView(); $('tokenHead').parentNode.querySelector('input').focus({ preventScroll: true }); }
  };
  b.hidden = !text; b.classList.toggle('bad', bad);
  if (S && $('settings').open) settings();
}

/* set-up: two steps, once */
function setup() {
  $('app').hidden = true; $('setup').hidden = false;
  $('recordWarning').textContent = S.trouble || '';
  $('step1').hidden = S.figma; $('done1').hidden = !S.figma; $('step2').hidden = !S.figma;
}
/** Runs one request for a button, and says beside it what went wrong. */
const submit = async (b, msg, p, body, after) => {
  const m = $(msg), old = b.textContent; m.textContent = ''; m.className = 'msg'; b.disabled = true; if (b.dataset.busy) b.textContent = b.dataset.busy;
  try { const x = await call(p, body); await pull(); if (after) after(x); } catch (e) { m.textContent = e instanceof TypeError ? 'DesignTrace is not running. Open it again.' : e.message; m.className = 'msg bad'; }
  b.disabled = false;
  if (b === $('syncNow') && S) settings(); else b.textContent = old;
};
const goTo = (k) => { const f = FILES.find((x) => x.key === k); if (f) { use(f); draw(); view('tree'); } };
document.querySelectorAll('[data-token]').forEach((form) => { form.onsubmit = (e) => { e.preventDefault(); const i = form.querySelector('input'), m = form.dataset.token; submit(form.querySelector('button'), m, '/api/token', { token: i.value }, () => { i.value = ''; $(m).textContent = 'Saved on this computer.'; $(m).className = 'msg ok'; if (!$('setup').hidden) $('link1').focus(); }); }; });
document.querySelectorAll('[data-link]').forEach((form) => { form.onsubmit = (e) => { e.preventDefault(); const i = form.querySelector('input'), m = form.dataset.link; submit(form.querySelector('button'), m, '/api/add', { link: i.value }, (x) => {
    if (x.key) goTo(x.key);
    const batch = x.added != null;
    if (batch && !$('settings').open && $('setup').hidden) prefs();
    const input = $('settings').open ? $('link2') : i, msg = $('settings').open ? $('mAdd') : $(m);
    i.value = '';
    input.value = (x.retry || []).join(' ');
    msg.textContent = batch ? x.added + ' added, ' + x.had + ' already here, ' + x.failed.length + ' failed, ' + x.skipped + ' skipped. ' + x.failed.join(' ') : x.had ? 'This file is already recorded.' : 'Added.';
    msg.className = input.value ? 'msg bad' : 'msg ok';
    if (batch) input.scrollIntoView({ block: 'center' });
  }); }; });

/* settings */
const fill = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
function settings() {
  const active = S.files.filter((f) => f.recording), at = active.map((f) => f.okAt || '').sort().pop(), failed = active.filter((f) => f.problem).length;
  $('power').checked = S.figma && !S.paused;
  $('power').disabled = !S.figma;
  $('powerText').textContent = (!S.figma || S.paused ? 'Recording is off' : 'Recording is on') +
    (at ? ' · Checked ' + when(at) : '') + (failed ? ' · ' + failed + ' failed' : '');
  $('syncNow').hidden = !$('power').checked;
  $('syncNow').textContent = failed ? 'Check again' : 'Check Figma now';
  $('files').innerHTML = S.files.map((f) => '<div class="row"><span class="grow"><span class="name">' + esc(f.name) + (f.private ? ' · Private' : '') + '</span><small' + (f.warning || f.problem ? ' class="bad"' : '') + '>' + esc([f.problem, f.warning].filter(Boolean).join(' · ') || (x => (x && x.folder ? x.folder + ' · ' : ''))(FILES.find((x) => x.key === f.key)) + f.threads + (f.threads === 1 ? ' comment, ' : ' comments, ') + f.open + ' open') + '</small></span>' + (f.recording ? '<button data-stop="' + esc(f.key) + '" aria-label="Stop recording ' + esc(f.name) + '">Stop</button>' : '<span class="pill">' + (S.ownFolder && !f.private ? 'From the shared folder' : 'Stopped') + '</span>') + '</div>').join('');
  const names = [...new Set(FILES.flatMap((f) => f.threads.flatMap((t) => C.says(t).map((m) => m.who))).concat(S.me || []))].sort(), html = '<option value="">Choose your name</option>' + names.map((n) => '<option>' + esc(n) + '</option>').join('');
  if ($('me').dataset.names !== html) $('me').innerHTML = $('me').dataset.names = html; fill('me', S.me);
  $('voting').checked = S.voting; fill('every', String(S.interval)); $('path').textContent = S.record; $('pickDir').hidden = !S.canPick; $('ownDir').hidden = $('addTo').hidden = !S.ownFolder;
  $('loginRow').hidden = S.startAtLogin == null; $('login').checked = !!S.startAtLogin; $('forget').hidden = !S.figma; $('ver').textContent = 'DesignTrace ' + S.version;
}
const prefs = () => { if (!S) return; settings(); $('settings').showModal(); };
const set = async (body, id) => { if (DEMO) { Object.assign(S, body, body.paused == null ? {} : { paused: body.paused }); settings(); return; } try { await call('/api/settings', body); } catch (e) { say(e.message); } await pull(); };
{
  const only = () => { if (DEMO) $('ver').textContent = 'This is only a demo, so nothing was saved or stopped.'; return DEMO; };
  $('gear').onclick = prefs; if ($('gear1')) $('gear1').onclick = prefs;
  $('closeSettings').onclick = () => $('settings').close();
  $('power').onchange = (e) => set({ paused: !e.target.checked }); $('me').onchange = (e) => set({ me: e.target.value }); $('voting').onchange = (e) => set({ voting: e.target.checked });
  $('every').onchange = (e) => set({ interval: +e.target.value }); $('login').onchange = (e) => set({ startAtLogin: e.target.checked });
  $('syncNow').onclick = (e) => submit(e.target, 'mSync', '/api/sync', {});
  $('files').onclick = (e) => { const b = e.target.closest('[data-stop]'); if (b) submit(b, 'mSync', '/api/remove', { key: b.dataset.stop }); };
  $('pickDir').onclick = (e) => submit(e.target, 'mDir', '/api/pick-folder', {}, chooseCopies); $('ownDir').onclick = (e) => submit(e.target, 'mDir', '/api/folder', { path: '' }, chooseCopies);
  $('dirForm').onsubmit = (e) => { e.preventDefault(); submit($('dirForm').querySelector('button'), 'mDir', '/api/folder', { path: $('dir').value }, chooseCopies); };
  $('forget').onclick = (e) => submit(e.target, 'mTok', '/api/disconnect', {}, () => { $('mTok').textContent = 'Removed. Also delete it in Figma, under Settings > Security.'; $('mTok').className = 'msg ok'; });
  $('plan2').onclick = () => { $('settings').close(); sortWithAi(); };
  $('export').onclick = () => only() || fetchFile('/export?file=' + d.key);
  $('quit').onclick = async () => { if (only()) return; try { await call('/api/quit', {}); } catch (e) { /* already gone */ } document.body.innerHTML = '<p class="bye">DesignTrace has stopped. Nothing is recorded until you open it again. You can close this window.</p>'; clearInterval(beat); };
  $('votesOn').onclick = async () => { $('ask').close(); await set({ voting: true }); if (asked) cast(asked[0], asked[1]); }; $('votesOff').onclick = () => $('ask').close();
}
function chooseCopies(plan) {
  if (!plan.files) return;
  const dialog = $('copyDialog');
  $('destination').textContent = plan.path;
  $('copyError').textContent = plan.gone ? 'The old folder cannot be reached. Its history stays there.' : '';
  $('copyFiles').innerHTML = plan.files.map((f) => '<label><input type="checkbox" value="' + esc(f.key) + '"' + (plan.empty ? ' checked' : '') + '><span>' + esc(f.name) + (f.folder ? '<br><small>' + esc(f.folder) + '</small>' : '') + '</span></label>').join('');
  $('copyCancel').onclick = () => dialog.close();
  const label = () => { $('copyConfirm').textContent = $('copyFiles').querySelector(':checked') ? 'Copy selected files' : 'Use folder'; };
  $('copyFiles').onchange = label; label();
  $('copyConfirm').onclick = (e) => {
    const copy = [...$('copyFiles').querySelectorAll(':checked')].map((x) => x.value);
    submit(e.target, 'copyError', '/api/folder', { path: plan.path, copy }, () => { dialog.close(); $('dir').value = ''; moved(); });
  };
  dialog.showModal();
}
const moved = () => { $('mDir').textContent = 'Now saved here. The old folder was left as it was.'; $('mDir').className = 'msg ok'; };
/** A vote goes to Figma, under the person's own name. Off until they say yes. */
let asked = null;
async function cast(m, key) {
  if (!S.voting) { asked = [m, key]; $('ask').showModal(); return; }
  if (!S.me) { say('Choose your name in Settings first.', false, prefs); return; }
  const f = d, had = C.votes(m).find((v) => v.who.includes(S.me)), next = had && had.key === key ? '' : key, v = C.VOTES.find((x) => x[0] === key);
  C.cast(m, S.me, key); draw(true); busy++;
  try { await call('/api/vote', { file: f.key, comment: m.id, vote: next }); say(next ? 'You voted ' + v[1] + ' ' + v[2] + ' in Figma' : 'Vote taken back in Figma'); } catch (e) { say(e instanceof TypeError ? 'DesignTrace is not running. Open it again.' : e.message); }
  busy--; f.rev = ''; pull();
}
const beat = DEMO ? 0 : setInterval(() => { if (!document.hidden) pull(); }, 4000);
/* the prototype plays what Figma would send. In the app load() does the same, without a button */
if (DEMO) {
  let turn = 0; const steps = DT.steps, tell2 = () => { $('stepText').textContent = turn ? steps[turn - 1].tell : 'In the app this happens by itself. Here, press the button.'; $('step').textContent = turn === steps.length ? 'Start again' : steps[turn].button; };
  $('step').onclick = () => { if (turn === steps.length) { location.reload(); return; } if (!calm()) return;
    const x = steps[turn++], at = Math.max(0, FILES.findIndex((f) => f.key === x.file)), had = FILES[at], got = JSON.parse(JSON.stringify(had)), low = atEnd(); (x.functions || []).forEach((f) => got.functions.push(f)); if (x.thread) got.threads.push(JSON.parse(JSON.stringify(x.thread)));
    const t = got.threads.find((y) => y.id === x.on); if (x.say) t.items.push({ ...x.say }); if (x.resolved) t.resolved = x.resolved;
    FILES[at] = got; if (d === had) d = got; draw(true); arrived(C.arrivals(had, got).map((y) => ({ ...y, f: got })), low); tell2(); };
  const now = new Date().toISOString();
  S = { files: FILES.map((f) => ({ key: f.key, name: f.file, recording: true, threads: f.threads.length, open: f.threads.filter((t) => !t.resolved).length, at: now, okAt: now, summary: 'Nothing new' })), figma: true, paused: false, me: 'Dee', voting: true, interval: 5, record: '~/.designtrace/record', canPick: true, ownFolder: false, startAtLogin: true, version: DT.version };
  FILES.forEach(seen); draw(); tell2();
} else { document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); }); pull(true); }
}
