/**
 * Figma threads as a chat, and the one-file page to share them.
 * Plain functions without Node or browser calls, so the app and the shared file
 * draw exactly the same bubbles. Everything people wrote is escaped here.
 *
 * Data: { file, me, functions: [{ id, name, parent }], threads: [{ id, fn, frame, link, resolved, items }] }
 * Items: { kind: 'say', id, who, at: 'YYYY-MM-DD HH:mm:ss', utc, text, reactions: [{ who, emoji }], gone, was, edited, editedUtc }
 *        { kind: 'version', id, name, at, utc }
 * Everything except functions, fn and versions comes from Figma and is only shown.
 * Those three are "the sorting": sortOf() reads it as a flat list, arrange() puts it back.
 */
(function (root) {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** DD/MM/YYYY */
  const day = (at) => at.slice(0, 10).split('-').reverse().join('/');
  const clock = (at) => at.slice(11, 16);
  /** A moment in UTC as the clock on this computer shows it. */
  const local = (utc) => { const d = new Date(utc), p = (n) => String(n).padStart(2, '0'); return isNaN(d) ? '' : d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
  /** Names one message, also after new ones arrived. */
  const ref = (t, m) => t.id + ':' + (m.id || t.items.indexOf(m));
  const initials = (who) => String(who || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  /** Everyone but the owner of this copy, in the order they first spoke, so a person keeps their colour. */
  const people = (d) => { const first = {}; d.threads.forEach((t) => t.items.forEach((m) => { if (m.kind === 'say' && m.who !== d.me && !(first['$' + m.who] < m.at)) first['$' + m.who] = m.at; }));
    return Object.keys(first).sort((a, b) => (first[a] + a < first[b] + b ? -1 : 1)).map((k) => k.slice(1)); };
  const tone = (who, all) => Math.max(0, all.indexOf(who)) % 6 + 1;

  /* ---------- what Figma says ---------- */
  const VOTES = [['yes', '✅', 'Agree', /^(white_check_mark|heavy_check_mark|\+1|thumbsup)$/], ['no', '❌', 'Disagree', /^(x|-1|thumbsdown)$/], ['think', '🤔', 'Needs thinking', /^(thinking_face|thinking)$/]];
  /** Reactions in Figma as three votes. Other emoji are not votes. */
  const votes = (m) => VOTES.map(([key, sign, name, is]) => ({ key, sign, name, who: [...new Set((m.reactions || []).filter((r) => is.test(String(r.emoji).split(':').filter(Boolean)[0] || '')).map((r) => r.who))] })).filter((v) => v.who.length);
  /** The same person votes once: a new vote replaces the old one, the same vote again takes it back. */
  const SEND = { yes: ':white_check_mark:', no: ':x:', think: ':thinking_face:' };
  const cast = (m, who, key) => { const had = votes(m).some((v) => v.key === key && v.who.includes(who)); m.reactions = (m.reactions || []).filter((r) => r.who !== who || !votes({ reactions: [r] }).length); if (!had) m.reactions.push({ who, emoji: SEND[key] }); return !had; };
  const AI = /^\s*AI update\s*:\s*/i, DECISION = /^\s*Decision\s*:\s*/i;
  /** The thread at its place in Figma. Only a Figma address becomes a link. */
  const figma = (t) => (/^https:\/\/www\.figma\.com\//.test(t.link || '') ? `<a class="go" href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">See it in Figma ↗</a>` : '');
  const says = (t) => t.items.filter((m) => m.kind === 'say');
  /** Follows Figma. Figma tells that and when a thread was resolved, not by whom, so we do not claim it. */
  const state = (t) => { const ai = says(t).some((m) => AI.test(m.text) && !m.gone); return { resolved: !!t.resolved, ai, short: (t.resolved ? '✓ Resolved' : ai ? '✦ AI updated' : 'Open') + (t.resolved && ai ? ' · AI' : ''), cls: t.resolved ? 'ok' : ai ? 'ai' : '' }; };

  /* ---------- drawing ---------- */
  const tag = (name) => { const p = /^(v\d\S*)\s*(.*)$/i.exec(name); return p ? `<b>${esc(p[1])}</b>${p[2] ? ' ' + esc(p[2]) : ''}` : esc(name); };
  const GRIP = '<svg class="grip" width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.6"/><circle cx="8" cy="2" r="1.6"/><circle cx="2" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="2" cy="14" r="1.6"/><circle cx="8" cy="14" r="1.6"/></svg>';
  /** One line: the version that starts there, then the date, which only supports it. */
  const line = (at, vers, edit) => `<div class="mark"><span class="tabs">` + vers.map((v) => {
    const inner = tag(v.m.name) + (v.m.at.slice(0, 10) !== at.slice(0, 10) ? ` <small>${esc(day(v.m.at))}</small>` : '');
    return edit ? `<button class="ver" id="ver-${esc(v.ref)}" data-ver="${esc(v.ref)}"><span class="grab">${GRIP}</span><span>${inner}</span></button>` : `<span class="ver" id="ver-${esc(v.ref)}">${inner}</span>`; }).join('') + `<span class="date">${esc(day(at))}</span></span></div>`;

  function bubble(r, before, d, all, edit) {
    const m = r.m, text = r.text, ai = AI.test(text), spot = edit ? `${r.old || m.gone ? '' : ' data-vote tabindex="0"'} data-row="${esc(r.ref)}" data-at="${esc(r.at)}"` : '', id = r.old ? ` id="first-${esc(r.ref)}"` : '';
    const vote = r.old ? '' : votes(m).map((v) => { const mine = v.who.includes(d.me), inner = `${v.sign} <span class="sr">${v.name}: </span>${esc(v.who.join(', '))}`; return edit && !m.gone ? `<button class="vote${mine ? ' me' : ''}" data-cast="${v.key}" aria-pressed="${mine}" title="${mine ? 'Take your vote back' : v.name + ' too'}">${inner}</button>` : `<span class="vote" title="${v.name}">${inner}</span>`; }).join('');
    const time = (r.index ? 'Edited ' : '') + clock(r.at);
    const foot = (r.future ? 'Check clock · ' : '') + (m.gone ? 'No longer in Figma · ' : '') + (r.old ? (r.index ? 'Earlier text · ' : 'First text · ') : '');
    const up = m.was != null && !r.old ? `<a class="up" href="#first-${esc(r.ref)}">↑ Edited. See the first text</a>` : '';
    if (DECISION.test(m.text) && !r.old) return `<div class="note"${spot}><b>Decision</b><span class="txt">${esc(text.replace(DECISION, ''))}</span>${up}<small>${esc(foot + m.who + ' · ' + time)}</small>${vote}</div>`;
    const mine = m.who === d.me && !ai, more = before && !before.old && !r.old && before.m.who === m.who && !ai && !AI.test(before.m.text) && !DECISION.test(before.m.text);
    return `<div class="say${mine ? ' mine' : ''}${more ? ' more' : ''}${ai ? ' ai' : ''}${r.old ? ' old' : ''}"${spot}${id}>${mine ? '' : `<span class="av ${ai ? 'ai' : 't' + tone(m.who, all)}" aria-hidden="true">${ai ? '✦' : esc(initials(m.who))}</span>`}` +
      `<div class="bub${m.gone ? ' gone' : ''}">${more ? '' : `<b>${ai ? 'AI update' : esc(m.who)}</b>`}<span class="txt">${esc(r.old ? text : text.replace(AI, ''))}</span>${up}<small>${esc(foot + (ai ? 'posted by ' + m.who + ' · ' : '') + time)}</small>${vote ? `<span class="votes">${vote}</span>` : ''}</div></div>`;
  }

  /** Older chat data only has the first and last texts. */
  function revisions(m) {
    if (m.revisions) return m.revisions;
    const current = { at: m.edited || m.at, utc: m.editedUtc || m.utc, text: m.text };
    return m.was != null ? [{ at: m.at, utc: m.utc, text: m.was }, current] : [current];
  }
  const revisionRef = (t, m, i) => ref(t, m) + (i ? ':' + i : '');
  /** Threads one after the other, as one chat. A date is written once, also across threads. */
  function flow(d, threads, o) {
    const edit = o && o.edit, all = people(d), solo = threads.length === 1 && !(o && o.heads);
    let today = '', out = '';
    threads.forEach((t) => {
      const rows = [];
      t.items.forEach((m) => {
        if (m.kind === 'version') { rows.push({ m, ref: ref(t, m), at: m.at, utc: m.utc }); return; }
        const list = revisions(m);
        list.forEach(({ text, at, utc, future }, index) => {
          const old = index < list.length - 1;
          rows.push({ m, ref: revisionRef(t, m, old ? index : 0), at, utc, text, old, index, future });
        });
      });
      rows.sort((x, y) => (x.utc && y.utc ? Date.parse(x.utc) - Date.parse(y.utc) : x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
      let before = null, head = !solo;
      const part = o && o.fn != null && (t.fn || '') !== o.fn && leaf(d, t.fn) !== t.frame ? `<span class="leaf">${esc(leaf(d, t.fn))}</span>` : '';
      const heads = () => { if (head) out += edit ? `<button class="where" data-open="${esc(t.id)}">${part}${esc(t.frame || 'No frame')} ›</button>` : `<p class="where">${esc(t.frame || 'No frame')}</p>`; head = false; };
      let wait = [];
      rows.forEach((r) => {
        if (r.m.kind === 'version') { wait.push(r); return; }
        if (r.at.slice(0, 10) !== today || wait.length) { out += line(r.at, wait, edit); today = r.at.slice(0, 10); wait = []; before = null; }
        heads(); out += bubble(r, before, d, all, edit); before = r;
      });
      if (wait.length) { today = wait[0].at.slice(0, 10); out += line(wait[0].at, wait, edit); }
      heads();
      const s = state(t), when = t.resolved ? (t.resolved.slice(0, 10) === today ? '' : day(t.resolved) + ', ') + clock(t.resolved) : '';
      out += `<p class="receipt ${s.cls}${before && before.m.who === d.me && !AI.test(before.m.text) && !DECISION.test(before.m.text) ? ' right' : ''}">${esc(t.resolved ? '✓ Resolved in Figma · ' + when + (s.ai ? ' · updated by AI' : '') : s.ai ? '✦ Updated by AI · still open' : t.before ? 'Open again · was resolved ' + day(t.before) : 'Still open')}${figma(t)}${edit ? `<button class="addver" data-add="${esc(t.id)}">+ Add a version</button>` : ''}</p>`;
    });
    return `<div class="chat">${out}</div>`;
  }

  /** Links that scroll the chat up to each version. */
  const jumps = (threads) => { const v = threads.flatMap((t) => t.items.map((m) => ({ m, ref: ref(t, m) }))).filter((x) => x.m.kind === 'version').sort((x, y) => (x.m.at < y.m.at ? -1 : x.m.at > y.m.at ? 1 : 0));
    return v.length ? `<p class="jumps"><span>Go to</span>${v.map((x) => `<a href="#ver-${esc(x.ref)}" title="${esc(x.m.name)}">${esc(x.m.name.split(' ')[0])}</a>`).join('')}</p>` : ''; };

  /* ---------- the tree ---------- */
  const kids = (d, id) => d.functions.filter((f) => (f.parent || '') === (id || ''));
  const within = (d, id) => [id].concat(...kids(d, id).map((f) => within(d, f.id)));
  const path = (d, id) => { const f = d.functions.find((x) => x.id === id); return f ? (f.parent ? path(d, f.parent) + ' / ' : '') + f.name : 'Ungrouped'; };
  /* words of a question that say nothing by themselves */
  const FILLER = new Set('a an and are at be by can did do does for from had has have how i in is it its of on or our should that the then there this to us was we were what when where which who why will with you'.split(' '));
  /** The words to look for. "Why did we change the CVV position?" looks for change, CVV and position. */
  const words = (q) => { const all = String(q).toLowerCase().split(/[\s?!,;:"“”]+/).filter(Boolean), good = all.filter((w) => !FILLER.has(w)).map((w) => w.replace(/^(\d{4})-(\d{1,2})-(\d{1,2})$/, '$3/$2/$1').replace(/^(\d{1,2})[/.](\d{1,2})(?=$|[/.])/, (x, a, b) => a.padStart(2, '0') + '/' + b.padStart(2, '0')).replace(/^(\d\d\/\d\d)\./, '$1/').replace(/^(\d{1,2})(st|nd|rd|th)$/, '$1')); return good.length ? good : all; };
  /** "stacked" also finds "stack" and "stacking". */
  const stem = (w) => (/^[a-z]{5,}$/.test(w) ? w.replace(/(?:ing|ed|es|s)$/, '') : w);
  /** A day in every way people type it: 04/03/2026, 4 march 2026. */
  const MONTHS = 'january february march april may june july august september october november december'.split(' ');
  const dated = (at) => (at ? day(at) + ' ' + Number(at.slice(8, 10)) + ' ' + MONTHS[Number(at.slice(5, 7)) - 1] + ' ' + at.slice(0, 4) : '');
  /** A short number must stand alone: "4" is not in "14:20" or "2024". */
  const holds = (s, w) => (/^\d{1,2}$/.test(w) ? new RegExp('(?<![\\d/:])' + w + '(?![\\d/:])').test(s) : s.includes(w));
  /** One letter wrong, missing or too many. */
  const near = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a === b) return a === b; let i = 0, x = a.length, y = b.length; while (i < x && a[i] === b[i]) i++; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; } return x - i <= 1 && y - i <= 1; };
  /**
   * Finds comments and versions, by anything one could remember: words, the first text of an edited comment, who said it or
   * voted, a version, a date, "resolved", the artboard, the function. First those that hold every word themselves, then those where the words are spread over the thread. If nothing fits, one typo per word is forgiven.
   * If still nothing does, the threads that hold most of the words: nobody remembers the exact ones months later. Those have loose: how many words they hold.
   */
  function search(d, q) {
    const look = words(q).map(stem);
    if (!look.length) return [];
    /* every text is prepared once, then looked through up to three times */
    const text = (all) => ({ all, get words() { const w = ' ' + this.all.split(/[^\p{L}\p{N}]+/u).join(' ') + ' '; Object.defineProperty(this, 'words', { value: w }); return w; } }), names = new Map(), late = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
    const book = d.threads.map((t) => {
      if (!names.has(t.fn)) names.set(t.fn, trail(d, t.fn).map((f) => f.name).join(' '));
      const place = (t.frame + ' ' + names.get(t.fn) + (t.resolved ? ' resolved' : ' open')).toLowerCase(), rows = [], add = (m, said, at, old, before, after, index) => rows.push({ hit: { t, m, text: said, at, old, ref: revisionRef(t, m, old ? index : 0) }, own: text((said + ' ' + (m.who || '') + ' ' + dated(at)).toLowerCase()), it: text((before + ' ' + said + ' ' + after + ' ' + dated(at)).toLowerCase() + ' ' + place) });
      t.items.forEach((m) => {
        if (m.kind === 'version') return add(m, m.name, m.at, false, 'version', '');
        const list = revisions(m);
        list.forEach((v, i) => {
          const old = i < list.length - 1;
          add(m, v.text, v.at, old, m.who, old ? (i ? '' : dated(m.at)) : (m.reactions || []).map((r) => r.who).join(' '), i);
        });
      });
      return { rows, whole: text(rows.map((r) => r.it.all).join(' ')) };
    });
    const go = (has) => { const full = [], part = [];
      book.forEach(({ rows, whole }) => {
        if (!look.every((w) => has(whole, w))) return;
        const hits = rows.filter((r) => look.every((w) => has(r.it, w)));
        if (hits.length) full.push(...hits.map((r) => r.hit)); else part.push(...rows.filter((r) => look.some((w) => has(r.own, w))).map((r) => r.hit));
      });
      return full.sort(late).concat(part.sort(late)); };
    const exact = (s, w) => holds(s.all, w), found = go(exact); if (found.length) return found;
    const all = new Set(book.flatMap((x) => x.whole.words.split(' '))), alike = new Map(look.map((w) => [w, w.length > 3 && !/\d/.test(w) ? [...all].filter((x) => near(x, w)).map((x) => ' ' + x + ' ') : []]));
    const almost = go((s, w) => exact(s, w) || alike.get(w).some((x) => s.words.includes(x))); if (almost.length || look.length < 2) return almost;
    const big = look.filter((w) => w.length > 2), many = (s) => big.filter((w) => exact(s, w)).length, held = book.map((x) => many(x.whole)), most = held.reduce((a, n) => Math.max(a, n), 0);
    return !most ? [] : book.flatMap(({ rows }, i) => { if (held[i] !== most) return []; const n = rows.map((r) => many(r.it)), top = Math.max(...n); return rows.filter((r, j) => top && n[j] === top).slice(0, 2).map((r) => ({ ...r.hit, loose: most })); }).sort(late);
  }
  const decision = (t) => says(t).filter((m) => DECISION.test(m.text) && !m.gone).pop(), decided = (t) => !!decision(t);
  /** The same threads without anyone's name, for people outside the team. Names inside the text go too. */
  function hideNames(d) {
    const who = [...new Set(d.threads.flatMap((t) => says(t).flatMap((m) => [m.who].concat((m.reactions || []).map((r) => r.who)))).concat(d.me || []).filter(Boolean))], as = new Map(who.map((n, i) => [n, 'Person ' + (i + 1)]));
    const parts = who.flatMap((n) => [[n, as.get(n)]].concat(n.split(/\s+/).filter((x) => x.length > 2 && x !== n).map((x) => [x, as.get(n)]))).sort((a, b) => b[0].length - a[0].length), plain = (n) => n.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
    const each = parts.length ? new RegExp('(?<![\\p{L}\\p{N}])(' + parts.map((x) => plain(x[0])).join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null, find = new Map(parts.map((x) => [x[0].toLowerCase(), x[1]])), clean = (s) => {
      if (!s) return s;
      const stripped = s.replace(/(?:https?:\/\/)?(?:[\w-]+\.)*figma\.com\b(?:[/?#][^\s<>"']*)?/gi, '[link removed]');
      return each ? stripped.replace(each, (x) => find.get(x.toLowerCase()) || 'Someone') : stripped;
    };
    return { ...d, me: '', file: clean(d.file), functions: d.functions.map((f) => ({ ...f, name: clean(f.name) })), threads: d.threads.map((t) => ({ ...t, frame: clean(t.frame), link: '', items: t.items.map((m) => (m.kind === 'version' ? { ...m, name: clean(m.name) } : { ...m, who: as.get(m.who), text: clean(m.text), ...(m.revisions ? { revisions: m.revisions.map((v) => ({ ...v, text: clean(v.text) })) } : {}), ...(m.was ? { was: clean(m.was) } : {}), reactions: (m.reactions || []).map((r) => ({ ...r, who: as.get(r.who) })) })) })) };
  }
  /** What a thread is called: the first words of its first comment. Several threads on one artboard then do not look the same. */
  const title = (t) => { const m = says(t)[0], s = m ? m.text.replace(AI, '').replace(DECISION, '').replace(/\s+/g, ' ').trim() : ''; return !s ? t.frame : s.length > 90 ? s.slice(0, 90).replace(/\s+\S*$/, '') + '…' : s; };
  /** When something was last said in it. */
  const newest = (t) => says(t).map((m) => m.edited || m.at).sort().pop() || '';
  /** What people other than me wrote in a thread after this moment. */
  const since = (d, t, utc) => says(t).filter((m) => m.who !== d.me && !m.gone && m.utc > utc);
  /** What is different between two looks at a file: new messages, and threads that were resolved. */
  const arrivals = (was, d) => { const old = new Map(was.threads.map((t) => [t.id, t])), had = new Set(was.threads.flatMap((t) => says(t).map((m) => m.id)));
    return d.threads.flatMap((t) => says(t).filter((m) => m.who !== d.me && !had.has(m.id)).map((m) => ({ t, m, reply: old.has(t.id) })).concat(t.resolved && old.has(t.id) && !old.get(t.id).resolved ? [{ t, resolved: true }] : [])); };
  const start = (t) => t.items.map((m) => m.at).sort()[0] || '';

  /** From the top function down to this one. A list shows only leaf(): the parents stand in the breadcrumb above it. */
  const trail = (d, id) => { const f = d.functions.find((x) => x.id === id); return f ? (f.parent ? trail(d, f.parent) : []).concat(f) : []; };
  const leaf = (d, id) => (d.functions.find((x) => x.id === id) || { name: 'Ungrouped' }).name;

  /* ---------- the sorting ---------- */
  /**
   * Everything people decided, as single values: f.<id>.name, f.<id>.parent, t.<thread> (its function),
   * v.<id>.name, v.<id>.spot ("<thread> <comment it stands before, or -> <moment>").
   * Two people can then change different things at the same time without undoing each other.
   */
  function sortOf(d) {
    const s = {};
    d.functions.forEach((f) => { s['f.' + f.id + '.name'] = f.name; s['f.' + f.id + '.parent'] = f.parent || ''; });
    d.threads.forEach((t) => { s['t.' + t.id] = t.fn || '';
      t.items.forEach((m, i) => { if (m.kind !== 'version') return; const next = t.items.slice(i).find((x) => x.kind === 'say'); s['v.' + m.id + '.name'] = m.name; s['v.' + m.id + '.spot'] = t.id + ' ' + (next ? next.id : '-') + ' ' + m.utc; }); });
    return s;
  }
  /** The same path gives the same id on every computer, so a new name for an automatic function also counts for later comments. */
  const autoId = (names) => { let a = 0x811c9dc5, b = 5381; for (const x of names.join('/').toLowerCase()) { const n = x.codePointAt(0); a = Math.imul(a ^ n, 16777619) >>> 0; b = (Math.imul(b, 33) + n) >>> 0; } return 'a' + a.toString(36) + b.toString(36); };
  /**
   * Puts the threads into functions. Without any work: by where the comment stands in Figma (t.hint, from suggest.js).
   * On top of that, s: what people decided. A null in s is something they removed. What does not fit any more
   * (a removed parent, a loop) falls back.
   */
  function arrange(d, s) {
    const fns = new Map(), vers = [], byId = new Map(d.threads.map((t) => [t.id, t])), auto = new Map(), taught = new Map();
    d.threads.forEach((t) => { let up = ''; (t.hint || []).forEach((name, i) => { const id = autoId(t.hint.slice(0, i + 1)); if (s['f.' + id + '.name'] === null) return; if (!fns.has(id)) fns.set(id, { id, name, parent: up, auto: true }); up = id; }); auto.set(t.id, up); });
    Object.keys(s).sort().forEach((k) => { const p = k.split('.'), id = p[1]; if (s[k] == null) return;
      if (p[0] === 'f') { const f = fns.get(id); if (p[2] === 'name') { if (f) { f.name = s[k]; f.auto = false; } else fns.set(id, { id, name: s[k], parent: s['f.' + id + '.parent'] || '' }); } }
      else if (p[0] === 'v' && p[2] === 'name' && s['v.' + id + '.spot']) vers.push([id, s[k], s['v.' + id + '.spot'].split(' ')]); });
    fns.forEach((f) => { const up = s['f.' + f.id + '.parent']; if (up != null && up !== f.parent) { f.parent = up; f.auto = false; } });
    fns.forEach((f) => { if (!fns.has(f.parent)) f.parent = ''; });
    fns.forEach((f) => { const seen = new Set([f.id]); let at = f; while (at.parent) { const up = fns.get(at.parent); if (seen.has(up.id)) { at.parent = ''; break; } seen.add(up.id); at = up; } });
    /* what a person did with one comment on an artboard also goes for the next one there */
    d.threads.forEach((t) => { const fn = s['t.' + t.id]; if (fn && fns.has(fn) && t.node) taught.set(t.node, taught.has(t.node) && taught.get(t.node) !== fn ? '' : fn); });
    d.threads.forEach((t) => { const fn = s['t.' + t.id], own = fn === '' || (fn && fns.has(fn)); t.fn = own ? fn : taught.get(t.node) || auto.get(t.id); t.auto = !own; if (t.items.some((m) => m.kind === 'version')) t.items = t.items.filter((m) => m.kind !== 'version'); });
    /* automatic functions that hold nothing are not shown */
    const used = new Set(), keep = (id) => { for (let f = fns.get(id); f && !used.has(f.id); f = fns.get(f.parent)) used.add(f.id); };
    d.threads.forEach((t) => keep(t.fn)); fns.forEach((f) => { if (!f.auto) keep(f.id); });
    d.functions = [...fns.values()].filter((f) => used.has(f.id)).map((f) => ({ id: f.id, name: f.name, parent: f.parent }));
    vers.forEach(([id, name, [thread, before, utc]]) => { const t = byId.get(thread); if (!t) return; const i = t.items.findIndex((m) => m.kind === 'say' && m.id === before); t.items.splice(i < 0 ? t.items.length : i, 0, { kind: 'version', id, name, utc, at: local(utc) }); });
    return d;
  }
  /** Only what is different: { key: new value, or null when it is gone }. */
  const changes = (was, is) => { const out = {}; Object.keys(is).forEach((k) => { if (is[k] !== was[k]) out[k] = is[k]; }); Object.keys(was).forEach((k) => { if (was[k] != null && !(k in is)) out[k] = null; }); return out; };

  /** The threads to share. what: 'all', or { fn }, or { thread }. */
  function pick(d, what) {
    const ids = what && what.fn != null ? (what.fn === '' ? [''] : within(d, what.fn)) : null;
    return d.threads.filter((t) => (!what || what === 'all' ? true : what.thread ? t.id === what.thread : ids.includes(t.fn || '')));
  }

  /**
   * One HTML file with the chosen threads. No script, nothing loaded from outside: the page itself
   * forbids both (Content-Security-Policy), so a mail filter or IT team can see it is only a page.
   */
  function sharePage(d, what, o) {
    const threads = pick(d, what), used = new Set(threads.map((t) => t.fn || ''));
    const order = []; (function walk(id) { kids(d, id).forEach((f) => { order.push(f.id); walk(f.id); }); })('');
    if (used.has('')) order.push('');
    const parts = order.filter((id) => used.has(id));
    const root = what && what.thread ? (threads[0] || {}).fn || '' : what && what.fn != null ? what.fn : null, title = root == null ? d.file : leaf(d, root);
    const above = (id) => { const up = trail(d, id).slice(0, -1), from = up.findIndex((f) => f.id === root); return up.slice(from + 1).map((f) => esc(f.name)).join(' › '); };
    const crumb = (id) => (above(id) ? `<p class="crumbs">${above(id)}</p>` : '');
    // the tree beside the chat: a parent without threads of its own is only a heading
    const tree = (id) => kids(d, id).map((f) => { const inner = tree(f.id), n = used.has(f.id); return n || inner ? `<li>${n ? `<a href="#f${esc(f.id)}">${esc(f.name)}<span>${list(f.id).length}</span></a>` : `<b>${esc(f.name)}</b>`}${inner}</li>` : ''; }).join('').replace(/^(?=.)/, '<ul>').replace(/(.)$/, '$1</ul>');
    const list = (id) => threads.filter((t) => (t.fn || '') === id).sort((a, b) => (start(a) < start(b) ? -1 : 1));
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} - DesignTrace</title><style>${o.css}</style></head><body class="shared">
<header>${o.icon}<div><b>${esc(d.file)}</b><small>Shared ${d.me ? 'by ' + esc(d.me) + ', ' : ''}${esc(day(o.now))}. This is a copy: later comments are not in it.</small></div></header>
<div class="cols"><nav aria-label="Functions">${root && used.has(root) ? `<a href="#f${esc(root)}">${esc(leaf(d, root))}<span>${list(root).length}</span></a>` : ''}${tree(root || '')}${used.has('') ? `<a href="#f0">Ungrouped<span>${list('').length}</span></a>` : ''}</nav>
<main>${root ? crumb(root) : ''}<h1>${esc(title)}</h1>${parts.map((id) => `<section id="f${esc(id || '0')}">${id !== root ? `${crumb(id)}<h2>${esc(leaf(d, id))}</h2>` : ''}${jumps(list(id))}${flow(d, list(id), { heads: true })}</section>`).join('')}
</main></div></body></html>
`;
  }

  const api = { revisions, title, newest, since, arrivals, words, decision, decided, hideNames, autoId, SEND, ref, local, clock, sortOf, arrange, changes, esc, flow, jumps, VOTES, votes, cast, state, says, kids, within, path, trail, leaf, pick, search, start, sharePage, initials, people, tone, day };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DTChat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
