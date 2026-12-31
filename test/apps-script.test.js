/**
 * Runs the real google-sheet/Code.gs inside a pretend Google Sheet.
 *
 * The pretend sheet is deliberately unfriendly: it turns "=..." into formulas,
 * eats leading apostrophes, and converts number- and date-looking text in
 * cells that are not plain text. If the script survives this, the row maths,
 * the append positions, the triggers and the text guards are right.
 *
 * It cannot prove how the real Google Sheets behaves. That needs one manual
 * run on a real sheet (see CONTRIBUTING.md, "Manual check on a real sheet").
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const scenario = require('../sample/scenario.js');

const chain = (extra) => new Proxy(extra || {}, {
  get: (t, k) => (k in t ? t[k] : () => chain(extra))
});

function makeWorld() {
  const world = { sheets: [], writes: 0, formulas: 0, fetches: [], triggers: [], prompts: [], alerts: [], toasts: [],
    docProps: {}, userProps: {}, respond: null };

  const store = (v, fmt) => {
    if (typeof v !== 'string') return v;
    if (v.startsWith("'")) return v.slice(1);
    if (v.startsWith('=') || v.startsWith('+')) { world.formulas++; return '#FORMULA!'; }
    if (fmt === '@') return v;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    const m = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?$/.exec(v);
    if (m) return new Date(m[1] + 'T' + (m[2] || '00:00') + ':00Z');
    return v;
  };
  const show = (v) => (v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ') : v == null ? '' : String(v));

  class Sheet {
    constructor(name) { this.name = name; this.cells = []; this.formats = []; this.maxRows = 100; this.maxCols = 5; this.note = ''; this.hidden = new Set(); this.group = 0; this.rules = {}; }
    getMaxRows() { return this.maxRows; }
    getMaxColumns() { return this.maxCols; }
    insertRowsAfter(_, n) { this.maxRows += n; }
    insertColumnsAfter(_, n) { this.maxCols += n; }
    setFrozenRows() {}
    setColumnWidth(c, w) { if (!(w > 0)) throw new Error('Bad width'); }
    setHiddenGridlines() {}
    getName() { return this.name; }
    getConditionalFormatRules() { return this.colours || []; }
    setConditionalFormatRules(r) { this.colours = r; }
    hideColumns(c) { this.hidden.add(c); }
    showColumns(c) { this.hidden.delete(c); }
    getColumnGroupDepth() { return this.group; }
    getColumnGroup() { if (!this.group) throw new Error('There is no column group'); return { collapse: () => { this.folded = true; } }; }
    getLastRow() {
      for (let r = this.cells.length; r > 0; r--) {
        if ((this.cells[r - 1] || []).some((v) => v !== '' && v != null)) return r;
      }
      return 0;
    }
    getRange(a, b, c, d) {
      let row = a, col = b, rows = c || 1, cols = d || 1;
      if (typeof a === 'string') {
        const m = /^([A-Z])(\d+):([A-Z])(\d*)$/.exec(a);
        row = +m[2]; col = m[1].charCodeAt(0) - 64; cols = m[3].charCodeAt(0) - 64 - col + 1;
        rows = m[4] ? +m[4] - row + 1 : this.maxRows - row + 1;
      }
      const sheet = this;
      if (row < 1 || col < 1 || rows < 1 || cols < 1) throw new Error(`Bad range ${row},${col},${rows},${cols} on ${this.name}`);
      if (row + rows - 1 > this.maxRows) throw new Error(`Range is outside the sheet (${this.name} row ${row + rows - 1} > ${this.maxRows})`);
      if (col + cols - 1 > this.maxCols) throw new Error(`Range is outside the sheet (${this.name} col ${col + cols - 1} > ${this.maxCols})`);
      const each = (fn) => {
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) fn(row - 1 + i, col - 1 + j, i, j);
      };
      const get = (r, c2) => { const v = (sheet.cells[r] || [])[c2]; return v == null ? '' : v; };
      const range = {
        setValues(values) {
          if (values.length !== rows || values.some((r) => r.length !== cols)) throw new Error('setValues size does not match the range');
          world.writes++;
          each((r, c2, i, j) => {
            (sheet.cells[r] || (sheet.cells[r] = []))[c2] = store(values[i][j], (sheet.formats[r] || [])[c2]);
          });
          return self;
        },
        getValues() { const out = []; each((r, c2, i) => { (out[i] || (out[i] = [])).push(get(r, c2)); }); return out; },
        getDisplayValues() { const out = []; each((r, c2, i) => { (out[i] || (out[i] = [])).push(show(get(r, c2))); }); return out; },
        getDisplayValue() { return show(get(row - 1, col - 1)); },
        setNumberFormat(f) { each((r, c2) => { (sheet.formats[r] || (sheet.formats[r] = []))[c2] = f; }); return self; },
        sort(c) { const part = sheet.cells.slice(row - 1, row - 1 + rows); part.sort((x, y) => (show(x[c - 1]).toLowerCase() < show(y[c - 1]).toLowerCase() ? -1 : 1)); sheet.cells.splice(row - 1, part.length, ...part); return self; },
        clearContent() { each((r, c2) => { if (sheet.cells[r]) sheet.cells[r][c2] = ''; }); return self; },
        setNote(n) { sheet.note = n; (sheet.notes || (sheet.notes = {}))[row + ',' + col] = n; return self; },
        shiftColumnGroupDepth(n) { sheet.group += n; return self; },
        setDataValidation() { each((r, c2) => { sheet.rules[(r + 1) + ',' + (c2 + 1)] = true; }); return self; },
        clearDataValidations() { each((r, c2) => { delete sheet.rules[(r + 1) + ',' + (c2 + 1)]; }); return self; }
      };
      const self = chain(range);
      return self;
    }
    /* test helpers */
    body() { return this.cells.slice(1).map((r) => r.map(show)); }
    type(rowKey, col, value) {
      const r = this.cells.findIndex((x, i) => i > 0 && show(x[0]) === rowKey || i > 0 && show(x[1]) === rowKey);
      if (r < 0) throw new Error('no row ' + rowKey + ' in ' + this.name);
      this.cells[r][col] = store(value, (this.formats[r] || [])[col]);
    }
  }

  const ss = {
    getSheetByName: (n) => world.sheets.find((s) => s.name === n) || null,
    insertSheet: (n, at) => { const s = new Sheet(n); world.sheets.splice(at == null ? world.sheets.length : at, 0, s); return s; },
    getSheets: () => world.sheets.slice(),
    getSpreadsheetTimeZone: () => 'UTC',
    toast: (m) => world.toasts.push(m)
  };
  const ui = {
    ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', CANCEL: 'CANCEL' },
    createMenu: () => chain(),
    prompt: () => { const text = world.prompts.shift(); return { getSelectedButton: () => (text == null ? 'CANCEL' : 'OK'), getResponseText: () => text }; },
    alert: (...a) => { world.alerts.push(a.join(' | ')); return 'OK'; }
  };
  const props = (bag) => ({
    getProperty: (k) => (k in bag ? bag[k] : null), setProperty: (k, v) => { bag[k] = String(v); }, deleteProperty: (k) => { delete bag[k]; }
  });
  const trigger = (fn) => {
    const t = { fn, getHandlerFunction: () => fn };
    const b = { timeBased: () => b, everyMinutes: (n) => { t.every = n; return b; }, everyHours: (n) => { t.every = n * 60; return b; },
      forSpreadsheet: () => b, onOpen: () => { t.every = 'open'; return b; }, create: () => { world.triggers.push(t); return t; } };
    return b;
  };
  const context = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ui, newDataValidation: () => chain(), newConditionalFormatRule: () => chain() },
    PropertiesService: { getDocumentProperties: () => props(world.docProps), getUserProperties: () => props(world.userProps) },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    ScriptApp: {
      getProjectTriggers: () => world.triggers.slice(), newTrigger: trigger,
      deleteTrigger: (t) => { world.triggers = world.triggers.filter((x) => x !== t); }
    },
    Utilities: {
      formatDate: (date, tz, pattern) => {
        const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(date)
          .reduce((o, x) => { o[x.type] = x.value; return o; }, {});
        return pattern.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
          .replace('HH', p.hour).replace('mm', p.minute).replace('EEE', p.weekday);
      }
    },
    UrlFetchApp: {
      fetch: (url, opts) => {
        world.fetches.push({ url, token: opts.headers['X-Figma-Token'] });
        const r = world.respond(url);
        return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body || {}) };
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'google-sheet', 'Code.gs'), 'utf8'), context);
  world.run = (name) => vm.runInContext(name + '()', context);
  world.tab = (n) => ss.getSheetByName(n);
  world.serve = (figma, fail) => {
    world.respond = (url) => {
      const kind = /\/comments/.test(url) ? 'comments' : /\/versions/.test(url) ? 'versions' : 'nodes';
      if (fail && fail[kind]) return { code: fail[kind] };
      if (kind === 'comments') return { code: 200, body: { comments: figma.comments } };
      if (kind === 'versions') return { code: 200, body: { versions: figma.versions, pagination: {} } };
      const nodes = {};
      decodeURIComponent(/ids=([^&]+)/.exec(url)[1]).split(',').forEach((id) => {
        nodes[id] = figma.frames[id] ? { document: { name: figma.frames[id] } } : null;
      });
      return { code: 200, body: { nodes } };
    };
  };
  return world;
}

const LINK = 'https://www.figma.com/design/' + scenario.FILE_KEY + '/Checkout?node-id=0-1';

function setUp() {
  const w = makeWorld();
  w.serve(scenario.syncs[0].figma);
  w.prompts = [LINK, 'figd_test_token'];
  w.run('fhSetup');
  return w;
}

test('set up: tabs, first import, heartbeat', () => {
  const w = setUp();
  assert.deepEqual(w.sheets.map((s) => s.name), ['Start here', 'Inbox', 'Functions', 'Versions', 'Timeline', 'Log', 'Raw']);
  assert.equal(w.tab('Inbox').body().length, 4);
  assert.equal(w.tab('Inbox').cells[0][5], 'Function');
  assert.deepEqual(w.triggers.map((t) => t.fn + ':' + t.every), ['fhAutoSync:5', 'fhOpenSync:open']);
  assert.match(w.alerts[0], /Connected/);
  assert.equal(w.userProps.fh_token, 'figd_test_token');
  assert.ok(!JSON.stringify(w.docProps).includes('figd_test_token'), 'the token is not stored where other editors can read it');
  assert.ok(w.fetches.every((f) => f.url.startsWith('https://api.figma.com/v1/files/' + scenario.FILE_KEY)));
  assert.equal(w.tab('Inbox').body()[0][13], 'Card form', 'frame names were looked up');
  assert.match(w.tab('Inbox').notes['1,3'], /4 new comments/);
});

test('a quiet heartbeat makes one Figma call for comments and writes no cells', () => {
  const w = setUp();
  w.run('fhAutoSync');
  const before = w.writes;
  w.fetches.length = 0;
  w.run('fhAutoSync');
  assert.equal(w.writes, before, 'no cell writes');
  assert.deepEqual(w.fetches.map((f) => /\/(comments|versions|nodes)/.exec(f.url)[1]), ['comments', 'versions']);
});

test('the designer files in the sheet, Figma changes, the 5pm sync merges both', () => {
  const w = setUp();
  w.tab('Inbox').type('1001', 5, 'Checkout / Payment / Card form');
  w.tab('Inbox').type('1001', 6, 'v1');
  w.tab('Inbox').type('1004', 5, 'Checkout / Payment / Promo code');
  w.serve(scenario.syncs[1].figma);
  w.run('fhAutoSync');
  const inbox = w.tab('Inbox').body();
  assert.equal(inbox.length, 5);
  const amy = inbox.find((r) => r[0] === '1001');
  assert.equal(amy[5], 'Checkout / Payment / Card form');
  assert.equal(amy[9], 'Resolved 2026-03-04 16:35');
  assert.equal(amy[12], 'Amy, Ben');
  assert.equal(inbox.find((r) => r[0] === '1008')[5], 'Checkout / Payment / Card form', 'pre-filled from the frame');
  assert.deepEqual(w.tab('Functions').body().map((r) => r[0]),
    ['Checkout', 'Checkout / Payment', 'Checkout / Payment / Card form', 'Checkout / Payment / Promo code']);
  assert.ok(w.tab('Timeline').body().some((r) => r[3] === 'Reply' && /Moved CVV/.test(r[5])));
  assert.equal(w.tab('Log').body().filter((r) => r[3] === 'Edited').length, 1);

  w.tab('Inbox').type('1001', 7, 'v2');
  w.run('fhSyncNow');
  w.tab('Versions').type('v2', 3, 'CVV moved beside expiry');
  w.tab('Versions').type('v2', 2, '2026-03-04 16:40');
  w.run('fhSyncNow');
  const v2 = w.tab('Timeline').body().find((r) => r[3] === 'Version' && r[1] === 'v2');
  assert.match(v2[5], /CVV moved beside expiry/);
  assert.equal(v2[2], '2026-03-04 16:40', 'a date typed by a person (stored as a real date) is read correctly');

  const before = w.writes;
  w.run('fhAutoSync');
  assert.equal(w.writes, before, 'settled: nothing more to write');
});

test('Figma problems never damage the sheet', () => {
  const w = setUp();
  const snapshot = JSON.stringify(w.tab('Raw').body());
  for (const code of [401, 403, 404, 429, 500]) {
    w.serve(scenario.syncs[0].figma, { comments: code });
    w.run('fhAutoSync');
    assert.equal(JSON.stringify(w.tab('Raw').body()), snapshot);
    assert.equal(w.tab('Inbox').body().length, 4);
    assert.match(w.docProps.fh_status, /PROBLEM/);
  }
  assert.match(w.tab('Inbox').notes['1,3'], /PROBLEM/);
  w.serve(scenario.syncs[1].figma);
  w.run('fhAutoSync');
  assert.equal(w.tab('Inbox').body().length, 5, 'it catches up by itself when Figma is back');
  assert.doesNotMatch(w.docProps.fh_status, /PROBLEM/);
});

test('optional calls failing (versions, frame names) do not block comments', () => {
  const w = makeWorld();
  w.serve(scenario.syncs[0].figma, { versions: 403, nodes: 429 });
  w.prompts = [LINK, 'figd_test_token'];
  w.run('fhSetup');
  assert.equal(w.tab('Inbox').body().length, 4);
  assert.ok(Number(w.docProps.fh_framesOffUntil) > Date.now(), 'frame lookups pause for a day after a refusal');
  w.fetches.length = 0;
  w.run('fhAutoSync');
  assert.ok(!w.fetches.some((f) => /\/nodes/.test(f.url)), 'and are not retried on every heartbeat');
});

test('hostile comment text cannot become a formula or look edited', () => {
  const w = makeWorld();
  const texts = ['=HYPERLINK("http://evil.example","click")', '+1 from me', "'Save' is unclear", '00123', '1.0', '2026-01-01', 'TRUE'];
  const comments = texts.map((message, i) => ({ id: String(700 + i), parent_id: '', user: { handle: '=evil()' },
    created_at: `2026-03-04T10:0${i}:00Z`, resolved_at: null, message, client_meta: null, reactions: [] }));
  w.serve({ comments, versions: [], frames: {} });
  w.prompts = [LINK, 'figd_test_token'];
  w.run('fhSetup');
  w.run('fhAutoSync');
  w.run('fhAutoSync');
  assert.equal(w.formulas, 0, 'nothing was stored as a formula');
  assert.deepEqual(w.tab('Inbox').body().map((r) => r[4].replace(/\u200B/g, '')), texts);
  assert.equal(w.tab('Log').body().filter((r) => r[3] === 'Edited').length, 0);
});

test('more rows than the sheet has: it grows instead of failing', () => {
  const w = makeWorld();
  const comments = [];
  for (let i = 0; i < 450; i++) {
    comments.push({ id: String(3000 + i), parent_id: '', user: { handle: 'Amy' }, created_at: new Date(Date.UTC(2026, 2, 4, 10, 0, i)).toISOString(),
      resolved_at: null, message: 'Comment ' + i, client_meta: null, reactions: [] });
  }
  w.serve({ comments, versions: [], frames: {} });
  w.prompts = [LINK, 'figd_test_token'];
  w.run('fhSetup');
  assert.equal(w.tab('Inbox').body().length, 450);
  assert.equal(w.tab('Raw').body().length, 450);
});

test('menu: grouping, interval, disconnect, cancelled set-up', () => {
  const w = setUp();
  w.prompts = ['week'];
  w.run('fhChooseBucket');
  assert.equal(w.tab('Inbox').body()[0][1], '2026-W10');
  w.prompts = ['30'];
  w.run('fhChooseInterval');
  assert.deepEqual(w.triggers.map((t) => t.every), [30, 'open']);
  w.prompts = ['7'];
  w.run('fhChooseInterval');
  assert.deepEqual(w.triggers.map((t) => t.every), [30, 'open'], 'an invalid interval changes nothing');
  w.run('fhDisconnect');
  assert.equal(w.triggers.length, 0);
  assert.equal(w.userProps.fh_token, undefined);
  assert.equal(w.tab('Inbox').body().length, 4, 'history stays');
  w.run('fhSyncNow');
  assert.match(w.alerts[w.alerts.length - 1], /No Figma token/);

  const fresh = makeWorld();
  fresh.prompts = ['https://www.figma.com/board/AbC/FigJam'];
  fresh.run('fhSetup');
  assert.match(fresh.alerts[0], /Only Figma Design/);
  assert.equal(fresh.sheets.length, 0, 'nothing is created when set-up is refused');
});

test('the look: hidden and folded columns, lists only on filled rows, and a refresh that never touches text', () => {
  const w = setUp(), inbox = w.tab('Inbox');
  const lists = () => Object.keys(inbox.rules).filter((k) => k.endsWith(',6')).map((k) => +k.split(',')[0]);
  assert.deepEqual([...inbox.hidden], [1, 2], 'the id and, while grouping by day, the Bucket column');
  assert.ok(inbox.folded);
  assert.deepEqual(lists(), [2, 3, 4, 5]);
  assert.equal(w.tab('Start here').cells[0][1], 'You don\'t have to fill in anything');

  w.serve(scenario.syncs[1].figma);
  w.run('fhAutoSync');
  assert.deepEqual(lists(), [2, 3, 4, 5, 6], 'a new comment gets its list');

  /* a sheet from an older version: arrows on every row, nothing folded, no Start here */
  for (let r = 2; r <= 100; r++) inbox.rules[r + ',6'] = true;
  inbox.group = 0; inbox.hidden.clear();
  w.sheets.splice(0, 1);
  const before = JSON.stringify(w.sheets.map((s) => s.cells));
  w.run('fhRefreshLook');
  assert.deepEqual(lists(), [2, 3, 4, 5, 6]);
  assert.deepEqual([[...inbox.hidden], inbox.group], [[1, 2], 1]);
  assert.equal(w.sheets[0].name, 'Start here');
  assert.equal(JSON.stringify(w.sheets.slice(1).map((s) => s.cells)), before);
  w.run('fhRefreshLook');
  assert.equal(inbox.group, 1, 'pressing it twice does not fold twice');
  assert.equal(w.sheets.length, 7);

  w.prompts = ['week'];
  w.run('fhChooseBucket');
  assert.deepEqual([...inbox.hidden], [1], 'the Bucket column shows when it says more than the date');
});

test('tabs may be renamed; a moved column stops the sync before anything is written', () => {
  const w = setUp(), inbox = w.tab('Inbox');
  inbox.type('1001', 5, 'Shop / Pay');
  inbox.type('1004', 5, 'Shop / Codes');
  w.run('fhAutoSync');
  assert.deepEqual(w.tab('Functions').body().map((r) => r[0]), ['Shop', 'Shop / Codes', 'Shop / Pay']);
  inbox.type('1002', 5, 'Shop / Cards');
  w.run('fhAutoSync');
  assert.deepEqual(w.tab('Functions').body().map((r) => r[0]), ['Shop', 'Shop / Cards', 'Shop / Codes', 'Shop / Pay'], 'a later one goes to its place in the tree');

  inbox.name = 'Feedback of the team';
  w.tab('Functions').name = 'Product map';
  w.serve(scenario.syncs[1].figma);
  w.run('fhAutoSync');
  assert.equal(w.sheets.length, 7, 'no second Inbox');
  assert.equal(inbox.body().length, 5);

  const before = JSON.stringify(w.sheets.map((s) => s.cells));
  inbox.cells.forEach((r) => r.splice(5, 0, ''));
  const shifted = JSON.stringify(w.sheets.map((s) => s.cells));
  w.run('fhAutoSync');
  assert.match(w.docProps.fh_status, /A column was added, moved or deleted in the tab "Inbox"/);
  assert.equal(JSON.stringify(w.sheets.map((s) => s.cells)), shifted);
  inbox.cells.forEach((r) => r.splice(5, 1));
  w.run('fhAutoSync');
  assert.equal(JSON.stringify(w.sheets.map((s) => s.cells)), before, 'put back: it goes on as if nothing happened');
  assert.doesNotMatch(w.docProps.fh_status, /PROBLEM/);
});
