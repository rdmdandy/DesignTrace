/** All comments of one file as a table for Excel or Google Sheets: one row per comment. */
const C = require('./chat.js');

const HEAD = ['Function', 'Version', 'Date', 'Time', 'Frame', 'Who', 'Comment', 'First text', 'Agree', 'Disagree', 'Needs thinking', 'Thread', 'Resolved', 'Link'];

/** A comment that starts with = + - @ must stay text: a spreadsheet would run it as a formula. */
const cell = (v) => { v = String(v == null ? '' : v); if (/^[\s]*[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

function exportCsv(d) {
  const rows = [HEAD], now = {};
  d.threads.slice().sort((a, b) => (C.start(a) < C.start(b) ? -1 : 1)).forEach((t) => {
    t.items.forEach((m) => {
      if (m.kind === 'version') { now[t.fn] = m.name; return; }
      const v = Object.fromEntries(C.votes(m).map((x) => [x.key, x.who.join(', ')]));
      rows.push([t.fn ? C.path(d, t.fn) : '', now[t.fn] || '', C.day(m.at), C.clock(m.at), t.frame, m.who, m.text, m.was || '', v.yes, v.no, v.think,
        m.gone ? 'No longer in Figma' : t.resolved ? 'Resolved' : 'Open', t.resolved ? C.day(t.resolved) + ' ' + C.clock(t.resolved) : '', t.link]);
    });
  });
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

module.exports = { exportCsv };
