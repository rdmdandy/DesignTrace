/**
 * Writes design/chat-prototype.html: a clickable prototype of the chat and the
 * function tree, with made-up comments. It uses the real bubbles (cli/chat.js,
 * cli/theme.js), and its Share button makes the real one-file page.
 * Also writes design/shared-example.html, one such file. Run by build.js.
 */
const fs = require('fs');
const path = require('path');
const t = require('../cli/theme.js');
const C = require('../cli/chat.js');

const say = (who, at, text, more) => ({ kind: 'say', who, at: '2026-03-' + at, text, ...more });
const note = (who, at, text) => ({ kind: 'note', who, at: '2026-03-' + at, text });
const version = (v, at, text) => ({ kind: 'version', v, who: 'Dee', at: '2026-03-' + at, text });
const DATA = {
  file: 'Checkout redesign', me: 'Dee',
  functions: [{ id: '1', name: 'Checkout', parent: '' }, { id: '2', name: 'Card form', parent: '1' }, { id: '3', name: 'Promo code', parent: '1' }, { id: '4', name: 'Onboarding', parent: '' }, { id: '5', name: 'Welcome screen', parent: '4' }],
  threads: [
    { id: 'a', fn: '2', frame: 'Card form', resolved: '2026-03-04 16:35', items: [version('v1', '04 14:00', 'First design'), say('Amy', '04 14:32', 'I cannot find the CVV field. It is so far below the rest.'), say('Ben', '04 14:36', 'Same here, I scrolled past it.'), say('Dee', '04 16:20', 'Moved it beside the expiry date.'), say('Amy', '04 16:30', 'Agreed, much clearer!', { likes: ['Ben', 'Chloe'] }), note('Dee', '04 16:34', 'CVV sits beside the expiry date, because two of three reviewers missed it at the bottom.'), version('v2', '04 16:35', 'CVV beside expiry')] },
    { id: 'b', fn: '2', frame: 'Card form, mobile', items: [say('Ben', '04 16:45', 'On my phone this row is too narrow now. v1 was better there.', { likes: ['Chloe'] }), say('Dee', '05 08:40', 'Good point. What if we stack the fields on mobile only?'), say('Ben', '05 08:52', 'Yes please.'), version('v3', '05 10:00', 'v1 layout on mobile, v2 on desktop')] },
    { id: 'c', fn: '3', frame: 'Order summary', resolved: '2026-03-05 11:15', items: [say('Dan', '04 14:40', 'Do we still need promo codes at launch?'), say('Dee', '04 15:05', 'Only 2 % of people use one. I would drop it.'), say('Dan', '05 11:10', 'Fine with me. Legal agrees too.', { was: 'Fine with me, but let me ask legal.' }), note('Dee', '05 11:14', 'No promo codes at launch. We look at it again after three months.')] },
    { id: 'd', fn: '5', frame: 'Welcome', items: [say('Chloe', '05 09:10', 'Can the first screen say what the app does? I had to guess.'), say('Chloe', '05 09:11', 'One sentence is enough.'), say('Dee', '05 09:40', 'Working on it.')] },
    { id: 'e', fn: '', frame: 'Card form', items: [say('Amy', '05 13:02', 'Can we show the card logos, so I know which cards work?')] },
    { id: 'f', fn: '', frame: 'Order summary', items: [say('Chloe', '05 13:20', 'Can we show the total here too?', { likes: ['Amy'] }), say('Dan', '05 13:31', 'Yes, with tax included.')] },
    { id: 'g', fn: '', frame: 'Sign up', items: [say('Dan', '05 14:05', 'Is the phone number really needed?', { gone: true })] }
  ]
};

const css = `${t.css}${t.chatCss}
  html, body { height: 100%; } .app { height: 100vh; display: grid; grid-template-rows: auto 1fr; }
  .bar { display: flex; align-items: center; gap: 14px; padding: 12px 20px; } .bar b { font: 800 19px/1.2 var(--display); } .bar small { color: var(--soft); display: block; font: 400 13px/1.3 ${t.FONT}; } .bar input { margin: 0 0 0 auto; width: 260px; border-radius: 99px; padding: 8px 16px; }
  .panes { display: grid; grid-template-columns: 250px 320px minmax(0, 1fr); min-height: 0; } .panes > * { min-height: 0; overflow: auto; }
  .tree { padding: 8px 12px 20px; } .tree ul { list-style: none; margin: 0; padding: 0; } .tree ul ul { margin-left: 15px; padding-left: 7px; border-left: 1px solid var(--faint); }
  .fn { display: flex; width: 100%; align-items: center; gap: 8px; text-align: left; background: none; border-radius: 8px; padding: 8px 10px; font-weight: 500; } .fn span { flex: 1; overflow: hidden; text-overflow: ellipsis; } .fn small { color: var(--soft); } .fn[aria-current] { background: var(--raised); font-weight: 700; } .fn[aria-current]::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--pink); }
  .drop { outline: 2px dashed var(--yellow) !important; outline-offset: -2px; background: #3a3410 !important; } .tools { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 4px; } .tools button { padding: 6px 13px; font-size: 13px; } .tree .hint { padding: 0 6px; } .tree input { width: 100%; }
  .talks { background: var(--card); border-radius: 16px 0 0 0; padding: 14px 10px; } .talks h2 { font-size: 19px; margin: 4px 10px 10px; } .talk { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 11px; width: 100%; text-align: left; background: none; border-radius: 12px; padding: 11px 10px; white-space: normal; cursor: grab; } .talk[aria-current] { background: var(--raised); } .talk .av { width: 38px; height: 38px; } .talk p { margin: 0; font-weight: 400; color: var(--soft); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } .talk strong { display: flex; justify-content: space-between; gap: 8px; } .talk strong small { font-weight: 400; color: var(--soft); }
  .room { background: var(--base); display: grid; grid-template-rows: auto 1fr auto; overflow: hidden !important; } .top { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; padding: 14px 24px; border-bottom: 1px solid var(--faint); } .top h1 { font-size: 21px; letter-spacing: -.01em; margin: 0; } .top .grow small { color: var(--soft); } .flow { overflow: auto; padding: 18px 24px 24px; } .flow > .chat { max-width: 780px; margin: 0 auto; }
  .write { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 24px 16px; border-top: 1px solid var(--faint); align-items: center; } .write input { flex: 1 1 220px; border-radius: 99px; padding: 9px 16px; margin: 0; } .write select { min-width: 140px; } .write .hint { flex-basis: 100%; margin: 0; }
  dialog { background: var(--card); color: var(--text); border: 1px solid #444; border-radius: 18px; padding: 24px 28px; width: min(480px, 92vw); } dialog::backdrop { background: #000a; } dialog h2 { margin: 0 0 12px; } dialog label { display: flex; gap: 10px; padding: 7px 0; cursor: pointer; } dialog input { accent-color: var(--pink); width: 17px; height: 17px; } dialog .row { margin-top: 16px; }
  #toast { position: fixed; left: 50%; top: 14px; z-index: 5; transform: translateX(-50%); background: var(--text); color: var(--ink); border-radius: 99px; padding: 10px 20px; font-weight: 600; max-width: 90vw; } .empty { color: var(--soft); padding: 40px 10px; text-align: center; }
  @media (max-width: 900px) { .app { height: auto; } .panes { grid-template-columns: minmax(0, 1fr); } .panes > * { overflow: visible; } .bar { flex-wrap: wrap; } .bar input { order: 9; width: 100%; margin: 0; } .room { min-height: 80vh; } .talks { border-radius: 16px 16px 0 0; } }`;

const script = `{
const C = DTChat, d = DATA, $ = (id) => document.getElementById(id), esc = C.esc;
let fn = '2', open = 'a', what = '', editing = null, drag = null, seq = 100;
const inFn = () => { const q = $('find').value.trim().toLowerCase(); const ids = fn === '' ? [''] : C.within(d, fn);
  return d.threads.filter((t) => q ? (C.path(d, t.fn) + ' ' + t.frame + ' ' + t.items.map((m) => m.who + ' ' + m.text).join(' ')).toLowerCase().includes(q) : ids.includes(t.fn)).sort((a, b) => C.start(a) < C.start(b) ? 1 : -1); };
const count = (id) => id === '' ? d.threads.filter((t) => !t.fn).length : d.threads.filter((t) => C.within(d, id).includes(t.fn)).length;
const node = (f) => '<li>' + (editing === f.id ? '<input class="field" id="name" aria-label="Name of the function" value="' + esc(f.name) + '">'
  : '<button class="fn" draggable="true" data-fn="' + f.id + '"' + (fn === f.id ? ' aria-current="true"' : '') + '><span>' + esc(f.name) + '</span><small>' + count(f.id) + '</small></button>') + (C.kids(d, f.id).length ? '<ul>' + C.kids(d, f.id).map(node).join('') + '</ul>' : '') + '</li>';
function draw() {
  const at = document.activeElement, key = at && at.dataset.talk ? '[data-talk="' + at.dataset.talk + '"]' : at && at.dataset.fn != null ? '[data-fn="' + at.dataset.fn + '"]' : ''; paint(); const back = key && document.querySelector(key); if (back) back.focus();
}
function paint() {
  $('tree').innerHTML = '<ul><li><button class="fn" data-fn=""' + (fn === '' ? ' aria-current="true"' : '') + '><span>Unsorted</span><small>' + count('') + '</small></button></li>' + C.kids(d, '').map(node).join('') + '</ul>';
  $('sub').hidden = $('ren').hidden = $('del').hidden = fn === '';
  const list = inFn(); if (!list.some((t) => t.id === open)) open = list.length ? list[0].id : null;
  $('title').textContent = $('find').value.trim() ? 'Found' : fn === '' ? 'Unsorted' : C.path(d, fn);
  $('talks').innerHTML = list.map((t) => { const m = t.items.filter((x) => x.kind === 'say'), last = m[m.length - 1]; return '<button class="talk" draggable="true" data-talk="' + t.id + '"' + (t.id === open ? ' aria-current="true"' : '') + '><span class="av t' + C.tone(m[0].who, C.people(d)) + '">' + esc(C.initials(m[0].who)) + '</span><span><strong>' + esc(t.frame) + '<small>' + (t.resolved ? '✓ Resolved' : 'Open') + '</small></strong><p>' + esc((m.length > 1 ? last.who + ': ' : '') + last.text) + '</p></span></button>'; }).join('') || '<p class="empty">' + ($('find').value.trim() ? 'Nothing found.' : fn === '' ? 'All sorted. New comments from Figma appear here.' : 'No threads here yet. Drag one onto this function.') + '</p>';
  const t = d.threads.find((x) => x.id === open); $('room').hidden = !t; if (!t) return;
  $('frame').textContent = t.frame; $('status').textContent = t.resolved ? 'Resolved' : 'Open'; $('status').className = 'pill ' + (t.resolved ? 'ok' : '');
  $('move').innerHTML = '<option value="">Unsorted</option>' + d.functions.map((f) => [C.path(d, f.id), f.id]).sort().map(([p, id]) => '<option value="' + id + '">' + esc(p) + '</option>').join(''); $('move').value = t.fn;
  $('flow').innerHTML = C.chat(t, d.me, C.people(d));
}
const toast = (s) => { const x = $('toast'); x.textContent = s; x.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { x.hidden = true; }, 3500); };
const now = () => { const n = new Date(), p = (x) => String(x).padStart(2, '0'); return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + ' ' + p(n.getHours()) + ':' + p(n.getMinutes()); };
const put = (id, to) => { const t = d.threads.find((x) => x.id === id); t.fn = to; draw(); toast('Moved to ' + C.path(d, to)); };
function add(parent) { const f = { id: String(++seq), name: 'New function', parent }; d.functions.push(f); fn = f.id; rename(); }
function rename() { editing = fn; draw(); const i = $('name'); i.focus(); i.select(); let over = false; const end = (keep) => { if (over) return; over = true; const f = d.functions.find((x) => x.id === editing); if (keep && i.value.trim()) f.name = i.value.trim(); editing = null; draw(); }; i.onblur = () => end(true); i.onkeydown = (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }; }
$('new').onclick = () => add(''); $('sub').onclick = () => add(fn); $('ren').onclick = rename;
$('del').onclick = () => { const f = d.functions.find((x) => x.id === fn); d.threads.forEach((t) => { if (t.fn === fn) t.fn = f.parent; }); d.functions.forEach((x) => { if (x.parent === fn) x.parent = f.parent; }); d.functions.splice(d.functions.indexOf(f), 1); fn = f.parent; draw(); toast('Removed. Its threads moved one level up.'); };
$('tree').onclick = (e) => { const b = e.target.closest('[data-fn]'); if (!b) return; fn = b.dataset.fn; $('find').value = ''; if (e.detail === 2 && fn) rename(); else draw(); };
$('talks').onclick = (e) => { const b = e.target.closest('[data-talk]'); if (b) { open = b.dataset.talk; draw(); } };
$('find').oninput = draw; $('move').onchange = (e) => put(open, e.target.value);
document.addEventListener('dragstart', (e) => { const b = e.target.closest('[data-talk],[data-fn]'); drag = b ? { talk: b.dataset.talk, fn: b.dataset.fn } : null; if (drag) e.dataTransfer.setData('text/plain', 'x'); });
const clear = () => document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop'));
const ok = (to) => drag && (drag.talk || (drag.fn && !C.within(d, drag.fn).includes(to)));
$('tree').ondragover = (e) => { clear(); const b = e.target.closest('[data-fn]'); if (b && ok(b.dataset.fn)) { e.preventDefault(); b.classList.add('drop'); } };
$('tree').ondrop = (e) => { e.preventDefault(); clear(); const b = e.target.closest('[data-fn]'); if (!b || !ok(b.dataset.fn)) return; const to = b.dataset.fn; if (drag.talk) put(drag.talk, to); else { d.functions.find((f) => f.id === drag.fn).parent = to; draw(); toast(to ? 'Now inside ' + C.path(d, to) : 'Now at the top level'); } };
document.addEventListener('dragend', () => { clear(); drag = null; });
$('write').onsubmit = (e) => { e.preventDefault(); const x = $('text').value.trim(); if (!x) return; const t = d.threads.find((y) => y.id === open), v = $('kind').value === 'version'; const n = Math.max(0, ...d.threads.filter((y) => y.fn === t.fn).flatMap((y) => y.items).filter((m) => m.kind === 'version').map((m) => +m.v.slice(1))) + 1; t.items.push({ kind: v ? 'version' : 'note', v: 'v' + n, who: d.me, at: now(), text: x }); $('text').value = ''; draw(); $('flow').scrollTop = 1e6; };
$('reply').onclick = () => toast('In the real app this opens the comment in Figma.');
$('share').onclick = () => { $('s1').textContent = 'This thread: ' + (d.threads.find((t) => t.id === open) || { frame: 'none' }).frame; $('s2').textContent = fn === '' ? 'Everything in Unsorted' : 'This function: ' + C.path(d, fn); const r = document.querySelectorAll('[name=what]'); r[0].disabled = !open; r[0].checked = !!open; if (!open) r[1].checked = true; $('dlg').showModal(); };
$('no').onclick = () => $('dlg').close();
$('make').onclick = () => { const pick = document.querySelector('[name=what]:checked').value; const w = pick === 'thread' ? { thread: open } : pick === 'fn' ? { fn } : 'all';
  const html = C.sharePage(d, w, { css: CSS, icon: ICON, now: now() }), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = (pick === 'all' ? d.file : pick === 'fn' ? C.path(d, fn) : C.path(d, d.threads.find((t) => t.id === open).fn)).replace(/[^\\p{L}\\p{N}]+/gu, '-') + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('dlg').close(); toast('Saved ' + a.download + ' (' + Math.ceil(html.length / 1024) + ' KB) in your Downloads'); };
draw();
}`;

const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const share = { css: t.css + t.shareCss, icon: t.icon(44) };

module.exports.prototype = () => `<!doctype html>
<!-- Generated by scripts/chat-prototype.js. A prototype with made-up comments: nothing is saved. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DesignTrace chat prototype</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(t.icon(32, { small: true }))}"><style>${css}</style></head><body><div class="app">
<header class="bar">${t.icon(40)}<div><b>${C.esc(DATA.file)}</b><small>Prototype with made-up comments. Nothing is saved.</small></div><input class="field" id="find" type="search" aria-label="Search all threads" placeholder="Search all threads"><button class="main" id="share">Share</button></header>
<div class="panes"><nav class="tree" aria-label="Functions"><div id="tree"></div><div class="tools"><button id="new">+ Function</button><button id="sub">+ Inside this one</button><button id="ren">Rename</button><button id="del">Remove</button></div><p class="hint">Drag a thread onto a function. Drag a function onto another to put it inside. Double-click to rename.</p></nav>
<section class="talks" aria-labelledby="title"><h2 id="title"></h2><div id="talks"></div></section>
<main class="room" id="room"><div class="top"><div class="grow"><h1 id="frame"></h1></div><span id="status"></span><select id="move" aria-label="Function of this thread"></select><button id="reply">Reply in Figma</button></div><div class="flow" id="flow"></div>
<form class="write" id="write"><select id="kind" aria-label="What to add"><option value="note">Decision</option><option value="version">New version</option></select><input class="field" id="text" aria-label="Your note" placeholder="What did you decide, and why?" autocomplete="off"><button>Add</button><p class="hint">Your notes stay in DesignTrace. They are not sent to Figma.</p></form></main></div></div>
<dialog id="dlg" aria-labelledby="dt"><h2 id="dt">Share as one file</h2><label><input type="radio" name="what" value="thread" checked><span id="s1"></span></label><label><input type="radio" name="what" value="fn"><span id="s2"></span></label><label><input type="radio" name="what" value="all">Everything in this Figma file</label><p class="hint">Email it or put it in a shared folder. It opens in any browser. Anyone who has the file can read it, and it does not update.</p><div class="row"><button class="main" id="make">Save the file</button><button id="no">Cancel</button></div></dialog>
<div id="toast" role="status" hidden></div>
<script>${fs.readFileSync(path.join(__dirname, '..', 'cli', 'chat.js'), 'utf8').replace(/\r\n/g, '\n')}</script>
<script>const DATA = ${safe(DATA)}, CSS = ${safe(share.css)}, ICON = ${safe(share.icon)};</script>
<script>${script}</script></body></html>
`;
module.exports.example = () => C.sharePage(DATA, { fn: '1' }, { ...share, now: '2026-03-05 15:00' });
/** One thread that shows every kind of bubble, for the design system page. */
module.exports.thread = () => { const one = { ...DATA.threads[0], items: DATA.threads[0].items.concat(say('Dan', '04 14:20', 'Can the labels sit above the fields?', { gone: true }), say('Ben', '04 14:37', 'Twice.')) }; return C.chat(one, DATA.me, C.people(DATA)); };
