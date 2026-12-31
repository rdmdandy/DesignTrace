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
const version = (name, at) => ({ kind: 'version', name, at: '2026-03-' + at });
const vote = (yes, no, think) => ({ reactions: [[yes, ':white_check_mark:'], [no, ':x:'], [think, ':thinking_face:']].flatMap(([who, emoji]) => (who || []).map((w) => ({ who: w, emoji }))) });
const DATA = {
  file: 'Checkout redesign', me: 'Dee',
  functions: [{ id: '1', name: 'Checkout', parent: '' }, { id: '2', name: 'Card form', parent: '1' }, { id: '3', name: 'Promo code', parent: '1' }, { id: '4', name: 'Onboarding', parent: '' }, { id: '5', name: 'Welcome screen', parent: '4' }],
  threads: [
    { id: 'a', fn: '2', frame: 'Card form', resolved: '2026-03-04 16:35', items: [version('v1 First design', '04 14:00'), say('Amy', '04 14:32', 'I cannot find the CVV field. It is so far below the rest.'), say('Ben', '04 14:36', 'Same here, I scrolled past it.'), say('Dee', '04 16:20', 'I moved it beside the expiry date. OK like this?', vote(['Amy', 'Ben', 'Chloe'])), say('Dee', '04 16:34', 'Decision: CVV sits beside the expiry date, because two of three reviewers missed it at the bottom.')] },
    { id: 'b', fn: '2', frame: 'Card form, mobile', items: [version('v2 CVV beside expiry', '04 16:40'), say('Ben', '04 16:45', 'On my phone this row is too narrow now. v1 was better there.', vote(['Chloe'], ['Dan'])), say('Dee', '05 08:40', 'What if we stack the fields on mobile only?', vote(['Ben', 'Chloe'], [], ['Dan']))] },
    { id: 'h', fn: '2', frame: 'Card form', resolved: '2026-03-05 10:20', items: [version('v3 Stacked on mobile', '05 10:00'), say('Chloe', '05 10:12', 'Please make the error text red.')] },
    { id: 'c', fn: '3', frame: 'Order summary', resolved: '2026-03-05 11:15', items: [say('Dan', '04 14:40', 'Do we still need promo codes at launch?', vote([], ['Amy', 'Chloe'])), say('Dee', '04 15:05', 'Only 2 % of people use one. I would drop it.'), say('Dan', '05 10:50', 'Fine with me. Legal agrees too.', { was: 'Fine with me, but let me ask legal.', edited: '2026-03-05 11:10' }), say('Dee', '05 10:55', 'Please do. I will wait.'), say('Dee', '05 11:14', 'Decision: No promo codes at launch. We look at it again after three months.')] },
    { id: 'd', fn: '5', frame: 'Welcome', items: [say('Chloe', '05 09:10', 'Can the first screen say what the app does? I had to guess.', vote(['Amy', 'Ben'])), say('Dee', '05 09:40', 'AI update: Added one sentence under the title: "Pay your team in two taps."', vote(['Chloe']))] },
    { id: 'e', fn: '', frame: 'Card form', items: [say('Amy', '05 13:02', 'Can we show the card logos, so I know which cards work?', vote(['Ben'], [], ['Dee']))] },
    { id: 'f', fn: '', frame: 'Order summary', items: [say('Chloe', '05 13:20', 'Can we show the total here too?', vote(['Amy'])), say('Dan', '05 13:31', 'Yes, with tax included.')] },
    { id: 'g', fn: '', frame: 'Sign up', items: [say('Dan', '05 14:05', 'Is the phone number really needed?', { gone: true })] },
    { id: 'i', fn: '', frame: 'Welcome', resolved: '2026-03-05 15:10', items: [say('Ben', '05 14:20', 'Typo: "Wellcome".')] },
    { id: 'j', fn: '', frame: 'Card form, mobile', items: [say('Amy', '05 14:32', 'The Pay button hides behind the keyboard.', vote(['Ben', 'Chloe']))] }
  ]
};

/** A second Figma file, so that a search over all files has something to find. */
const OTHER = { file: 'Team settings', me: 'Dee', functions: [{ id: '1', name: 'Members', parent: '' }, { id: '2', name: 'Invite', parent: '1' }],
  threads: [{ id: 'a', fn: '2', frame: 'Invite by email', resolved: '2026-03-02 16:00', items: [version('v1 One address at a time', '01 09:00'), say('Amy', '02 09:30', 'Can I paste ten addresses at once?', vote(['Ben', 'Dan']))] }, { id: 'b', fn: '1', frame: 'Member list', items: [say('Dan', '03 11:00', 'On my phone the menu covers the names.', vote([], [], ['Dee']))] }, { id: 'c', fn: '', frame: 'Member list', items: [say('Chloe', '03 15:45', 'Who may remove a member? Only the owner?')] }] };

// Links look like real ones: file, frame, comment. The file does not exist.
[...DATA.threads, ...OTHER.threads].forEach((x, i) => { x.link = 'https://www.figma.com/design/MadeUpExampleFile/?node-id=1-' + (i + 2) + '#' + (1001 + i); });

const css = `${t.css}${t.chatCss}
  :root { --bar: #262626; } html, body { height: 100%; } .app { height: 100vh; height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .bar { display: flex; align-items: center; gap: 14px; padding: 12px 20px; } .bar b { font: 800 19px/1.2 var(--display); } .bar small { color: var(--soft); display: block; font: 400 13px/1.3 ${t.FONT}; } .seek { order: 1; margin-left: auto; display: flex; gap: 8px; } #share { order: 2; } .seek input { margin: 0; width: 260px; border-radius: 99px; padding: 8px 16px; } .seek select { height: auto; min-width: 118px; border-radius: 99px; padding-left: 16px; } .seek select.set { box-shadow: inset 0 0 0 1.5px var(--pink); }
  .panes { display: grid; grid-template-columns: 250px 320px minmax(0, 1fr); min-height: 0; } .panes > * { min-height: 0; overflow: auto; }
  .tree { padding: 8px 12px 20px; } .tree ul { list-style: none; margin: 0; padding: 0; } .tree ul ul { margin-left: 15px; padding-left: 7px; border-left: 1px solid var(--faint); }
  .line { display: flex; align-items: center; border-radius: 8px; } .line.now { background: var(--raised); } .fn { display: flex; flex: 1; min-width: 0; align-items: center; gap: 8px; text-align: left; background: none; border-radius: 8px; padding: 8px 10px; font-weight: 500; } .fn span { flex: 1; overflow: hidden; text-overflow: ellipsis; } .fn small { color: var(--soft); } .now .fn { font-weight: 700; } .now .fn::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--pink); }
  .more { background: none; color: var(--soft); padding: 6px 9px; border-radius: 8px; letter-spacing: 1px; } .line:not(:has(.more)) { padding-right: 36px; } @media (hover: hover) { .more { opacity: 0; } .line:hover .more, .more:focus-visible, .now .more { opacity: 1; } }
  .heading { display: flex; align-items: center; justify-content: space-between; padding: 0 4px 0 10px; margin: 18px 0 6px; } .heading h2 { font-size: 14px; letter-spacing: 0; margin: 0; color: var(--soft); } .heading button { padding: 4px 12px; font-size: 13px; }
  #menu { inset: auto; margin: 0; width: 210px; background: #2c2c2c; color: var(--text); border: 1px solid #505050; border-radius: 14px; padding: 6px; box-shadow: 0 10px 28px #000a; } #menu p { margin: 4px 10px 6px; font-size: 13px; color: var(--soft); } #menu button { display: block; width: 100%; text-align: left; background: none; border-radius: 8px; padding: 8px 10px; font-weight: 500; } #menu button:hover { background: #3d3d3d; }
  .drop { outline: 2px dashed var(--yellow) !important; outline-offset: -2px; background: #3a3410 !important; } .tree .hint { padding: 0 6px; margin-top: 16px; font-size: 13px; } .tree input { width: 100%; }
  .talks { background: var(--card); border-radius: 16px 0 0 0; padding: 14px 10px; display: flex; flex-direction: column; } #talks { flex: 1; } .talks header { display: flex; align-items: center; gap: 8px; margin: 0 6px 8px 10px; } .talks h2 { font-size: 19px; margin: 0; } .talks header > button { padding: 6px 13px; font-size: 13px; }
  .talk { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 11px; width: 100%; text-align: left; background: none; border-radius: 12px; padding: 11px 10px; white-space: normal; cursor: grab; } .talk[aria-current] { background: var(--raised); } .talk .av { width: 38px; height: 38px; } .talk p { margin: 0; font-weight: 400; color: var(--soft); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } .talk strong { display: flex; justify-content: space-between; gap: 8px; } .talk strong small { font-weight: 500; color: var(--soft); white-space: nowrap; } .talk strong small.ok { color: var(--ok); } .talk strong small.ai { color: var(--text); } .talk .tally { font-size: 12.5px; font-weight: 500; display: flex; gap: 10px; margin-top: 2px; }
  .chips { display: flex; gap: 4px; margin: 0 6px 8px 8px; } .chips button { padding: 5px 12px; font-size: 13px; background: none; color: var(--soft); box-shadow: inset 0 0 0 1px var(--faint); } .chips button[aria-pressed=true] { background: var(--raised); color: var(--text); box-shadow: inset 0 0 0 1.5px var(--pink); } #scopes button { padding: 5px 10px; }
  .talk .full { display: block; font-weight: 400; } .talk .from { display: block; font-weight: 400; font-size: 12.5px; color: var(--soft); margin-top: 2px; } [data-hit] { cursor: pointer !important; } #file { height: 30px; min-width: 230px; max-width: 100%; margin-left: -10px; padding-left: 10px; background-color: transparent; font: 800 18px/1.2 var(--display); }
  .head { flex: 1; min-width: 0; } .crumbs:empty { display: none; } #where { max-height: 60vh; overflow: auto; margin: 0 -8px; } #where ul { list-style: none; margin: 0; padding: 0; } #where ul ul { margin-left: 16px; padding-left: 8px; border-left: 1px solid var(--line); } #where button { display: flex; justify-content: space-between; gap: 10px; width: 100%; text-align: left; background: none; border-radius: 8px; padding: 9px 10px; font-weight: 500; white-space: normal; } #where button:hover:not([disabled]) { background: var(--raised); } #where button[disabled] { cursor: default; } #where button:focus-visible { outline-offset: -2px; } #where small { color: var(--soft); }
  #file { white-space: nowrap; overflow: clip; overflow-clip-margin: content-box; text-overflow: ellipsis; } .bar > div { min-width: 0; }
  /* voting: over the top edge of the bubble; on a phone the rest goes dim */
  #vote { position: fixed; z-index: 8; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; background: #333; border: 1px solid #505050; border-radius: 22px; padding: 5px; box-shadow: 0 8px 28px #000b; max-width: calc(100vw - 20px); } #vote p { margin: 0 4px 0 12px; font-size: 13px; color: var(--soft); } #vote button { padding: 6px 12px; background: none; } #vote button:hover { background: #4a4a4a; } #vote button[aria-pressed=true] { background: var(--base); box-shadow: inset 0 0 0 1.5px var(--pink); }
  #dim { position: fixed; inset: 0; z-index: 7; background: #000a; } .held { position: relative; z-index: 8; } [data-vote]:focus-visible { outline: none; } [data-vote]:focus-visible .bub, .note[data-vote]:focus-visible { outline: 2px solid var(--pink-text); outline-offset: 2px; }
  @media (hover: none) { [data-vote] { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; } }
  .talk .pickme { width: 26px; height: 26px; margin: 6px; border-radius: 50%; border: 2px solid var(--line); display: grid; place-items: center; font: 800 14px/1 var(--display); color: var(--ink); } .talk[aria-pressed=true] .pickme { background: var(--pink); border-color: var(--pink); }
  .movebar { position: sticky; bottom: -14px; background: var(--card); padding: 12px 6px; border-top: 1px solid var(--faint); } .movebar button { width: 100%; }
  .room { background: var(--base); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; overflow: hidden !important; } .top { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 14px 24px; border-bottom: 1px solid var(--faint); min-height: 65px; } .top h1 { font-size: 21px; letter-spacing: -.01em; margin: 0; } .top .head { flex: 1 1 200px; } .flow { overflow: auto; padding: 18px 24px 28px; } .flow > .chat { max-width: 780px; margin: 0 auto; } .pill.ai { color: var(--text); }
  .addver { background: none; box-shadow: inset 0 0 0 1px var(--line); color: var(--text); font-size: 12.5px; line-height: 18px; padding: 3px 12px; }
  button.ver { display: inline-flex; align-items: center; gap: 8px; text-align: left; padding-left: 0; user-select: none; -webkit-user-select: none; } .grab { display: grid; place-items: center; align-self: stretch; padding: 0 2px 0 12px; margin: -5px 0; cursor: grab; touch-action: none; opacity: .8; } .dragging, .dragging * { cursor: grabbing !important; user-select: none; -webkit-user-select: none; }
  .ghost { position: fixed; z-index: 9; pointer-events: none; border-radius: 99px; box-shadow: 0 8px 24px #000a; transform: translate(-16px, -50%); max-width: 80vw; } .lifted { opacity: .35; } .slot { height: 0; border-top: 3px solid var(--yellow); border-radius: 3px; margin: -4px 0; }
  .ver[aria-pressed=true] { box-shadow: inset 0 0 0 3px var(--yellow); }
  .verbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 12px 24px 14px; border-top: 1px solid var(--faint); } .verbar input { flex: 1 1 180px; margin: 0; }
  .back, .touch { display: none; } dialog { background: var(--card); color: var(--text); border: 1px solid #444; border-radius: 18px; padding: 24px 28px; width: min(480px, 92vw); } dialog::backdrop { background: #000a; } dialog h2 { margin: 0 0 12px; } dialog label { display: flex; gap: 10px; padding: 7px 0; cursor: pointer; } dialog input { accent-color: var(--pink); width: 17px; height: 17px; } dialog .row { margin-top: 16px; }
  #toast { position: fixed; left: 50%; top: 12px; z-index: 5; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; background: var(--text); color: var(--ink); border-radius: 99px; padding: 6px 8px 6px 20px; min-height: 40px; font-weight: 600; font-size: 14px; max-width: 94vw; } #toast button { background: var(--ink); color: var(--text); padding: 5px 14px; } #toast span { padding-right: 10px; } .empty { color: var(--soft); padding: 40px 10px; text-align: center; }
  /* Phone: one screen at a time, and the page itself scrolls, so it also works inside mail and file viewers. */
  @media (max-width: 900px) { html, body { height: auto; } .app { display: block; height: auto; } .panes { display: block; } .panes > *, .flow { overflow: visible !important; } .panes > * { display: none; }
    [data-view=tree] .tree { display: block; } [data-view=list] .talks { display: block; min-height: 80vh; } [data-view=room] .room { display: block; min-height: 100vh; } [data-view=room] .bar { display: none; }
    /* from the top down: title, search and filter, then the main area on its own dark panel */
    body { background: var(--bar); } .bar { flex-wrap: wrap; gap: 12px; padding: 12px 16px 14px; } .bar > div:first-of-type { flex: 1; min-width: 0; } .seek { order: 9; width: 100%; margin: 0; } .seek input { flex: 1; width: auto; min-width: 0; } #file { font-size: 16px; min-width: 0; padding-right: 30px; background-position: right 6px center; } .bar small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-view=list] .app { display: flex; flex-direction: column; min-height: 100vh; } [data-view=list] .panes, [data-view=list] .talks { display: contents; } [data-view=list] .talks header { order: 1; margin: 0; padding: 12px 14px 0; } [data-view=list] .bar { order: 2; } [data-view=list] .bar > :not(.seek) { display: none; } #scopes { order: 3; margin: -4px 14px 12px; } #talks { order: 4; } .movebar { order: 5; }
    .tree, #talks { background: var(--base); border-radius: 20px 20px 0 0; } .tree { padding: 12px 12px 40px; min-height: calc(100vh - 130px); } #talks { padding: 8px 8px 40px; } .fn { padding: 13px 10px; font-size: 16px; } .more { padding: 12px 14px; font-size: 18px; opacity: 1; } .line:not(:has(.more)) { padding-right: 48px; } .heading { margin: 22px 0 8px; } .heading h2 { font-size: 15px; } .heading button { padding: 8px 16px; font-size: 14px; } #menu button { padding: 13px 10px; font-size: 16px; } #menu { width: 240px; }
    .chips button, .talks header > button { padding: 9px 15px; font-size: 14px; } #scopes button { padding: 9px 12px; } .chips { flex-wrap: wrap; } input.field, select { font-size: 16px; } .mouse { display: none; } .touch { display: inline !important; } .talk { font-size: 15px; padding: 13px 8px; } .movebar { bottom: 0; padding: 12px 14px 16px; background: var(--bar); }
    #vote { flex-direction: column; align-items: stretch; width: 220px; border-radius: 18px; } #vote p { margin: 6px 12px 2px; font-size: 14px; } #vote button { padding: 11px 12px; font-size: 16px; text-align: left; border-radius: 12px; }
    #toast { top: auto; bottom: 20px; width: max-content; max-width: calc(100vw - 24px); }
    .back { display: inline-block; } .back[aria-label] { font-size: 22px; line-height: 24px; padding: 8px 16px; } .top { position: sticky; top: 0; z-index: 2; background: var(--bar); border: 0; padding: 10px 14px 12px; gap: 8px; } .top h1 { font-size: 18px; line-height: 1.3; } .top .head { flex: 1 1 0; } #status { display: none; } #jumps { order: 9; flex-basis: 100%; } #jumps:empty { display: none; } #move { padding: 7px 16px; } .crumbs button { padding: 4px 6px; font-size: 14px; } #where button { padding: 13px 10px; font-size: 16px; } #reply { display: none; } .bar > svg { width: 32px; height: 32px; }
    .flow { padding: 14px 14px 32px; } .verbar { position: sticky; bottom: 0; z-index: 2; background: var(--bar); padding: 12px 14px 16px; } }`;

const script = `{
let d = FILES[0];
const C = DTChat, $ = (id) => document.getElementById(id), esc = C.esc, wide = () => matchMedia('(min-width: 901px)').matches;
let fn = '2', open = null, editing = null, drag = null, seq = 100, picking = false, sel = new Set(), ver = null, past = null, show = 'all', scope = 'all', hit = null;
const roll = () => wide() ? $('flow') : document.scrollingElement;
const view = (v) => { document.body.dataset.view = v; if (!wide()) document.scrollingElement.scrollTo({ top: v === 'room' ? 1e6 : 0, behavior: 'instant' }); if (v === 'room') setTimeout(tell, 600); };
const fits = (t) => show === 'all' || (show === 'done') === !!t.resolved, query = () => $('find').value.trim();
const shown = () => { const ids = fn === '' ? [''] : C.within(d, fn); return d.threads.filter((t) => ids.includes(t.fn) && fits(t)).sort((a, b) => C.start(a) < C.start(b) ? -1 : 1); };
const count = (id) => { const ids = id === '' ? [''] : C.within(d, id); return d.threads.filter((t) => ids.includes(t.fn) && fits(t)).length; };
/* search: a list of comments, in this thread, this file or all files */
const lit = (s) => { const w = query().split(/\s+/).filter(Boolean).map((x) => x.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&')); return w.length ? s.split(new RegExp('(' + w.join('|') + ')', 'gi')).map((x, i) => i % 2 ? '<mark>' + esc(x) + '</mark>' : esc(x)).join('') : esc(s); };
const found = (where) => (where === 'all' ? FILES : [d]).flatMap((f) => C.search(f.threads.filter((t) => fits(t) && (where !== 'thread' || t.id === open)), query()).map((h) => ({ ...h, f }))).sort((a, b) => a.at < b.at ? 1 : -1);
const result = (h, i) => { const s = C.state(h.t); return '<button class="talk" data-hit="' + i + '"' + (hit && hit.m === h.m && hit.old === h.old ? ' aria-current="true"' : '') + '><span class="av t' + C.tone(h.m.who, C.people(h.f)) + '" aria-hidden="true">' + esc(C.initials(h.m.who)) + '</span><span><strong><span>' + lit(h.m.who) + '</span><small class="' + s.cls + '">' + s.short + '</small></strong><span class="full">' + lit(h.text) + (h.old ? ' <i>(first text)</i>' : '') + '</span><span class="from">' + (C.leaf(h.f, h.t.fn) === h.t.frame ? '' : '<span class="leaf">' + esc(C.leaf(h.f, h.t.fn)) + '</span>') + lit(h.t.frame) + (scope === 'all' && h.f !== d ? '<br>' + esc(h.f.file) : '') + '</span></span></button>'; };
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
  const back = key && document.querySelector(key); if (back) back.focus({ preventScroll: true }); if (wide() || keep) roll().scrollTo({ top: keep ? top : 1e6, behavior: 'instant' });
}
function paint() {
  $('tree').innerHTML = '<div class="line' + (fn === '' ? ' now' : '') + '"><button class="fn" data-fn=""' + (fn === '' ? ' aria-current="true"' : '') + '><span>Unsorted</span><small>' + count('') + '</small></button></div><div class="heading"><h2>Functions</h2><button id="new">+ New</button></div><ul>' + C.kids(d, '').map(node).join('') + '</ul>';
  const list = shown(), q = query(), name = C.leaf(d, fn), up = C.trail(d, fn).slice(0, -1); if (!list.some((t) => t.id === open)) open = null; if (scope === 'thread' && !open) scope = 'file'; sel = new Set([...sel].filter((id) => list.some((t) => t.id === id)));
  $('title').textContent = q ? 'Found' : name; $('up').innerHTML = q ? '' : crumbs(up); $('pick').textContent = picking ? 'Done' : 'Select'; $('pick').hidden = q || !list.length; $('chat').hidden = !!q;
  $('show').classList.toggle('set', show !== 'all'); $('scopes').hidden = !q;
  if (q) document.querySelectorAll('[data-scope]').forEach((b) => { b.hidden = b.dataset.scope === 'thread' && !open; b.setAttribute('aria-pressed', b.dataset.scope === scope); b.lastElementChild.textContent = found(b.dataset.scope).length; });
  $('talks').innerHTML = q ? found(scope).map(result).join('') || '<p class="empty">No comment found' + (show === 'all' ? '.' : ' with this filter.') + '</p>' : list.slice().reverse().map(talk).join('') || '<p class="empty">' + (show !== 'all' ? 'No ' + (show === 'done' ? 'resolved' : 'open') + ' threads here.' : fn === '' ? 'All sorted. New comments from Figma appear here.' : 'No threads here yet. Drag one onto this function.') + '</p>';
  $('movebar').hidden = q || !picking || !sel.size; $('moveall').textContent = 'Move ' + sel.size + (sel.size === 1 ? ' thread' : ' threads');
  const t = d.threads.find((x) => x.id === open), now = t ? [t] : list, s = t && C.state(t);
  $('frame').textContent = t ? t.frame : name; $('status').hidden = $('move').hidden = $('reply').hidden = !t; $('trail').innerHTML = crumbs(!t ? up : t.fn ? C.trail(d, t.fn) : [{ id: '', name: 'Unsorted' }]);
  if (t) { $('status').textContent = s.short; $('status').className = 'pill ' + s.cls; }
  $('jumps').innerHTML = C.jumps(now).replace('<p', '<div').replace('</p>', '</div>'); $('flow').innerHTML = now.length ? C.flow(d, now, { edit: true, fn, heads: !t }) : '<p class="empty">Nothing here' + (show === 'all' ? ' yet.' : ' with this filter.') + '</p>'; if (q) $('flow').querySelectorAll('.txt').forEach((x) => { x.innerHTML = lit(x.textContent); });
  const v = ver && find(ver); $('verbar').hidden = !v; if (v) { const b = document.querySelector('[data-ver="' + ref(v.t, v.m) + '"]'); if (b) b.setAttribute('aria-pressed', 'true'); else $('verbar').hidden = true; }
}
const say = (s, undo) => { const x = $('toast'); x.firstChild.textContent = s; $('undo').hidden = !undo; x.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { x.hidden = true; }, undo ? 7000 : 3500); };
const change = (label, f) => { past = JSON.stringify([d.functions, d.threads]); f(); draw(true); say(label, true); };
$('undo').onclick = () => { [d.functions, d.threads] = JSON.parse(past); if (fn && !d.functions.some((f) => f.id === fn)) fn = ''; ver = null; $('toast').hidden = true; draw(true); };

/* sorting threads */
const put = (ids, to) => { const inRoom = ids.includes(open); change((ids.length > 1 ? ids.length + ' threads' : 'Moved') + ' to ' + C.leaf(d, to), () => { d.threads.forEach((t) => { if (ids.includes(t.id)) t.fn = to; }); sel.clear(); picking = false; }); if (inRoom && !open) view('list'); };
$('pick').onclick = () => { picking = !picking; sel.clear(); draw(true); };
$('moveall').onclick = () => choose('Move to', null, 'Unsorted', '', (to) => put([...sel], to));
$('move').onclick = () => choose('Move to', d.threads.find((t) => t.id === open).fn, 'Unsorted', '', (to) => put([open], to)); $('away').onclick = () => $('place').close();
const climb = (e) => { const b = e.target.closest('[data-crumb]'); if (b) { fn = b.dataset.crumb; all(); if (!wide()) document.scrollingElement.scrollTo(0, document.body.dataset.view === 'room' ? 1e6 : 0); } }; $('up').onclick = $('trail').onclick = climb;
$('talks').onclick = (e) => { const r = e.target.closest('[data-hit]'); if (r) { jump(found(scope)[+r.dataset.hit]); return; } const b = e.target.closest('[data-talk]'); if (!b) return; const id = b.dataset.talk; if (!picking && (e.ctrlKey || e.metaKey)) { picking = true; if (open) sel.add(open); } if (picking) { sel.has(id) ? sel.delete(id) : sel.add(id); draw(true); } else { open = id; ver = null; draw(); view('room'); } };
const all = () => { open = null; ver = null; draw(); }; $('chat').onclick = () => { all(); view('room'); };

const jump = (h) => { if (!h) return; hit = h; if (d !== h.f) use(h.f); fn = h.t.fn; open = h.t.id; ver = null; picking = false; draw(); view('room'); const el = h.old ? document.getElementById('first-' + h.ref) : [...$('flow').querySelectorAll('[data-row="' + h.ref + '"]')].pop(); if (el) flash(el); };
const use = (f) => { d = f; $('file').value = FILES.indexOf(f); fn = ''; open = ver = past = null; sel.clear(); $('toast').hidden = true; };
$('file').onchange = (e) => { use(FILES[+e.target.value]); hit = null; $('find').value = ''; draw(); view('tree'); };
$('show').onchange = (e) => { show = e.target.value; ver = null; draw(); };
$('scopes').onclick = (e) => { const b = e.target.closest('[data-scope]'); if (b) { scope = b.dataset.scope; draw(true); } };

/* the tree */
function add(parent) { const f = { id: String(++seq), name: 'New function', parent }; d.functions.push(f); fn = f.id; rename(); }
function rename() { editing = fn; open = null; draw(); const i = $('name'); i.focus(); i.select(); let over = false; const end = (keep) => { if (over) return; over = true; const f = d.functions.find((x) => x.id === editing); if (keep && i.value.trim()) f.name = i.value.trim(); editing = null; draw(); }; i.onblur = () => end(true); i.onkeydown = (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }; }
const nest = (id, to) => change(to ? 'Now inside ' + C.leaf(d, to) : 'Now at the top level', () => { d.functions.find((f) => f.id === id).parent = to; });
const DO = { sub: () => add(fn), ren: () => rename(), into: () => choose('Put ' + C.leaf(d, fn) + ' inside', d.functions.find((f) => f.id === fn).parent, 'Top level', fn, (to) => nest(fn, to)),
  del: () => change('Removed. Its threads moved one level up.', () => { const f = d.functions.find((x) => x.id === fn); d.threads.forEach((t) => { if (t.fn === fn) t.fn = f.parent; }); d.functions.forEach((x) => { if (x.parent === fn) x.parent = f.parent; }); d.functions.splice(d.functions.indexOf(f), 1); fn = f.parent; }) };
$('menu').onclick = (e) => { const b = e.target.closest('[data-do]'); if (b) { $('menu').hidePopover(); DO[b.dataset.do](); } };
const menu = (b) => { fn = b.dataset.more; open = null; ver = null; draw(); const m = $('menu'), at = document.querySelector('[data-more="' + fn + '"]').getBoundingClientRect(); m.firstChild.textContent = C.leaf(d, fn); m.showPopover(); m.style.left = Math.max(10, Math.min(at.left, innerWidth - m.offsetWidth - 10)) + 'px'; m.style.top = Math.max(10, Math.min(at.bottom + 4, innerHeight - m.offsetHeight - 10)) + 'px'; };
$('tree').onclick = (e) => { if (e.target.closest('#new')) { add(''); return; } const m = e.target.closest('[data-more]'); if (m) { menu(m); return; } const b = e.target.closest('[data-fn]'); if (!b) return; fn = b.dataset.fn; $('find').value = ''; if (e.detail === 2 && fn && wide()) rename(); else { open = null; ver = null; draw(); view('list'); } };
$('find').oninput = () => { hit = null; draw(true); view('list'); }; $('find').onkeydown = (e) => { if (e.key === 'Enter') jump(found(scope)[0]); }; $('toTree').onclick = () => view('tree'); $('toList').onclick = () => view('list');

/* versions: rename, remove, drag above another message */
const ref = (t, m) => t.id + ':' + t.items.indexOf(m), find = (v) => { const t = d.threads.find((x) => x.items.includes(v)); return t && { t, m: v }; };
const byRef = (r) => { const [id, i] = r.split(':'), t = d.threads.find((x) => x.id === id); return { t, m: t.items[+i] }; };
const last = (t) => t.items.map((m) => m.edited || m.at).sort().pop();
const place = (m, row) => { const from = find(m), to = byRef(row.dataset.row); if (from) from.t.items.splice(from.t.items.indexOf(m), 1); m.at = row.dataset.at; to.t.items.splice(to.t.items.indexOf(to.m), 0, m); };
const toEnd = (m, t) => { const from = find(m); from.t.items.splice(from.t.items.indexOf(m), 1); m.at = last(t); t.items.push(m); };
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
$('room').onclick = (e) => { if (!$('dim').hidden) return; const c = e.target.closest('[data-cast]'); if (c) { poll(c.closest('[data-row]').dataset.row, c.dataset.cast); return; } const b = e.target.closest('a.go,a[href^="#"],[data-ver],[data-add],[data-open]'); if (!b) return;
  if (b.className === 'go') { e.preventDefault(); say('In the real app this opens the comment at its place in Figma.'); return; }
  if (b.tagName === 'A') { e.preventDefault(); const to = document.getElementById(b.getAttribute('href').slice(1)); if (to) flash(to); return; }
  if (b.dataset.open) { open = b.dataset.open; ver = null; draw(); return; }
  if (b.dataset.ver) { const m = byRef(b.dataset.ver).m; if (ver === m) save(); else { if (ver) save(); edit(m); } return; }
  const t = d.threads.find((x) => x.id === b.dataset.add), n = Math.max(0, ...d.threads.filter((y) => y.fn === t.fn).flatMap((y) => y.items).filter((m) => m.kind === 'version').map((m) => +(/^v(\\d+)/i.exec(m.name) || [])[1] || 0)) + 1, m = { kind: 'version', name: 'v' + n + ' New version', at: last(t) };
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
const poll = (r, key) => { const m = byRef(r).m, v = C.VOTES.find((x) => x[0] === key); hush(); let kept; change('', () => { kept = C.cast(m, d.me, key); }); say(kept ? 'You voted ' + v[1] + ' ' + v[2] : 'Vote taken back', true); };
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
$('reply').onclick = () => say('In the real app this opens the comment at its place in Figma.');

/* dragging threads and functions onto the tree */
document.addEventListener('dragstart', (e) => { const b = e.target.closest && e.target.closest('[data-talk],[data-fn]'); drag = !b ? null : b.dataset.talk ? { talks: sel.has(b.dataset.talk) ? [...sel] : [b.dataset.talk] } : { fn: b.dataset.fn }; if (drag) e.dataTransfer.setData('text/plain', 'x'); });
const clear = () => { document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop')); document.querySelectorAll('.slot').forEach((x) => x.remove()); };
const target = (e) => { if (!drag) return null; const f = e.target.closest('[data-fn]');
  if (!f) return null; const to = f.dataset.fn; if (drag.talks) return { el: f, cls: 'drop', go: () => put(drag.talks, to) };
  return drag.fn && !C.within(d, drag.fn).includes(to) ? { el: f, cls: 'drop', go: () => nest(drag.fn, to) } : null; };
document.addEventListener('dragover', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.el.classList.add(x.cls); } });
document.addEventListener('drop', (e) => { clear(); const x = target(e); if (x) { e.preventDefault(); x.go(); } });
document.addEventListener('dragend', () => { clear(); drag = null; });

$('share').onclick = () => { const t = d.threads.find((x) => x.id === open); $('s1').textContent = t ? 'This thread: ' + t.frame : 'One thread (open it first)'; $('s2').textContent = fn === '' ? 'Everything in Unsorted' : 'This function: ' + C.leaf(d, fn); const r = document.querySelectorAll('[name=what]'); r[0].disabled = !t; (t ? r[0] : r[1]).checked = true; $('dlg').showModal(); };
$('no').onclick = () => $('dlg').close();
$('make').onclick = () => { const pick = document.querySelector('[name=what]:checked').value, w = pick === 'thread' ? { thread: open } : pick === 'fn' ? { fn } : 'all', n = new Date(), p = (x) => String(x).padStart(2, '0'), now = n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + ' ' + p(n.getHours()) + ':' + p(n.getMinutes());
  const html = C.sharePage(d, w, { css: CSS, icon: ICON, now }), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = (pick === 'all' ? d.file : pick === 'fn' ? C.path(d, fn) : C.path(d, d.threads.find((t) => t.id === open).fn)).replace(/[^\\p{L}\\p{N}]+/gu, '-') + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('dlg').close(); say('Saved ' + a.download + ' (' + Math.ceil(html.length / 1024) + ' KB)'); };
draw();
}`;

const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const share = { css: t.css + t.shareCss, icon: t.icon(44) };

module.exports.prototype = () => `<!doctype html>
<!-- Generated by scripts/chat-prototype.js. A prototype with made-up comments: nothing is saved. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DesignTrace chat prototype</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(t.icon(32, { small: true }))}"><style>${css}</style></head><body data-view="tree"><div class="app">
<header class="bar">${t.icon(40)}<div><select id="file" aria-label="Figma file">${[DATA, OTHER].map((f, i) => `<option value="${i}">${C.esc(f.file)}</option>`).join('')}</select><small>Made-up comments</small></div><button class="main" id="share">Share</button><div class="seek"><input class="field" id="find" type="search" aria-label="Find a comment" placeholder="Find a comment"><select id="show" aria-label="Which threads"><option value="all">All</option><option value="open">Open</option><option value="done">Resolved</option></select></div></header>
<div class="panes"><nav class="tree" aria-label="Functions"><div id="tree"></div><p class="hint"><span class="mouse">Drag threads onto a function, or a function onto another. Double-click to rename.</span><span class="touch">To sort threads, open Unsorted and press Select.</span></p></nav>
<section class="talks" aria-labelledby="title"><header><button class="back" id="toTree" aria-label="Back to functions">‹</button><div class="head"><div class="crumbs" id="up"></div><h2 id="title"></h2></div><button id="chat" class="back">Read all</button><button id="pick">Select</button></header><div class="chips" id="scopes" role="group" aria-label="Where to search"><button data-scope="thread">This thread <span></span></button><button data-scope="file">This file <span></span></button><button data-scope="all">All files <span></span></button></div><div id="talks"></div><div class="movebar" id="movebar"><button class="main" id="moveall"></button></div></section>
<main class="room" id="room"><div class="top"><button class="back" id="toList" aria-label="Back to threads">‹</button><div class="head"><nav class="crumbs" id="trail" aria-label="Functions above"></nav><h1 id="frame"></h1></div><span id="status"></span><div id="jumps"></div><button id="move">Move</button><button id="reply">Reply in Figma ↗</button></div><div class="flow" id="flow" tabindex="0" aria-label="Chat"></div>
<form class="verbar" id="verbar"><input class="field" id="vname" aria-label="Name of this version" autocomplete="off"><button type="button" id="gone">Remove</button><button class="main">Done</button></form></main></div></div>
<dialog id="dlg" aria-labelledby="dt"><h2 id="dt">Share as one file</h2><label><input type="radio" name="what" value="thread"><span id="s1"></span></label><label><input type="radio" name="what" value="fn"><span id="s2"></span></label><label><input type="radio" name="what" value="all">Everything in this Figma file</label><p class="hint">Email it or put it in a shared folder. It opens in any browser. Anyone who has the file can read it, and it does not update.</p><div class="row"><button class="main" id="make">Save the file</button><button id="no">Cancel</button></div></dialog>
<dialog id="place" aria-labelledby="wt"><h2 id="wt"></h2><div id="where"></div><div class="row"><button id="away">Cancel</button></div></dialog>
<div id="menu" popover role="group"><p></p><button data-do="sub">New function inside</button><button data-do="ren">Rename</button><button data-do="into">Move</button><button data-do="del">Remove</button></div>
<div id="dim" hidden></div><div id="vote" role="group" aria-label="Vote on this message" hidden></div>
<div id="toast" role="status" hidden><span></span><button id="undo">Undo</button></div>
<script>${fs.readFileSync(path.join(__dirname, '..', 'cli', 'chat.js'), 'utf8').replace(/\r\n/g, '\n')}</script>
<script>const FILES = ${safe([DATA, OTHER])}, CSS = ${safe(share.css)}, ICON = ${safe(share.icon)};</script>
<script>${script}</script></body></html>
`;
module.exports.example = () => C.sharePage(DATA, { fn: '1' }, { ...share, now: '2026-03-05 15:00' });
/** One thread that shows every kind of bubble, for the design system page. */
module.exports.thread = () => { const one = { id: 'x', fn: '2', frame: 'Card form', resolved: '2026-03-05 11:30', items: [version('v1 First design', '04 14:00'), say('Dan', '04 14:20', 'Can the labels sit above the fields?', { gone: true }), say('Amy', '04 14:32', 'I cannot find the CVV field.', vote(['Ben'], ['Dan'], ['Chloe'])), say('Ben', '04 14:36', 'Same here.', { was: 'I can see it fine.', edited: '2026-03-04 15:10' }), say('Ben', '04 15:12', 'Twice.'), say('Dee', '04 16:20', 'I will move it beside the expiry date.'), say('Dee', '05 10:20', 'AI update: Moved the CVV field beside the expiry date.'), version('v2 CVV beside expiry', '05 10:10'), say('Dee', '05 11:14', 'Decision: CVV sits beside the expiry date.', vote(['Amy', 'Ben']))] }; return C.flow({ ...DATA, threads: [one, ...DATA.threads] }, [one]); };
