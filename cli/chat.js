/**
 * Figma threads as a chat, and the one-file page to share them.
 * Plain functions without Node or browser calls, so the app and the shared file
 * draw exactly the same bubbles. Everything people wrote is escaped here.
 *
 * Data: { file, me, functions: [{ id, name, parent }], threads: [{ id, fn, frame, link, resolved, items }] }
 * Items: { kind: 'say', who, at: 'YYYY-MM-DD HH:mm', text, reactions: [{ who, emoji }], gone, was, edited }
 *        { kind: 'version', name, at }
 * Everything except functions, fn and versions comes from Figma and is only shown.
 */
(function (root) {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** DD/MM/YYYY */
  const day = (at) => at.slice(0, 10).split('-').reverse().join('/');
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
    const m = r.m, ai = AI.test(m.text), text = r.old ? m.was : m.text, spot = edit ? `${r.old || m.gone ? '' : ' data-vote tabindex="0"'} data-row="${esc(r.ref)}" data-at="${esc(r.at)}"` : '', id = r.old ? ` id="first-${esc(r.ref)}"` : '';
    const vote = r.old ? '' : votes(m).map((v) => { const mine = v.who.includes(d.me), inner = `${v.sign} <span class="sr">${v.name}: </span>${esc(v.who.join(', '))}`; return edit && !m.gone ? `<button class="vote${mine ? ' me' : ''}" data-cast="${v.key}" aria-pressed="${mine}" title="${mine ? 'Take your vote back' : v.name + ' too'}">${inner}</button>` : `<span class="vote" title="${v.name}">${inner}</span>`; }).join('');
    const foot = (m.gone ? 'No longer in Figma · ' : '') + (r.old ? 'First text · ' : '');
    const up = m.was && !r.old ? `<a class="up" href="#first-${esc(r.ref)}">↑ Edited. See the first text</a>` : '';
    if (DECISION.test(m.text) && !r.old) return `<div class="note"${spot}><b>Decision</b><span class="txt">${esc(text.replace(DECISION, ''))}</span>${up}<small>${esc(foot + m.who + ' · ' + r.at.slice(11))}</small>${vote}</div>`;
    const mine = m.who === d.me && !ai, more = before && !before.old && !r.old && before.m.who === m.who && !ai && !AI.test(before.m.text) && !DECISION.test(before.m.text);
    return `<div class="say${mine ? ' mine' : ''}${more ? ' more' : ''}${ai ? ' ai' : ''}${r.old ? ' old' : ''}"${spot}${id}>${mine ? '' : `<span class="av ${ai ? 'ai' : 't' + tone(m.who, all)}" aria-hidden="true">${ai ? '✦' : esc(initials(m.who))}</span>`}` +
      `<div class="bub${m.gone ? ' gone' : ''}">${more ? '' : `<b>${ai ? 'AI update' : esc(m.who)}</b>`}<span class="txt">${esc(text.replace(AI, ''))}</span>${up}<small>${esc(foot + (ai ? 'posted by ' + m.who + ' · ' : '') + r.at.slice(11))}</small>${vote ? `<span class="votes">${vote}</span>` : ''}</div></div>`;
  }

  /** Threads one after the other, as one chat. A date is written once, also across threads. */
  function flow(d, threads, o) {
    const edit = o && o.edit, all = people(d), solo = threads.length === 1 && !(o && o.heads);
    let today = '', out = '', wait = [];
    threads.forEach((t) => {
      const rows = [];
      t.items.forEach((m, i) => { const ref = t.id + ':' + i; if (m.was) rows.push({ m, ref, at: m.at, old: true }); rows.push({ m, ref, at: m.edited || m.at }); });
      rows.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
      let before = null, head = !solo;
      const part = o && o.fn != null && (t.fn || '') !== o.fn && leaf(d, t.fn) !== t.frame ? `<span class="leaf">${esc(leaf(d, t.fn))}</span>` : '';
      const heads = () => { if (head) out += edit ? `<button class="where" data-open="${esc(t.id)}">${part}${esc(t.frame || 'No frame')} ›</button>` : `<p class="where">${esc(t.frame || 'No frame')}</p>`; head = false; };
      const late = [];
      rows.forEach((r) => {
        if (r.m.kind === 'version') { late.push(r); return; }
        wait.push(...late.splice(0));
        if (r.at.slice(0, 10) !== today || wait.length) { out += line(r.at, wait, edit); today = r.at.slice(0, 10); wait = []; before = null; }
        heads(); out += bubble(r, before, d, all, edit); before = r;
      });
      heads();
      const s = state(t), when = t.resolved ? (t.resolved.slice(0, 10) === today ? '' : day(t.resolved) + ', ') + t.resolved.slice(11) : '';
      out += `<p class="receipt ${s.cls}${before && before.m.who === d.me && !AI.test(before.m.text) && !DECISION.test(before.m.text) ? ' right' : ''}">${esc(t.resolved ? '✓ Resolved in Figma · ' + when + (s.ai ? ' · updated by AI' : '') : s.ai ? '✦ Updated by AI · still open' : 'Still open')}${figma(t)}${edit ? `<button class="addver" data-add="${esc(t.id)}">+ Add a version</button>` : ''}</p>`;
      wait.push(...late);
    });
    if (wait.length) out += line(wait[0].m.at, wait, edit);
    return `<div class="chat">${out}</div>`;
  }

  /** Links that scroll the chat up to each version. */
  const jumps = (threads) => { const v = threads.flatMap((t) => t.items.map((m, i) => ({ m, ref: t.id + ':' + i }))).filter((x) => x.m.kind === 'version').sort((x, y) => (x.m.at < y.m.at ? -1 : x.m.at > y.m.at ? 1 : 0));
    return v.length ? `<p class="jumps"><span>Go to</span>${v.map((x) => `<a href="#ver-${esc(x.ref)}" title="${esc(x.m.name)}">${esc(x.m.name.split(' ')[0])}</a>`).join('')}</p>` : ''; };

  /* ---------- the tree ---------- */
  const kids = (d, id) => d.functions.filter((f) => (f.parent || '') === (id || ''));
  const within = (d, id) => [id].concat(...kids(d, id).map((f) => within(d, f.id)));
  const path = (d, id) => { const f = d.functions.find((x) => x.id === id); return f ? (f.parent ? path(d, f.parent) + ' / ' : '') + f.name : 'Unsorted'; };
  /** Every comment with all the words of q, newest first. Names and frames count too; an earlier text of an edited comment is found as well. */
  function search(threads, q) {
    const words = String(q).toLowerCase().split(/\s+/).filter(Boolean), hits = [];
    if (words.length) threads.forEach((t) => t.items.forEach((m, i) => { if (m.kind !== 'say') return;
      [[m.text, m.edited || m.at, false]].concat(m.was ? [[m.was, m.at, true]] : []).forEach(([text, at, old]) => { const all = (m.who + ' ' + t.frame + ' ' + text).toLowerCase(); if (words.every((w) => all.includes(w))) hits.push({ t, m, text, at, old, ref: t.id + ':' + i }); }); }));
    return hits.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }
  const start = (t) => t.items.map((m) => m.at).sort()[0] || '';

  /** From the top function down to this one. A list shows only leaf(): the parents stand in the breadcrumb above it. */
  const trail = (d, id) => { const f = d.functions.find((x) => x.id === id); return f ? (f.parent ? trail(d, f.parent) : []).concat(f) : []; };
  const leaf = (d, id) => (d.functions.find((x) => x.id === id) || { name: 'Unsorted' }).name;

  /** The threads to share. what: 'all', or { fn }, or { thread }. */
  function pick(d, what) {
    const ids = what && what.fn != null ? within(d, what.fn) : null;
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
<header>${o.icon}<div><b>${esc(d.file)}</b><small>Shared by ${esc(d.me)}, ${esc(day(o.now))}. This is a copy: later comments are not in it.</small></div></header>
<div class="cols"><nav aria-label="Functions">${root && used.has(root) ? `<a href="#f${esc(root)}">${esc(leaf(d, root))}<span>${list(root).length}</span></a>` : ''}${tree(root || '')}${used.has('') ? `<a href="#f0">Unsorted<span>${list('').length}</span></a>` : ''}</nav>
<main>${root ? crumb(root) : ''}<h1>${esc(title)}</h1>${parts.map((id) => `<section id="f${esc(id || '0')}">${id !== root ? `${crumb(id)}<h2>${esc(leaf(d, id))}</h2>` : ''}${jumps(list(id))}${flow(d, list(id), { heads: true })}</section>`).join('')}
</main></div></body></html>
`;
  }

  const api = { esc, flow, jumps, VOTES, votes, cast, state, says, kids, within, path, trail, leaf, pick, search, start, sharePage, initials, people, tone, day };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DTChat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
