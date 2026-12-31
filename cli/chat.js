/**
 * Figma threads as a chat, and the one-file page to share them.
 * Plain functions without Node or browser calls, so the app and the shared file
 * draw exactly the same bubbles. Everything people wrote is escaped here.
 *
 * Data: { file, me, functions: [{ id, name, parent }], threads: [{ id, fn, frame, resolved, items }] }
 * An item: { kind: 'say' | 'note' | 'version', who, at: 'YYYY-MM-DD HH:mm', text, likes, gone, was }
 */
(function (root) {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = (at) => { const [y, m, d] = at.slice(0, 10).split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + MONTHS[m - 1] + ' ' + y; };
  const initials = (who) => String(who || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  /** Everyone but the owner of this copy, in the order they first spoke, so a person keeps their colour. */
  const people = (d) => { const first = {}; d.threads.forEach((t) => t.items.forEach((m) => { if (m.kind === 'say' && m.who !== d.me && !(first['$' + m.who] < m.at)) first['$' + m.who] = m.at; }));
    return Object.keys(first).sort((a, b) => (first[a] + a < first[b] + b ? -1 : 1)).map((k) => k.slice(1)); };
  const tone = (who, all) => Math.max(0, all.indexOf(who)) % 6 + 1;

  const line = (n, cls) => `<p class="mark ${cls || ''}"><span>${n}</span></p>`;

  function bubble(m, before, me, all) {
    const mine = m.who === me, more = before && before.kind === 'say' && before.who === m.who && before.at.slice(0, 10) === m.at.slice(0, 10);
    return `<div class="say${mine ? ' mine' : ''}${more ? ' more' : ''}">${mine ? '' : `<span class="av t${tone(m.who, all)}" aria-hidden="true">${more ? '' : esc(initials(m.who))}</span>`}` +
      `<div class="bub${m.gone ? ' gone' : ''}">${more ? '' : `<b>${esc(m.who)}</b>`}<span class="txt">${esc(m.text)}</span>` +
      (m.was ? `<details><summary>Edited. Show the first text</summary>${esc(m.was)}</details>` : '') +
      `<small>${m.gone ? 'No longer in Figma · ' : ''}${esc(m.at.slice(11))}</small>` +
      (m.likes && m.likes.length ? `<span class="like" title="${esc(m.likes.join(', '))}">👍 ${esc(m.likes.join(', '))}</span>` : '') + '</div></div>';
  }

  /** One thread, as a chat. all: people(d). */
  function chat(t, me, all) {
    let today = '', out = '', before = null;
    t.items.slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).forEach((m) => {
      if (m.at.slice(0, 10) !== today) { today = m.at.slice(0, 10); out += line(esc(day(m.at)), 'day'); before = null; }
      if (m.kind === 'version') out += line(`<b>${esc(m.v)}</b> ${esc(m.text)}`, 'version');
      else if (m.kind === 'note') out += `<div class="note"><b>Decision</b><span class="txt">${esc(m.text)}</span><small>${esc(m.who)} · ${esc(m.at.slice(11))}</small></div>`;
      else out += bubble(m, before, me, all);
      before = m;
    });
    return `<div class="chat">${out}${t.resolved ? line('Resolved in Figma · ' + esc(day(t.resolved) + ', ' + t.resolved.slice(11)), 'done') : ''}</div>`;
  }

  /* ---------- the tree ---------- */
  const kids = (d, id) => d.functions.filter((f) => (f.parent || '') === (id || ''));
  const within = (d, id) => [id].concat(...kids(d, id).map((f) => within(d, f.id)));
  const path = (d, id) => { const f = d.functions.find((x) => x.id === id); return f ? (f.parent ? path(d, f.parent) + ' / ' : '') + f.name : 'Unsorted'; };
  const start = (t) => t.items.map((m) => m.at).sort()[0] || '';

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
    const all = people(d), threads = pick(d, what), used = new Set(threads.map((t) => t.fn || ''));
    const order = []; (function walk(id) { kids(d, id).forEach((f) => { order.push(f.id); walk(f.id); }); })('');
    if (used.has('')) order.push('');
    const parts = order.filter((id) => used.has(id));
    const title = what && what.thread ? path(d, (threads[0] || {}).fn) : what && what.fn != null ? path(d, what.fn) : d.file;
    const list = (id) => threads.filter((t) => (t.fn || '') === id).sort((a, b) => (start(a) < start(b) ? -1 : 1));
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} - DesignTrace</title><style>${o.css}</style></head><body class="shared">
<header>${o.icon}<div><b>${esc(d.file)}</b><small>Shared by ${esc(d.me)}, ${esc(day(o.now))}. This is a copy: later comments are not in it.</small></div></header>
<div class="cols"><nav aria-label="Functions">${parts.map((id) => `<a href="#f${esc(id || '0')}">${esc(path(d, id))}<span>${list(id).length}</span></a>`).join('')}</nav>
<main><h1>${esc(title)}</h1>${parts.map((id) => `<section id="f${esc(id || '0')}">${parts.length > 1 || title !== path(d, id) ? `<h2>${esc(path(d, id))}</h2>` : ''}${list(id).map((t) => `<article><p class="where">${esc(t.frame || 'No frame')}<span class="pill ${t.resolved ? 'ok' : ''}">${t.resolved ? 'Resolved' : 'Open'}</span></p>${chat(t, d.me, all)}</article>`).join('')}</section>`).join('')}
</main></div></body></html>
`;
  }

  const api = { esc, chat, kids, within, path, pick, start, sharePage, initials, people, tone, day };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DTChat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
