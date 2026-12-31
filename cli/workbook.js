/**
 * A workbook that lives in memory or in one JSON file. It behaves like the
 * Google Sheet does for the core: tabs of rows, plus set / append / replace / sort.
 * Used by the terminal runner, the demo and the tests.
 */
const fs = require('fs');
const path = require('path');
const { FH_SCHEMA, fhComparePaths } = require('../core/core.js');

class Workbook {
  constructor(tabs) {
    this.tabs = {};
    FH_SCHEMA.forEach((spec) => { this.tabs[spec.name] = (tabs && tabs[spec.name]) || []; });
  }

  static load(file) {
    if (!fs.existsSync(file)) return new Workbook();
    return new Workbook(JSON.parse(fs.readFileSync(file, 'utf8')).tabs);
  }

  /** Write to a temp file first, so a crash or power cut cannot leave half a file. */
  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ tabs: this.tabs }));
    fs.renameSync(tmp, file);
  }

  /** What the core reads: a copy, so a plan can never change the workbook by accident. */
  read() {
    return JSON.parse(JSON.stringify(this.tabs));
  }

  apply(ops) {
    ops.forEach((op) => {
      const rows = this.tabs[op.tab];
      const width = FH_SCHEMA.find((s) => s.name === op.tab).headers.length;
      const pad = (r) => { const x = r.slice(); while (x.length < width) x.push(''); return x; };
      if (op.op === 'append') op.rows.forEach((r) => rows.push(pad(r)));
      else if (op.op === 'sort') rows.sort((a, b) => fhComparePaths(a[0], b[0]));
      else if (op.op === 'replace') this.tabs[op.tab] = op.rows.map(pad);
      else if (op.op === 'set') {
        op.values.forEach((vals, i) => {
          const at = op.row - 2 + i;
          while (rows.length <= at) rows.push(pad([]));
          rows[at] = pad(rows[at]);
          vals.forEach((v, j) => { rows[at][op.col - 1 + j] = v; });
        });
      }
    });
  }

  /** Fill in user columns the way a person would in the sheet. Used by the demo and tests. */
  edit(tab, keyCol, key, changes) {
    const row = this.tabs[tab].find((r) => String(r[keyCol]) === String(key));
    if (!row) throw new Error('No row with ' + key + ' in ' + tab);
    Object.keys(changes).forEach((col) => { row[col] = changes[col]; });
  }

  csv(tab) {
    const spec = FH_SCHEMA.find((s) => s.name === tab);
    const cell = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // spreadsheet apps must not run comment text as a formula
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [spec.headers].concat(this.tabs[tab]).map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }

  exportCsv(dir) {
    fs.mkdirSync(dir, { recursive: true });
    FH_SCHEMA.forEach((spec) => fs.writeFileSync(path.join(dir, spec.name + '.csv'), '\ufeff' + this.csv(spec.name)));
  }
}

module.exports = { Workbook };
