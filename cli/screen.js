/**
 * The app screen, in the browser: the tree, the threads and the chat. It draws with cli/chat.js.
 * DT.files is set in the prototype (design/chat-prototype.html): then nothing is saved.
 * In the app DT.key is set: the data comes from cli/app.js, and every change goes back there.
 */
{
const DEMO = !!DT.files;
let FILES = DT.files || [], d = FILES[0] || { key: '', file: '', me: '', functions: [], threads: [] };
const C = DTChat, $ = (id) => document.getElementById(id), esc = C.esc, wide = () => matchMedia('(min-width: 901px)').matches;
/* views above the tree: every thread, those with a decision, and those Figma has no name for */
const VIEWS = { '*': 'All conversations', '!': 'Decisions', '': 'Other' }, isView = (id) => id in VIEWS, nameOf = (id) => VIEWS[id] || C.leaf(d, id);
let much = 40;
let fn = DEMO ? '2' : '*', open = null, editing = null, drag = null, picking = false, sel = new Set(), ver = null, past = null, show = 'all', scope = 'all', hit = null;
const roll = () => wide() ? $('flow') : document.scrollingElement;
/* sorts in the order things were made */
let clock = 0; const newId = () => (clock = Math.max(clock + 1, Date.now())).toString(36) + Math.random().toString(36).slice(2, 8);
const view = (v) => { document.body.dataset.view = v; if (!wide()) document.scrollingElement.scrollTo({ top: v === 'room' ? 1e6 : 0, behavior: 'instant' }); if (v === 'room') setTimeout(tell, 600); };
const fits = (t) => show === 'all' || (show === 'done') === !!t.resolved, query = () => $('find').value.trim();
const inside = (id) => { if (id === '*') return () => true; if (id === '!') return C.decided; const ids = new Set(id === '' ? [''] : C.within(d, id)); return (t) => ids.has(t.fn); };
const shown = () => { const is = inside(fn); return d.threads.filter((t) => is(t) && fits(t)).sort((a, b) => C.start(a) < C.start(b) ? -1 : 1); };
const count = (id) => { const is = inside(id); return d.threads.filter((t) => is(t) && fits(t)).length; };
/* search: a list of comments, in this thread, this file or all files */
const lit = (s) => { const w = C.words(query()).map((x) => x.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')); return w.length ? s.split(new RegExp('(' + w.join('|') + ')', 'gi')).map((x, i) => i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x)).join('') : esc(s); };
const found = (where) => (where === 'all' ? FILES : [d]).flatMap((f) => C.search({ ...f, threads: f.threads.filter((t) => fits(t) && (where !== 'thread' || t.id === open)) }, query()).map((h) => ({ ...h, f })));
const result = (h, i) => { const s = C.state(h.t), v = h.m.kind === 'version'; return '<button class="talk" data-hit="' + i + '"' + (hit && hit.ref === h.ref && hit.f.key === h.f.key && hit.old === h.old ? ' aria-current="true"' : '') + '>' + (v ? '<span class="av v" aria-hidden="true">v</span>' : '<span class="av t' + C.tone(h.m.who, C.people(h.f)) + '" aria-hidden="true">' + esc(C.initials(h.m.who)) + '</span>') + '<span><strong><span>' + (v ? 'Version' : lit(h.m.who)) + '</span><small class="' + s.cls + '">' + s.short + '</small></strong><span class="full">' + lit(h.text) + (h.old ? ' <i>(first text)</i>' : '') + '</span><span class="from">' + (C.leaf(h.f, h.t.fn) === h.t.frame ? '' : '<span class="leaf">' + esc(C.leaf(h.f, h.t.fn)) + '</span>') + lit(h.t.frame) + (scope === 'all' && h.f !== d ? '<br>' + esc(h.f.file) : '') + '</span></span></button>'; };
/* where something is: parents as links, never repeated in the lists below */
const crumbs = (list) => list.map((f) => '<button data-crumb="' + f.id + '">' + esc(f.name) + '</button>').join('<span aria-hidden="true">›</span>');
/* one tree to choose a place from, for threads and for functions */
const choose = (title, now, top, skip, go) => { const row = (id, name, inner) => '<li><button data-to="' + id + '"' + (id === now ? ' disabled' : '') + '><span>' + esc(name) + '</span>' + (id === now ? '<small>Now here</small>' : '') + '</button>' + (inner || '') + '</li>';
  const tree = (id) => { const k = C.kids(d, id).filter((f) => f.id !== skip); return k.length ? '<ul>' + k.map((f) => row(f.id, f.name, tree(f.id))).join('') + '</ul>' : ''; };
  $('wt').textContent = title; $('where').innerHTML = '<ul>' + row('', top) + '</ul>' + tree(''); $('where').onclick = (e) => { const b = e.target.closest('[data-to]'); if (b) { $('place').close(); go(b.dataset.to); } }; $('place').showModal(); };
const node = (f) => '<li>' + (editing === f.id ? '<input class="field" id="name" aria-label="Name of the function" value="' + esc(f.name) + '">'
  : '<div class="line' + (fn === f.id ? ' now' : '') + '"><button class="fn" draggable="true" data-fn="' + f.id + '"' + (fn === f.id ? ' aria-current="true"' : '') + '><span>' + esc(f.name) + '</span><small>' + count(f.id) + '</small></button><button class="more" data-more="' + f.id + '" aria-label="Change ' + esc(f.name) + '">⋯</button></div>') + (C.kids(d, f.id).length ? '<ul>' + C.kids(d, f.id).map(node).join('') + '</ul>' : '') + '</li>';
const talk = (t) => { const m = C.says(t), last = m[m.length - 1], s = C.state(t), v = C.votes(m.slice().reverse().find((x) => C.votes(x).length) || {});
  return '<button class="talk" draggable="true" data-talk="' + t.id + '"' + (picking ? ' aria-pressed="' + sel.has(t.id) + '"' : t.id === open ? ' aria-current="true"' : '') + '>' + (picking ? '<span class="pickme" aria-hidden="true">' + (sel.has(t.id) ? '✓' : '') + '</span>' : '<span class="av t' + C.tone(m[0].who, C.people(d)) + '" aria-hidden="true">' + esc(C.initials(m[0].who)) + '</span>') +
    '<span><strong>' + esc(t.frame) + '<small class="' + s.cls + '">' + s.short + '</small></strong><p>' + esc((m.length > 1 ? last.who + ': ' : '') + last.text) + '</p>' + (t.fn !== fn && C.leaf(d, t.fn) !== t.frame ? '<span class="from"><span class="leaf">' + esc(C.leaf(d, t.fn)) + '</span></span>' : '') + (v.length ? '<span class="tally">' + v.map((x) => '<span title="' + x.name + '">' + x.sign + ' ' + x.who.length + '</span>').join('') + '</span>' : '') + '</span></button>'; };
/* keep: stay where the chat is scrolled. Otherwise it opens at the newest message, like any chat. */
function draw(keep) {
  const at = document.activeElement, k = at && ['talk', 'fn', 'ver'].find((x) => at.dataset[x] != null), key = k && '[data-' + k + '="' + at.dataset[k] + '"]', top = roll().scrollTop; paint();
  store();
  const back = key && document.querySelector(key); if (back) back.focus({ preventScroll: true }); if (wide() || keep) roll().scrollTo({ top: keep ? top : 1e6, behavior: 'instant' });
}
function paint() {
  $('tree').innerHTML = Object.keys(VIEWS).filter((v) => v === '*' || v === fn || count(v)).sort((a, b) => '*!'.indexOf(b || 'x') < '*!'.indexOf(a || 'x') && a && b ? 1 : a === '' ? 1 : -1).map((v) => '<div class="line' + (fn === v ? ' now' : '') + '"><button class="fn" data-fn="' + v + '"' + (fn === v ? ' aria-current="true"' : '') + '><span>' + VIEWS[v] + '</span><small>' + count(v) + '</small></button></div>').join('') + '<div class="heading"><h2>Functions</h2><button id="new">+ New</button></div><ul>' + C.kids(d, '').map(node).join('') + '</ul>';
  const list = shown(), q = query(), name = nameOf(fn), up = C.trail(d, fn).slice(0, -1); if (!list.some((t) => t.id === open)) open = null; if (scope === 'thread' && !open) scope = 'file'; sel = new Set([...sel].filter((id) => list.some((t) => t.id === id)));
  $('title').textContent = q ? 'Found' : name; $('up').innerHTML = q ? '' : crumbs(up); $('pick').textContent = picking ? 'Done' : 'Select'; $('pick').hidden = q || !list.length; $('plan').hidden = q || picking || fn !== ''; $('chat').hidden = !!q;
  $('show').classList.toggle('set', show !== 'all'); $('scopes').hidden = !q;
  if (q) document.querySelectorAll('[data-scope]').forEach((b) => { b.hidden = b.dataset.scope === 'thread' && !open; b.setAttribute('aria-pressed', b.dataset.scope === scope); b.lastElementChild.textContent = found(b.dataset.scope).length; });
  $('talks').innerHTML = q ? found(scope).map(result).join('') || '<p class="empty">No comment found' + (show === 'all' ? '.' : ' with this filter.') + '</p>' : list.slice().reverse().map(talk).join('') || '<p class="empty">' + (show !== 'all' ? 'No ' + (show === 'done' ? 'resolved' : 'open') + ' threads here.' : fn === '*' ? 'No comments yet. As soon as someone comments in Figma, it appears here.' : fn === '!' ? 'No decisions yet. A reply in Figma that starts with "Decision:" appears here.' : 'No threads here yet. Drag one onto this function.') + '</p>';
  $('movebar').hidden = q || !picking || !sel.size; $('moveall').textContent = 'Move ' + sel.size + (sel.size === 1 ? ' thread' : ' threads');
  const t = d.threads.find((x) => x.id === open), more = t ? 0 : Math.max(0, list.length - much), now = t ? [t] : list.slice(more), s = t && C.state(t);
  $('frame').textContent = t ? t.frame : name; $('status').hidden = $('move').hidden = $('reply').hidden = !t; if (t) $('reply').href = t.link; $('trail').innerHTML = crumbs(!t ? up : t.fn ? C.trail(d, t.fn) : [{ id: '', name: 'Other' }]);
  if (t) { $('status').textContent = s.short; $('status').className = 'pill ' + s.cls; }
  $('jumps').innerHTML = C.jumps(now).replace('<p', '<div').replace('</p>', '</div>'); $('flow').innerHTML = (more ? '<p class="empty"><button id="earlier">Show earlier (' + more + ')</button></p>' : '') + (now.length ? C.flow(d, now, { edit: true, fn, heads: !t }) : '<p class="empty">Nothing here' + (show === 'all' ? ' yet.' : ' with this filter.') + '</p>'); if (q) $('flow').querySelectorAll('.txt').forEach((x) => { x.innerHTML = lit(x.textContent); });
  const v = ver && find(ver); $('verbar').hidden = !v; if (v) { const b = document.querySelector('[data-ver="' + ref(v.t, v.m) + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); else $('verbar').hidden = true; }
}
const say = (s, undo) => { const x = $('toast'); x.firstChild.textContent = s; $('undo').hidden = !undo; x.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { x.hidden = true; }, undo ? 7000 : 3500); };
const change = (label, f) => { past = C.sortOf(d); f(); draw(true); say(label, true); };
$('undo').onclick = () => { C.arrange(d, past); if (!isView(fn) && !d.functions.some((f) => f.id === fn)) fn = '*'; ver = null; $('toast').hidden = true; draw(true); };

/* sorting threads */
const put = (ids, to) => { const inRoom = ids.includes(open); change((ids.length > 1 ? ids.length + ' threads' : 'Moved') + ' to ' + nameOf(to), () => { d.threads.forEach((t) => { if (ids.includes(t.id)) { t.fn = to; t.auto = false; } }); sel.clear(); picking = false; }); if (inRoom && !open) view('list'); };
$('pick').onclick = () => { picking = !picking; sel.clear(); draw(true); };
$('moveall').onclick = () => choose('Move to', null, 'Other', '', (to) => put([...sel], to));
$('move').onclick = () => choose('Move to', d.threads.find((t) => t.id === open).fn, 'Other', '', (to) => put([open], to)); $('away').onclick = () => $('place').close();
const climb = (e) => { const b = e.target.closest('[data-crumb]'); if (b) { fn = b.dataset.crumb; all(); if (!wide()) document.scrollingElement.scrollTo(0, document.body.dataset.view === 'room' ? 1e6 : 0); } }; $('up').onclick = $('trail').onclick = climb;
$('talks').onclick = (e) => { const r = e.target.closest('[data-hit]'); if (r) { jump(found(scope)[+r.dataset.hit]); return; } const b = e.target.closest('[data-talk]'); if (!b) return; const id = b.dataset.talk; if (!picking && (e.ctrlKey || e.metaKey)) { picking = true; if (open) sel.add(open); } if (picking) { sel.has(id) ? sel.delete(id) : sel.add(id); draw(true); } else { open = id; ver = null; draw(); view('room'); } };
const all = () => { much = 40; open = null; ver = null; draw(); }; $('chat').onclick = () => { all(); view('room'); };

const jump = (h) => { if (!h) return; hit = h; if (d !== h.f) use(h.f); fn = h.t.fn; open = h.t.id; ver = null; picking = false; draw(); view('room'); const el = h.m.kind === 'version' ? document.getElementById('ver-' + h.ref) : h.old ? document.getElementById('first-' + h.ref) : [...$('flow').querySelectorAll('[data-row="' + h.ref + '"]')].pop(); if (el) flash(el); };
const use = (f) => { d = f; $('file').value = f.key; fn = '*'; much = 40; open = ver = past = null; sel.clear(); $('toast').hidden = true; };
$('file').onchange = (e) => { use(FILES.find((f) => f.key === e.target.value)); hit = null; $('find').value = ''; draw(); view('tree'); };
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
function add(parent) { const f = { id: newId(), name: 'New function', parent }; d.functions.push(f); fn = f.id; rename(); }
function rename() { editing = fn; open = null; draw(); const i = $('name'); i.focus(); i.select(); let over = false; const end = (keep) => { if (over) return; over = true; const f = d.functions.find((x) => x.id === editing); if (keep && i.value.trim()) f.name = i.value.trim(); editing = null; draw(); }; i.onblur = () => end(true); i.onkeydown = (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }; }
const nest = (id, to) => change(to ? 'Now inside ' + C.leaf(d, to) : 'Now at the top level', () => { d.functions.find((f) => f.id === id).parent = to; });
const DO = { sub: () => add(fn), ren: () => rename(), into: () => choose('Put ' + C.leaf(d, fn) + ' inside', d.functions.find((f) => f.id === fn).parent, 'Top level', fn, (to) => nest(fn, to)),
  del: () => change('Removed. Its threads moved one level up.', () => { const f = d.functions.find((x) => x.id === fn); d.threads.forEach((t) => { if (t.fn === fn) { t.fn = f.parent; t.auto = false; } }); d.functions.forEach((x) => { if (x.parent === fn) x.parent = f.parent; }); d.functions.splice(d.functions.indexOf(f), 1); fn = f.parent || '*'; }) };
$('menu').onclick = (e) => { const b = e.target.closest('[data-do]'); if (b) { $('menu').hidePopover(); DO[b.dataset.do](); } };
const menu = (b) => { fn = b.dataset.more; open = null; ver = null; draw(); const m = $('menu'), at = document.querySelector('[data-more="' + fn + '"]').getBoundingClientRect(); m.firstChild.textContent = C.leaf(d, fn); m.showPopover(); m.style.left = Math.max(10, Math.min(at.left, innerWidth - m.offsetWidth - 10)) + 'px'; m.style.top = Math.max(10, Math.min(at.bottom + 4, innerHeight - m.offsetHeight - 10)) + 'px'; };
$('tree').onclick = (e) => { if (e.target.closest('#new')) { add(''); return; } const m = e.target.closest('[data-more]'); if (m) { menu(m); return; } const b = e.target.closest('[data-fn]'); if (!b) return; fn = b.dataset.fn; $('find').value = ''; if (e.detail === 2 && !isView(fn) && wide()) rename(); else { open = null; ver = null; draw(); view('list'); } };
$('find').oninput = () => { hit = null; draw(true); view('list'); }; $('find').onkeydown = (e) => { if (e.key === 'Enter') jump(found(scope)[0]); }; $('toTree').onclick = () => view('tree'); $('toList').onclick = () => view('list');

/* versions: rename, remove, drag above another message */
const ref = C.ref, find = (v) => { const t = d.threads.find((x) => x.items.includes(v)); return t && { t, m: v }; };
const byRef = (r) => { const [id, i] = r.split(':'), t = d.threads.find((x) => x.id === id); return { t, m: t.items.find((m) => m.id === i) }; };
/* a version keeps the moment of the message it stands beside */
const beside = (v, m, first) => { v.at = first ? m.at : m.edited || m.at; v.utc = first ? m.utc : m.editedUtc || m.utc; };
const last = (t) => t.items.reduce((a, b) => (a.edited || a.at) > (b.edited || b.at) ? a : b);
const place = (m, row) => { const from = find(m), to = byRef(row.dataset.row); if (from) from.t.items.splice(from.t.items.indexOf(m), 1); beside(m, to.m, row.classList.contains('old')); to.t.items.splice(to.t.items.indexOf(to.m), 0, m); };
const toEnd = (m, t) => { const from = find(m); from.t.items.splice(from.t.items.indexOf(m), 1); beside(m, last(t)); t.items.push(m); };
const edit = (m, fresh) => { ver = m; draw(true); $('vname').value = m.name; if (fresh) { $('vname').focus(); $('vname').select(); } };
const save = () => { if (!ver) return; const x = $('vname').value.trim(); if (x) ver.name = x; ver = null; draw(true); };
/* arrow keys do the same as dragging, for people without a mouse */
const step = (b, dir) => { const rows = [...$('flow').querySelectorAll('[data-row]')], up = rows.filter((r) => b.compareDocumentPosition(r) & 2), down = rows.filter((r) => b.compareDocumentPosition(r) & 4), m = byRef(b.dataset.ver).m;
  const go = dir < 0 ? up.length && (() => place(m, up[up.length - 1])) : down.length && (() => down[1] ? place(m, down[1]) : toEnd(m, byRef(down[0].dataset.row).t)); if (!go) return;
  change('Moved ' + m.name.split(' ')[0], go); const n = seek(m); if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'center' }); } };
const seek = (m) => { const f = find(m); return f && document.querySelector('[data-ver="' + ref(f.t, f.m) + '"]'); };
$('flow').onkeydown = (e) => { const b = e.target.closest('.ver'), dir = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (b && dir) { e.preventDefault(); step(b, dir); } };
$('verbar').onsubmit = (e) => { e.preventDefault(); save(); };
$('gone').onclick = () => { const m = ver; ver = null; change('Removed ' + m.name.split(' ')[0], () => { const x = find(m); x.t.items.splice(x.t.items.indexOf(m), 1); }); };
const flash = (el, how) => { el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); };
$('room').onclick = (e) => { if (!$('dim').hidden) return; if (e.target.id === 'earlier') { const low = roll().scrollHeight - roll().scrollTop; much += 100; draw(true); roll().scrollTop = roll().scrollHeight - low; return; } const c = e.target.closest('[data-cast]'); if (c) { poll(c.closest('[data-row]').dataset.row, c.dataset.cast); return; } const b = e.target.closest('a.go,a[href^="#"],[data-ver],[data-add],[data-open]'); if (!b) return;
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
  x.innerHTML = '<p>' + (mine ? 'Press again to undo' : 'What do you think?') + '</p>' + C.VOTES.map(([key, sign, name]) => '<button data-key="' + key + '" aria-pressed="' + (key === mine) + '">' + sign + ' ' + name + '</button>').join('');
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
$('vote').onclick = (e) => { const b = e.target.closest('[data-key]'); if (!b || !on) return; const r = on.dataset.row, keys = e.detail === 0; poll(r, b.dataset.key); const row = keys && document.querySelector('[data-vote][data-row="' + r + '"]'); if (row) row.focus({ preventScroll: true }); };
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
document.addEventListener('dragstart', (e) => { const b = e.target.closest && e.target.closest('[data-talk],[data-fn]'); drag = !b ? null : b.dataset.talk ? { talks: sel.has(b.dataset.talk) ? [...sel] : [b.dataset.talk] } : { fn: b.dataset.fn }; if (drag) e.dataTransfer.setData('text/plain', 'x'); });
const clear = () => { document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop')); document.querySelectorAll('.slot').forEach((x) => x.remove()); };
const target = (e) => { if (!drag) return null; const f = e.target.closest('[data-fn]');
  if (!f || f.dataset.fn === '*' || f.dataset.fn === '!') return null; const to = f.dataset.fn; if (drag.talks) return { el: f, cls: 'drop', go: () => put(drag.talks, to) };
  return drag.fn && !C.within(d, drag.fn).includes(to) ? { el: f, cls: 'drop', go: () => nest(drag.fn, to) } : null; };
document.addEventListener('dragover', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.el.classList.add(x.cls); } });
document.addEventListener('drop', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.go(); } });
document.addEventListener('dragend', () => { clear(); drag = null; });

$('share').onclick = () => { const t = d.threads.find((x) => x.id === open); $('s1').textContent = t ? 'This thread: ' + t.frame : 'One thread (open it first)'; $('s2').textContent = isView(fn) && fn ? 'One function (choose it first)' : fn === '' ? 'Everything in Other' : 'This function: ' + nameOf(fn); const r = document.querySelectorAll('[name=what]'); r[0].disabled = !t; r[1].disabled = isView(fn) && fn !== ''; (t ? r[0] : r[1].disabled ? r[2] : r[1]).checked = true; holds(); $('dlg').showModal(); };
/** What will leave this computer, before it does. */
const chosen = () => { const w = document.querySelector('[name=what]:checked').value; return w === 'thread' ? { thread: open } : w === 'fn' ? { fn } : 'all'; };
const holds = () => { const l = C.pick(d, chosen()), m = l.flatMap(C.says), p = new Set(m.map((x) => x.who)).size; $('holds').textContent = 'It will hold ' + m.length + (m.length === 1 ? ' comment' : ' comments') + ' from ' + p + (p === 1 ? ' person' : ' people') + ', with earlier texts and versions.'; };
$('dlg').onchange = holds;
const makePage = () => C.sharePage($('hide').checked ? C.hideNames(d) : d, chosen(), { css: DT.css, icon: DT.icon, now: C.local(Date.now()) });
const shareLink = () => { const w = chosen(); return '/share?file=' + d.key + (w.thread ? '&thread=' + w.thread : w === 'all' ? '' : '&fn=' + w.fn) + ($('hide').checked ? '&names=0' : ''); };
$('look').onclick = () => { if (DEMO) { const u = URL.createObjectURL(new Blob([makePage()], { type: 'text/html' })); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); return; } store(); queue.then(() => fetchFile(shareLink() + '&look=1', true)); };
$('no').onclick = () => $('dlg').close();
/** Lets the browser save a page the engine makes. The Mac app hands it to the normal browser. */
const fetchFile = (p, look) => { const a = document.createElement('a'); a.href = p + '&k=' + DT.key; a.rel = 'noopener'; if (DT.native || look) a.target = '_blank'; else a.download = ''; document.body.append(a); a.click(); a.remove(); };
$('make').onclick = () => { const pick = document.querySelector('[name=what]:checked').value; $('dlg').close();
  if (!DEMO) { store(); queue.then(() => fetchFile(shareLink())); say('Saved. Look in your Downloads folder.'); return; }
  const html = makePage(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = (pick === 'all' ? d.file : pick === 'fn' ? C.path(d, fn) : C.path(d, d.threads.find((t) => t.id === open).fn)).replace(/[^\p{L}\p{N}]+/gu, '-') + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Saved ' + a.download + ' (' + Math.ceil(html.length / 1024) + ' KB)'); };

/* ---------- only in the app: loading, saving, set-up and settings ---------- */
let S = null, queue = Promise.resolve(), busy = 0, lost = false;
const call = async (p, body) => {
  const res = await fetch(p + (p.includes('?') ? '&' : '?') + 'k=' + DT.key, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), x = await res.json();
  if (x.error) throw new Error(x.error);
  return x;
};
/** Sends what is different since the last time, one after the other. If it cannot be saved, the screen goes back to what is saved. */
function store() {
  if (DEMO || !d.key) return;
  const f = d, is = C.sortOf(f), patch = C.changes(f.base, is);
  if (!Object.keys(patch).length) return;
  f.base = is; busy++;
  queue = queue.then(() => call('/api/edit', { file: f.key, patch })).then((x) => { if (x.was === f.rev) f.rev = x.rev; }, (e) => { f.rev = ''; say(e instanceof TypeError ? 'Not saved: DesignTrace is not running. Open it again.' : e.message); }).then(() => { busy--; });
}
/** Nothing is redrawn while the person is in the middle of something. */
const calm = () => !busy && !editing && !lift && !drag && !press && $('dim').hidden && $('vote').hidden && !$('menu').matches(':popover-open') && !$('dlg').open && !$('place').open && !$('ideas').open;
const says = (f) => f.threads.reduce((n, t) => n + C.says(t).length, 0);
let line = Promise.resolve();
const pull = (first) => (line = line.then(() => load(first)));
async function load(first) {
  let fresh;
  try { fresh = await call('/api/state'); } catch (e) { lost = true; live(); return; }
  lost = false; S = fresh;
  if (!S.files.length) { setup(); if ($('settings').open) settings(); return; }
  $('setup').hidden = true; $('app').hidden = false;
  let news = 0, redraw = first;
  for (const f of S.files) {
    const i = FILES.findIndex((x) => x.key === f.key), had = FILES[i];
    if ((had && had.rev === f.rev) || !f.rev || !calm()) continue;
    let got; try { got = await call('/api/data?file=' + f.key); } catch (e) { continue; }
    if (!calm()) continue;
    got.base = C.sortOf(got); got.file = f.name;
    if (had) { news += Math.max(0, says(got) - says(had)); FILES[i] = got; } else FILES.push(got);
    if (had === d || !d.key) { d = got; ver = ver && d.threads.flatMap((t) => t.items).find((m) => m.id === ver.id) || null; }
    redraw = true;
  }
  const order = S.files.map((f) => f.key), gone = FILES.filter((f) => !order.includes(f.key));
  if (gone.length) { FILES = FILES.filter((f) => !gone.includes(f)); redraw = true; if (gone.includes(d)) use(FILES[0] || { key: '', file: '', me: '', functions: [], threads: [] }); }
  FILES.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const names = FILES.map((f) => '<option value="' + f.key + '">' + esc(f.file) + '</option>').join('');
  if ($('file').dataset.names !== names) { $('file').innerHTML = $('file').dataset.names = names; $('file').value = d.key; }
  if (redraw && calm()) draw(!first);
  if (news) say(news === 1 ? 'One new comment from Figma' : news + ' new comments from Figma');
  live();
}
const when = (utc) => { const x = C.local(utc), t = C.local(Date.now()); return x.slice(0, 10) === t.slice(0, 10) ? C.clock(x) : C.day(x) + ' ' + C.clock(x); };
/** The line under the file name: is it on, and is it well? */
function live() {
  const f = S && S.files.find((x) => x.key === d.key), b = $('live'); let text = '', bad = false;
  if (lost) { text = 'DesignTrace is not running. Open it again.'; bad = true; }
  else if (S.trouble || (f && f.problem)) { text = S.trouble || f.problem; bad = true; }
  else if (!S.figma) { text = 'Figma is not connected. See Settings.'; bad = true; }
  else if (S.paused) text = 'Off. Nothing is recorded.';
  else if (f && !f.recording) text = 'Not recorded on this computer';
  else if (f && f.at) text = 'On, checked ' + when(f.at);
  else text = 'Checking Figma…';
  b.textContent = text; b.title = text; b.classList.toggle('bad', bad);
  if ($('settings').open) settings();
}

/* set-up: two steps, once */
function setup() {
  $('app').hidden = true; $('setup').hidden = false;
  $('step1').hidden = S.figma; $('done1').hidden = !S.figma; $('step2').hidden = !S.figma;
}
/** Runs one request for a button, and says beside it what went wrong. */
const submit = async (b, msg, p, body, after) => {
  const m = $(msg), old = b.textContent; m.textContent = ''; m.className = 'msg'; b.disabled = true; if (b.dataset.busy) b.textContent = b.dataset.busy;
  try { const x = await call(p, body); await pull(); if (after) after(x); } catch (e) { m.textContent = e instanceof TypeError ? 'DesignTrace is not running. Open it again.' : e.message; m.className = 'msg bad'; }
  b.disabled = false; b.textContent = old;
};
const goTo = (k) => { const f = FILES.find((x) => x.key === k); if (f) { use(f); draw(); view('tree'); } };
document.querySelectorAll('[data-token]').forEach((form) => { form.onsubmit = (e) => { e.preventDefault(); const i = form.querySelector('input'), m = form.dataset.token; submit(form.querySelector('button'), m, '/api/token', { token: i.value }, () => { i.value = ''; $(m).textContent = 'Saved on this computer.'; $(m).className = 'msg ok'; if (!$('setup').hidden) $('link1').focus(); }); }; });
document.querySelectorAll('[data-link]').forEach((form) => { form.onsubmit = (e) => { e.preventDefault(); const i = form.querySelector('input'), m = form.dataset.link; submit(form.querySelector('button'), m, '/api/add', { link: i.value }, (x) => { i.value = ''; goTo(x.key); if ($('settings').open) { $(m).textContent = x.had ? 'This file is already recorded.' : 'Added.'; $(m).className = 'msg ok'; } }); }; });

/* settings */
const fill = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
function settings() {
  $('power').checked = !S.paused; $('powerText').textContent = S.paused ? 'Recording is off' : 'Recording is on'; $('syncNow').hidden = S.paused;
  $('files').innerHTML = S.files.map((f) => '<div class="row"><span class="grow"><span class="name">' + esc(f.name) + '</span><small' + (f.problem ? ' class="bad"' : '') + '>' + esc(f.problem || f.threads + (f.threads === 1 ? ' thread, ' : ' threads, ') + f.open + ' open' + (f.at ? '. Checked ' + when(f.at) + (f.summary ? ': ' + f.summary : '') : '')) + '</small></span>' + (f.recording ? '<button data-stop="' + f.key + '">Stop recording</button>' : '<span class="pill">From the shared folder</span>') + '</div>').join('');
  const names = [...new Set(FILES.flatMap((f) => f.threads.flatMap((t) => C.says(t).map((m) => m.who))).concat(S.me || []))].sort(), html = '<option value="">Choose your name</option>' + names.map((n) => '<option>' + esc(n) + '</option>').join('');
  if ($('me').dataset.names !== html) $('me').innerHTML = $('me').dataset.names = html; fill('me', S.me);
  $('voting').checked = S.voting; fill('every', String(S.interval)); $('path').textContent = S.record; $('pickDir').hidden = !S.canPick; $('ownDir').hidden = !S.ownFolder;
  $('loginRow').hidden = S.startAtLogin == null; $('login').checked = !!S.startAtLogin; $('forget').hidden = !S.figma; $('ver').textContent = 'DesignTrace ' + S.version;
}
const set = async (body, id) => { try { await call('/api/settings', body); } catch (e) { say(e.message); } await pull(); };
if (!DEMO) {
  $('live').onclick = $('gear').onclick = $('gear1').onclick = () => { if (!S) return; settings(); $('settings').showModal(); };
  $('closeSettings').onclick = () => $('settings').close();
  $('power').onchange = (e) => set({ paused: !e.target.checked }); $('me').onchange = (e) => set({ me: e.target.value }); $('voting').onchange = (e) => set({ voting: e.target.checked });
  $('every').onchange = (e) => set({ interval: +e.target.value }); $('login').onchange = (e) => set({ startAtLogin: e.target.checked });
  $('syncNow').onclick = (e) => submit(e.target, 'mSync', '/api/sync', {});
  $('files').onclick = (e) => { const b = e.target.closest('[data-stop]'); if (b) submit(b, 'mSync', '/api/remove', { key: b.dataset.stop }); };
  $('pickDir').onclick = (e) => submit(e.target, 'mDir', '/api/pick-folder', {}, (x) => { if (x.chosen) moved(); }); $('ownDir').onclick = (e) => submit(e.target, 'mDir', '/api/folder', { path: '' }, moved);
  $('dirForm').onsubmit = (e) => { e.preventDefault(); submit($('dirForm').querySelector('button'), 'mDir', '/api/folder', { path: $('dir').value }, () => { $('dir').value = ''; moved(); }); };
  $('forget').onclick = (e) => submit(e.target, 'mTok', '/api/disconnect', {}, () => { $('mTok').textContent = 'Removed. Also delete it in Figma, under Settings > Security.'; $('mTok').className = 'msg ok'; });
  $('plan2').onclick = () => { $('settings').close(); sortWithAi(); };
  $('export').onclick = () => fetchFile('/export?file=' + d.key);
  $('quit').onclick = async () => { try { await call('/api/quit', {}); } catch (e) { /* already gone */ } document.body.innerHTML = '<p class="bye">DesignTrace has stopped. Nothing is recorded until you open it again. You can close this window.</p>'; clearInterval(beat); };
  $('votesOn').onclick = async () => { $('ask').close(); await set({ voting: true }); if (asked) cast(asked[0], asked[1]); }; $('votesOff').onclick = () => $('ask').close();
}
const moved = () => { $('mDir').textContent = 'Now saved here. The old folder was left as it was.'; $('mDir').className = 'msg ok'; };
/** A vote goes to Figma, under the person's own name. Off until they say yes. */
let asked = null;
async function cast(m, key) {
  if (!S.voting) { asked = [m, key]; $('ask').showModal(); return; }
  if (!S.me) { say('Choose your name in Settings first.'); return; }
  const f = d, had = C.votes(m).find((v) => v.who.includes(S.me)), next = had && had.key === key ? '' : key, v = C.VOTES.find((x) => x[0] === key);
  C.cast(m, S.me, key); draw(true); busy++;
  try { await call('/api/vote', { file: f.key, comment: m.id, vote: next }); say(next ? 'You voted ' + v[1] + ' ' + v[2] + ' in Figma' : 'Vote taken back in Figma'); } catch (e) { say(e instanceof TypeError ? 'DesignTrace is not running. Open it again.' : e.message); }
  busy--; f.rev = ''; pull();
}
const beat = DEMO ? 0 : setInterval(() => { if (!document.hidden) pull(); }, 4000);
if (DEMO) draw(); else { document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); }); pull(true); }
}
