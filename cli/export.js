/** All comments of one file as a table for Excel or Google Sheets: one row per recorded text. */
const C = require('./chat.js');

const HEAD = ['Function', 'Version', 'Date', 'Time', 'Frame', 'Who', 'Comment', 'First text', 'Agree', 'Disagree', 'Needs thinking', 'Thread', 'Resolved', 'Link', 'Posted in Figma', 'Recorded', 'Clock warning'];

/** A comment that starts with = + - @ must stay text: a spreadsheet would run it as a formula. */
const cell = (v) => { v = String(v == null ? '' : v); if (/^[\s]*[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

function exportCsv(d) {
  const moment = (at) => C.day(at) + ' ' + at.slice(11);
  const rows = [HEAD], now = new Map(), timeline = [];
  d.threads.forEach((t) => t.items.forEach((m) => {
    const list = m.kind === 'version' ? [m] : C.revisions(m);
    list.forEach((v, i) => timeline.push({ t, m, v, i, old: i < list.length - 1 }));
  }));
  timeline.sort((a, b) => a.v.utc && b.v.utc ? Date.parse(a.v.utc) - Date.parse(b.v.utc) : a.v.at.localeCompare(b.v.at));
  timeline.forEach(({ t, m, v, i, old }) => {
    if (m.kind === 'version') { now.set(t.fn, m.name); return; }
    const votes = Object.fromEntries((old ? [] : C.votes(m)).map((x) => [x.key, x.who.join(', ')]));
    rows.push([t.fn ? C.path(d, t.fn) : '', now.get(t.fn) || '', C.day(v.at), v.at.slice(11), t.frame, m.who, v.text, old ? '' : m.was || '', votes.yes, votes.no, votes.think,
      m.gone ? 'No longer in Figma' : t.resolved ? 'Resolved' : 'Open', t.resolved ? C.day(t.resolved) + ' ' + C.clock(t.resolved) : '', t.link,
      moment(m.at), i ? moment(v.at) : m.observed ? moment(C.local(m.observed)) : '', v.future ? 'Check clock' : '']);
  });
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

module.exports = { exportCsv };
