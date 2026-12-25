#!/usr/bin/env node
/**
 * See the whole idea in 10 seconds, with made-up data. No Figma, no Google, no token.
 *
 *   node cli/demo.js
 *
 * Replays three syncs of a design review and prints the Inbox and the Timeline.
 * The same tabs are also written to demo-output/ as CSV files.
 */
const path = require('path');
const { fhPlanSync } = require('../core/core.js');
const { Workbook } = require('./workbook.js');
const scenario = require('../sample/scenario.js');

function table(rows, cols, widths) {
  return rows.map((r) => cols.map((c, i) => {
    const s = String(r[c] == null ? '' : r[c]).replace(/\s+/g, ' ');
    return (s.length > widths[i] ? s.slice(0, widths[i] - 1) + '…' : s).padEnd(widths[i]);
  }).join('  ').trimEnd()).join('\n');
}

const wb = new Workbook();
scenario.syncs.forEach((sync, i) => {
  const plan = fhPlanSync({ tabs: wb.read(), figma: sync.figma, settings: scenario.settings, now: sync.now });
  wb.apply(plan.ops);
  console.log(`\nSync ${i + 1} at ${sync.now.slice(0, 16).replace('T', ' ')} UTC: ${plan.summary}`);
  scenario.filing[i](wb, () => wb.apply(fhPlanSync({ tabs: wb.read(), figma: null, settings: scenario.settings, now: sync.now }).ops));
});
/* one more pass so the designer's last edits reach the Timeline */
const last = scenario.syncs[scenario.syncs.length - 1];
wb.apply(fhPlanSync({ tabs: wb.read(), figma: last.figma, settings: scenario.settings, now: last.now }).ops);

console.log('\n=== INBOX (one row per comment thread) ===');
console.log(table([['', 'Bucket', '', 'Author', 'Comment', 'Function', 'Abt', 'Led', '', 'Figma status', 'Re']].concat(wb.tabs.Inbox),
  [1, 3, 4, 5, 6, 7, 9, 10], [15, 6, 34, 31, 4, 4, 26, 3]));

console.log('\n=== TIMELINE (what you present from) ===');
let fn = '';
wb.tabs.Timeline.forEach((r) => {
  if (r[3] === 'Function') {
    fn = r[0];
    console.log('\n' + fn + (r[5] ? '   [' + r[5] + ']' : ''));
    return;
  }
  const extra = [r[6], r[7] ? 'about ' + r[7] : '', r[8] ? 'led to ' + r[8] : '', r[9] ? 'agreed: ' + r[9] : '']
    .filter(Boolean).join(' | ');
  console.log('  ' + String(r[1]).padEnd(4) + String(r[2]).padEnd(18) + String(r[3]).padEnd(10) +
    (r[4] ? r[4] + ': ' : '') + String(r[5]).replace(/\s+/g, ' ') + (extra ? '   (' + extra + ')' : ''));
});

const out = path.join(__dirname, '..', 'demo-output');
wb.exportCsv(out);
console.log('\nAll six tabs were written as CSV to ' + out);
