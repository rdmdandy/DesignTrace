/**
 * Looks for dead ends: opens the real app screen with made-up data in Chrome, presses
 * every control on every page, and notes three things apart from each other:
 *   back    is there a way back? (the least a page must have)
 *   next    does the page itself offer something to do? If not, its sentence must say what to do
 *   idle    controls that did nothing when pressed
 * Needs Chrome. Run: node scripts/dead-ends.js [--all]
 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process');
const page = require('../cli/app-page.js'), proto = require('./chat-prototype.js');

const say = (who, at, text, more) => ({ kind: 'say', who, at: '2026-03-' + at, utc: '2026-03-' + at.replace(' ', 'T'), text, ...more });
const file = (n, functions, threads) => ({ key: 'w' + n, file: 'File ' + n, folder: '', me: 'Dee', functions, threads: threads.map(([id, fn, frame, resolved, ...items]) => ({ id, fn, frame, node: frame, link: 'https://www.figma.com/design/MadeUpExampleFile/?node-id=1-2#1', ...(resolved ? { resolved } : {}), items: items.map((m, i) => ({ ...m, id: id + i })) })) });
const A = { id: '1', name: 'Checkout', parent: '' }, B = { id: '2', name: 'Card form', parent: '1' };
const WORLDS = {
  busy: proto.prototype(),
  'no comments yet': page.demo([file(1, [], [])], []),
  'nothing sorted': page.demo([file(2, [], [['a', '', 'Frame 1', '', say('Amy', '04 10:00', 'Is this blue?')], ['b', '', 'Frame 2', '', say('Ben', '04 11:00', 'Too small, cvv?', { gone: true })]])], []),
  'all resolved': page.demo([file(3, [A], [['a', '1', 'Checkout', '2026-03-05 10:00', say('Amy', '04 10:00', 'Three steps are too many.'), say('Dee', '04 12:00', 'Decision: two steps.')]])], []),
  'empty functions': page.demo([file(4, [A, B], [['a', '', 'Frame 1', '', say('Amy', '04 10:00', 'Is this blue?')]])], [])
};

/* the app itself when something is wrong. It asks its own small server; here the page gets these answers */
const ONE = file(5, [A], [['a', '1', 'Checkout', '', say('Amy', '04 10:00', 'Three steps are too many.')]]), BAD = 'Figma refused. The token may have expired, or your account cannot open this file.';
const state = (o) => ({ version: '0', figma: true, files: [{ key: ONE.key, name: ONE.file, recording: true, rev: '1', threads: 1, open: 1, at: '2026-03-05T10:00:00Z' }], paused: false, interval: 5, me: 'Dee', voting: false, record: '~/.designtrace/record', canPick: true, startAtLogin: true, ...o });
const app = (o) => page.app({ key: 'k' }).replace('<head>', () => '<head><script>window.fetch=async(u)=>{if(String(u).includes("/api/token"))window.renewed=1;return {ok:true,status:200,headers:{get:()=>"application/json"},json:async()=>JSON.parse(String(u).includes("/api/data")?' + JSON.stringify(JSON.stringify({ ...ONE, rev: '1' })) + ':window.renewed?' + JSON.stringify(JSON.stringify(state({}))) + ':' + JSON.stringify(JSON.stringify(state(o))) + ')}};</script>');
Object.assign(WORLDS, { 'first start': app({ figma: false, files: [] }), 'no file yet': app({ files: [] }), 'token expired': app({ refused: true, files: [{ ...state().files[0], problem: BAD, token: true }] }), 'turned off': app({ paused: true }) });

/* runs in the browser */
async function crawl(worlds, sizes, presses) {
  const wait = (n) => new Promise((r) => setTimeout(r, n)), out = { states: [], idle: [], errors: [] };
  const BACK = /^(toTree|toList|closeSettings|away|no|noName|noIdeas|outOf|votesOff|data-crumb|above|trail|data-path)/, GLOBAL = /^(find|show|file|gear|share|sides|data-side|share2|step|undo|see)/, SKIP = /^(quit|look|make|export|pickDir|forget|step|copyAsk|find|show|seek|every|me$|dir|link2|reply|a\.go)/;
  const run = async (world, html, size) => {
    const f = document.createElement('iframe'); f.style.cssText = 'border:0;width:' + size + 'px;height:760px'; f.srcdoc = html.replace('<head>', '<head><script>{const m=matchMedia.bind(window);window.matchMedia=(q)=>/reduced/.test(q)?{matches:true}:m(q);window.onerror=(e)=>{(window.bad=window.bad||[]).push(String(e))};}</script>');
    document.body.append(f); await new Promise((r) => { f.onload = r; }); const w = f.contentWindow, doc = w.document, $ = (s) => doc.querySelector(s), tried = new Map(), seen = new Map(); let n = 0;
    const kind = (e) => { if (e.id) return e.id; const k = Object.keys(e.dataset).find((x) => x !== 'ref'); return k ? 'data-' + k + (/^(side|scope|do|fill)$/.test(k) || (k === 'fn' && e.dataset.fn.length < 2 && !/\w/.test(e.dataset.fn)) ? '=' + e.dataset[k] : '') : e.tagName.toLowerCase() + '.' + e.className; };
    const look = () => {
      const over = [...doc.querySelectorAll('dialog[open]')].pop() || $(':popover-open'), v = doc.body.dataset.view, main = over || ($('#setup') && !$('#setup').hidden && $('#setup')) || (v === 'tree' && size < 901 ? $('#tree') : v === 'room' && size < 901 ? $('#room') : $('.talks')), root = over || doc.body;
      const see = (e) => e.checkVisibility() && !e.disabled, all = [...root.querySelectorAll('button, a[href], input:not([type=search]), select, label.switch')].filter(see), inside = all.filter((e) => main.contains(e));
      const words = [...main.querySelectorAll('.empty, .hint, .zero h3')].filter((e) => e.checkVisibility() && e.textContent.trim()).map((e) => e.textContent.trim().replace(/\d+/g, '#').replace(/“[^”]*”/g, '“…”'));
      const where = over ? over.id : main.id === 'setup' ? 'set-up' : v === 'tree' && size < 901 ? 'first page' : v === 'room' && size < 901 ? 'thread' : 'list', q = $('#find').value && !over ? ', searching' : '', sq = over && over.id === 'sheet' ? (($('#outOf').getAttribute('aria-label') === 'Back' ? ', inside' : '') + ($('#seekThread').value ? ', searching' : '')) : '', fl = $('#show').value !== 'all' && !over ? ', filter on' : '', rows = main.querySelectorAll('[data-talk],[data-hit],[data-fn],[data-take],[data-into],[data-row],[data-file]').length;
      const kinds = [...new Set(inside.map(kind))], next = kinds.filter((k) => !BACK.test(k) && !GLOBAL.test(k) && (rows || !/^(new|more|edit|pick|chat|data-scope.*)$/.test(k) || (where === 'first page' && k === 'new')));
      const title = over ? '' : where === 'list' ? $('#title').textContent : '', special = /^(All comments|Open|Decisions|Resolved|Ungrouped|Found)$/.test(title) ? title : title ? 'a function' : '';
      return { id: [where + q + sq + fl, special, rows ? 'rows' : 'EMPTY', kinds.join(' '), words.join(' | ')].join(' ~ '), where: where + q + sq + fl, title: special, rows, next, words, back: !!over && over.matches('[popover]') || /^(first page|set-up)/.test(where) || (size > 900 && !over && $('#tree').checkVisibility()) || all.some((e) => BACK.test(kind(e)) && main.contains(e)), all };
    };
    const print = () => doc.body.dataset.view + doc.body.innerText.length + [...doc.querySelectorAll('dialog[open],:popover-open,[aria-pressed=true],[aria-selected=true],[aria-expanded=true],[open],.open')].map((e) => e.id + e.className + (e.dataset.fn || '') + (e.dataset.side || '')).join() + $('#tree').innerHTML.length + $('#talks').innerHTML.length + $('#flow').innerHTML.length + doc.querySelectorAll(':checked').length + [...doc.querySelectorAll(':checked')].map((x) => x.value).join() + $('#sheet').innerHTML.length + w.scrollY + $('#toast').hidden;
    const put = (sel, x, ev) => { const e = $(sel); e.value = x; e.dispatchEvent(new w.Event(ev, { bubbles: true })); };
    /* next to the list, on a wide screen: an open conversation needs its own next step */
    const beside = () => { const r = $('#room'); if (size < 901 || !r.checkVisibility() || !$('#flow').textContent.trim() || $('dialog[open]')) return; const next = [...new Set([...r.querySelectorAll('button, a[href], select')].filter((e) => e.checkVisibility() && !e.disabled).map(kind))].filter((k) => !BACK.test(k)), id = 'beside ~ ' + next.join(' '); if (!seen.has(id)) { seen.set(id, 1); out.states.push({ world, size, where: 'conversation beside the list', title: '', rows: 1, next, words: [], back: $('#tree').checkVisibility() && !!$('#tree').querySelector('button') }); } };
    while (n++ < presses) {
      beside(); const s = look(); if (!seen.has(s.id)) { seen.set(s.id, 1); const { all, id, ...keep } = s; out.states.push({ world, size, ...keep }); }
      const acts = []; const per = {}; s.all.forEach((e) => { const k = kind(e); if (SKIP.test(k) || e.matches('a[href]')) return; per[k] = (per[k] || 0) + 1; if (per[k] <= 3) acts.push([k + '#' + per[k], () => { if (e.type === 'text' || e.id === 'name' || e.tagName === 'TEXTAREA' || e.id === 'vname') e.value = 'Name ' + n; else e.click(); }, e.matches('[aria-selected=true], [aria-current], [aria-pressed=true], input, select, label, #setup *, #settings *')]); });
      const dlg = $('dialog[open]');
      if (!dlg && !$(':popover-open') && $('#find').checkVisibility()) { ['cvv', 'zzzz', ''].forEach((x) => acts.push(['type ' + x, () => put('#find', x, 'input')])); ['open', 'done', 'all'].forEach((x) => acts.push(['filter ' + x, () => put('#show', x, 'change')])); }
      if (dlg && dlg.id === 'sheet') ['cvv', 'zzzz', ''].forEach((x) => acts.push(['find ' + x, () => put('#seekThread', x, 'input')])); if ($('#finder:popover-open')) ['zzzz', ''].forEach((x) => acts.push(['file ' + x, () => put('#seekFile', x, 'input')])); if (dlg && dlg.id === 'naming') acts.push(['name it', () => { $('#name').value = 'Name ' + n; $('#nameForm').requestSubmit(); }]);
      if (!acts.length) { out.errors.push([world, size, 'nothing to press', s.where]); break; }
      const least = Math.min(...acts.map(([k]) => tried.get(s.id + k) || 0)), pool = acts.filter(([k]) => (tried.get(s.id + k) || 0) === least), [k, go, quiet] = pool[Math.floor(Math.random() * pool.length)]; tried.set(s.id + k, least + 1);
      const before = print(); try { go(); } catch (e) { out.errors.push([world, size, k, String(e)]); } await wait(1);
      if (!quiet && print() === before && !/^(type|filter|find|file )/.test(k)) out.idle.push([s.where + (s.title ? ' (' + s.title + ')' : ''), k.replace(/#\d$/, ''), size]);
    }
    (w.bad || []).forEach((e) => out.errors.push([world, size, e])); f.remove();
  };
  /* jobs people open it for, done on a phone by pressing only what can be seen */
  const job = async (name, html, steps, proof) => {
    const f = document.createElement('iframe'); f.style.cssText = 'border:0;width:390px;height:760px'; f.srcdoc = html.replace('<head>', '<head><script>{const m=matchMedia.bind(window);window.matchMedia=(q)=>/reduced/.test(q)?{matches:true}:m(q);window.sent="";URL.createObjectURL=(b)=>{b.text().then((t)=>{window.sent=t;});return "about:blank";};HTMLAnchorElement.prototype.click=()=>{};}</script>'); document.body.append(f); await new Promise((r) => { f.onload = r; }); const doc = f.contentDocument; let ok = true, at = '';
    for (const s of steps) { await wait(5); const [sel, x] = [].concat(s), root = [...doc.querySelectorAll('dialog[open]')].pop() || doc, e = [...root.querySelectorAll(sel)].find((y) => y.checkVisibility()); if (!e) { ok = false; at = 'cannot see ' + sel; break; } if (x != null) { e.value = x; e.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true })); } else e.click(); }
    await wait(20); const text = doc.body.innerText, lacks = ok ? proof.filter((p) => p.startsWith('@') ? !f.contentWindow.sent.includes(p.slice(1)) : p.startsWith('!') ? [...doc.querySelectorAll(p.slice(1))].some((e) => e.checkVisibility()) : !(p.startsWith('#') || p.startsWith('.') ? [...doc.querySelectorAll(p)].some((e) => e.checkVisibility()) : text.includes(p))) : []; out.jobs.push([name, steps.length, ok && !lacks.length, at || lacks.join(', ')]); f.remove();
  };
  const busy = worlds.busy.replace(/self !== top/g, 'false'); out.jobs = [];   /* as on a page of its own, where a file can be saved */
  await job('Evidence, months later: who decided the CVV place, when and why', busy, [['#find', 'why did we move the cvv'], '[data-hit]'], ['Decision', 'because two of three', 'Dee', '04/03/2026', '16:34', 'v1 First design', '.go']);
  await job('Send that evidence to someone', busy, [['#find', 'cvv decision'], '[data-hit]', '#share2', '#make'], ['Download started', '@because two of three', '@04/03/2026', '@Dee']);
  await job('Go back to what was found, and open the next one', busy, [['#find', 'why did we move the cvv'], '[data-hit]', '#toList', '[data-hit="1"]'], ['.go', '/03/2026']);
  await job('No word left in memory: look through the decisions', busy, ['[data-fn="!"]', '[data-talk]'], ['Decision', '/03/2026']);
  await job('Only a person and a month', busy, [['#find', 'Chloe march'], '[data-hit]'], ['Chloe', '/03/2026']);
  await job('What is still open before a meeting, and answer in Figma', busy, ['[data-fn="?"]', '[data-talk]'], ['.go']);
  await job('Nothing found, then go on', busy, [['#find', 'zzzz'], '[data-next=decisions]', '[data-talk]'], ['Decision']);
  await job('Make a function and fill it', busy, ['#byFn', '#new', ['#name', 'Test'], '#nameForm .main', '[data-fill]', '[data-take]', '#bringIn'], ['Test', 'Added 1 thread', '#edit']);
  await job('Move a thread when there is no function yet', worlds['nothing sorted'], ['[data-fn="*"]', '[data-talk]', '#move', '#newHere', ['#name', 'Checkout'], '#nameForm .main'], ['Moved to Checkout']);
  await job('The token expired: get recording again', worlds['token expired'], ['#live', ['#settings [data-token] input', 'figd_made_up'], '#settings [data-token] button', '#closeSettings'], ['!#live', 'All comments']);
  for (const [name, html] of Object.entries(worlds)) await Promise.all(sizes.map((s) => run(name, html, s)));
  const p = document.createElement('pre'); p.id = 'result'; p.textContent = JSON.stringify(out); document.body.append(p); document.title = 'done';
}

function chrome() {
  const list = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const x = list.find((p) => p && fs.existsSync(p)); if (!x) throw new Error('Chrome was not found. Set CHROME to its path.'); return x;
}

if (require.main === module) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-ends-')), f = path.join(dir, 'run.html'), presses = +process.env.PRESSES || 700;
  fs.writeFileSync(f, '<!doctype html><meta charset="utf-8"><body><script>(' + String(crawl).replace(/<\/script/g, '<\\/script') + ')(' + JSON.stringify(WORLDS).replace(/</g, '\\u003c') + ',[390,1280],' + presses + ')</script>');
  execFile(chrome(), ['--headless=new', '--no-first-run', '--user-data-dir=' + path.join(dir, 'p'), '--virtual-time-budget=900000', '--dump-dom', 'file:///' + f.replace(/\\/g, '/')], { maxBuffer: 1 << 28, timeout: 170000 }, (e, dom) => {
    const m = /<pre id="result">([\s\S]*?)<\/pre>/.exec(dom || ''); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch (x) { /* Chrome still holds it */ }
    if (!m) { console.error('No result.', e ? e.message.slice(0, 300) : String(dom).slice(-300)); process.exit(1); }
    const r = JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')), key = (s) => [s.where, s.title, s.rows ? 'rows' : 'empty', s.words.join(' | '), s.next.join(' ')].join(' ~ ');
    const uniq = new Map(); r.states.forEach((s) => { const k = key(s); if (!uniq.has(k)) uniq.set(k, { ...s, at: new Set() }); uniq.get(k).at.add(s.size > 900 ? 'desktop' : 'phone'); });
    const all = [...uniq.values()], line = (s) => '  ' + s.where + (s.title ? ' (' + s.title + ')' : '') + ' [' + [...s.at].join(', ') + ']' + (s.words.length ? '\n      says: ' + s.words.join(' | ') : '') + '\n      next: ' + (s.next.join(', ') || 'NOTHING');
    const noBack = all.filter((s) => !s.back), ends = all.filter((s) => !s.next.length), idle = [...new Set(r.idle.map(([a, b]) => a + ': ' + b))];
    console.log('Jobs, on a phone:\n' + r.jobs.map(([n, c, ok, why]) => '  ' + (ok ? 'done   ' : 'FAILED ') + n + ' (' + c + ' steps)' + (ok ? '' : ': ' + why)).join('\n') + '\n');
    console.log(all.length + ' different pages, ' + presses * 2 * Object.keys(WORLDS).length + ' presses\n\nNo way back: ' + noBack.length + '\n' + noBack.map(line).join('\n') + '\n\nNothing to do next: ' + ends.length + '\n' + ends.map(line).join('\n') + '\n\nPressed, and nothing changed: ' + idle.length + '\n  ' + idle.join('\n  ') + '\n\nErrors: ' + r.errors.length + '\n  ' + r.errors.slice(0, 10).map((x) => x.join(' · ')).join('\n  '));
    if (process.argv.includes('--all')) console.log('\nEvery page that says something:\n' + all.filter((s) => s.words.length).map(line).join('\n'));
    process.exit(r.jobs.some((j) => !j[2]) || noBack.length || ends.length || r.errors.length ? 1 : 0);
  });
}
