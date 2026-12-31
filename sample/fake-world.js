/**
 * A pretend Google (sign-in + the part of the Sheets API DesignTrace uses) and a
 * pretend Figma, for tests. Nothing here talks to the internet. Made-up data only.
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Config } = require('../cli/config.js');
const scenario = require('./scenario.js');

const CLIENT = { installed: { client_id: 'client-id.apps.example', client_secret: 'client-secret', auth_uri: 'https://accounts.example/auth', token_uri: 'https://accounts.example/token' } };
const LINK = 'https://www.figma.com/design/' + scenario.FILE_KEY + '/Checkout-redesign?node-id=0-1';
const colNum = (s) => s.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

/** A pretend Google: token endpoint plus the part of the Sheets API the bot uses. */
function fakeWorld() {
  const w = { books: {}, folders: {}, calls: [], formats: [], requests: [], driveOff: false, figma: scenario.syncs[0].figma, figmaFail: 0, googleFail: 0, tokenFail: null, nextId: 1, codes: {} };
  const json = (status, body) => ({ status, json: async () => body, headers: { get: () => null } });
  const parseRange = (r) => {
    const m = /^(.+)!([A-Z]+)(\d+):([A-Z]+)(\d*)$/.exec(r);
    return { tab: m[1].replace(/^'(.+)'$/, '$1').replace(/''/g, "'"), c0: colNum(m[2]), r0: +m[3], c1: colNum(m[4]), r1: m[5] ? +m[5] : Infinity };
  };
  w.cell = (id, tab, row, col) => (((w.books[id].tabs[tab].cells[row - 1]) || [])[col - 1]);
  w.type = (id, tab, row, col, value) => { const t = w.books[id].tabs[tab]; (t.cells[row - 1] || (t.cells[row - 1] = []))[col - 1] = value; };
  w.rowOf = (id, tab, key) => w.books[id].tabs[tab].cells.findIndex((r) => r && String(r[0]) === key) + 1;
  w.body = (id, tab) => w.books[id].tabs[tab].cells.slice(1).filter((r) => r && r.some((v) => v !== '' && v != null));

  w.fetch = async (url, opts) => {
    opts = opts || {};
    const u = new URL(url);
    const body = opts.body && opts.headers['Content-Type'] === 'application/json' ? JSON.parse(opts.body) : null;
    w.calls.push((opts.method || 'GET') + ' ' + u.host + u.pathname);

    if (u.host === 'api.figma.com') {
      assert.equal(opts.headers['X-Figma-Token'], 'figd_good');
      if (u.pathname === '/v1/me') return json(200, {});
      if (w.figmaFail) return json(w.figmaFail, {});
      if (/\/comments$/.test(u.pathname)) return json(200, { comments: w.figma.comments });
      if (/\/versions$/.test(u.pathname)) return json(200, { versions: w.figma.versions, pagination: {} });
      const nodes = {};
      Object.keys(w.figma.frames).forEach((id) => { nodes[id] = { document: { name: w.figma.frames[id] } }; });
      return json(200, { nodes });
    }
    if (u.host === 'accounts.example') {
      const f = new URLSearchParams(opts.body);
      assert.equal(f.get('client_id'), CLIENT.installed.client_id);
      if (w.tokenFail) return json(400, { error: w.tokenFail });
      if (f.get('grant_type') === 'authorization_code') {
        const sent = w.codes[f.get('code')];
        if (!sent) return json(400, { error: 'invalid_grant' });
        const challenge = require('crypto').createHash('sha256').update(f.get('code_verifier')).digest('base64url');
        if (challenge !== sent.challenge || f.get('redirect_uri') !== sent.redirect) return json(400, { error: 'invalid_grant' });
        return json(200, { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600 });
      }
      if (f.get('refresh_token') !== 'refresh-1') return json(400, { error: 'invalid_grant' });
      return json(200, { access_token: 'access-1', expires_in: 3600 });
    }
    /* Google Sheets */
    assert.equal(opts.headers.Authorization, 'Bearer access-1');
    if (w.googleFail) return json(w.googleFail, { error: { message: 'simulated' } });
    if (u.host === 'www.googleapis.com') {
      /* Google Drive: only folders and sheets this app made, as with the drive.file permission */
      if (w.driveOff) return json(403, { error: { message: 'Google Drive API has not been used in project 1 before or it is disabled.', details: [{ reason: 'SERVICE_DISABLED' }] } });
      const id = u.pathname.replace('/drive/v3/files', '').slice(1);
      if (!id) {
        assert.equal(body.mimeType, 'application/vnd.google-apps.folder');
        const f = { id: 'folder' + w.nextId++, name: body.name, trashed: false };
        w.folders[f.id] = f;
        return json(200, { id: f.id, name: f.name, webViewLink: 'https://drive.google.com/drive/folders/' + f.id });
      }
      const f = w.folders[id] || w.books[id];
      if (!f) return json(404, { error: { message: 'File not found' } });
      if (opts.method === 'PATCH') {
        const gone = (u.searchParams.get('removeParents') || '').split(',');
        f.parents = (f.parents || ['root']).filter((x) => !gone.includes(x)).concat(u.searchParams.get('addParents'));
      }
      return json(200, { id, trashed: !!f.trashed, parents: f.parents || ['root'] });
    }
    const m = /^\/v4\/spreadsheets(?:\/([^/:]+))?(?:\/values)?(?::(\w+))?$/.exec(u.pathname);
    const book = m[1] && w.books[m[1]];
    const meta = (b) => ({ spreadsheetId: b.id, properties: { timeZone: b.timeZone },
      sheets: Object.values(b.tabs).map((t) => ({ properties: { title: t.title, sheetId: t.sheetId, gridProperties: { rowCount: t.rowCount } }, ...(t.groups ? { columnGroups: t.groups } : {}), ...(t.rules ? { conditionalFormats: t.rules } : {}) })) });
    if (!m[1]) {
      const b = { id: 'sheet' + w.nextId++, title: body.properties.title, timeZone: body.properties.timeZone, tabs: {} };
      body.sheets.forEach((s, i) => { b.tabs[s.properties.title] = { title: s.properties.title, sheetId: 100 + i, rowCount: s.properties.gridProperties.rowCount, cells: [] }; });
      w.books[b.id] = b;
      return json(200, meta(b));
    }
    if (!book) return json(404, { error: { message: 'Requested entity was not found.' } });
    if (!m[2]) return json(200, meta(book));
    if (m[2] === 'batchUpdate' && body.requests) {
      const bad = body.requests.findIndex((r) => w.refuse && r[w.refuse]);
      if (bad >= 0) return json(400, { error: { message: 'Invalid requests[' + bad + '].' + w.refuse + ': simulated' } });
      w.requests.push(...body.requests);
      body.requests.forEach((r) => w.formats.push(Object.keys(r)[0] + (r.setBasicFilter ? ':' + r.setBasicFilter.filter.range.sheetId : '')));
      const replies = body.requests.map((r) => {
        if (r.addSheet) {
          const p = r.addSheet.properties;
          book.tabs[p.title] = { title: p.title, sheetId: 500 + Object.keys(book.tabs).length, rowCount: p.gridProperties.rowCount, cells: [] };
          return { addSheet: { properties: { title: p.title, sheetId: book.tabs[p.title].sheetId, gridProperties: { rowCount: p.gridProperties.rowCount } } } };
        }
        if (r.addDimensionGroup) {
          const t = Object.values(book.tabs).find((x) => x.sheetId === r.addDimensionGroup.range.sheetId);
          assert.ok(!t.groups, 'a second group would be stacked on the first');
          t.groups = [r.addDimensionGroup];
        }
        if (r.addConditionalFormatRule) {
          const t = Object.values(book.tabs).find((x) => x.sheetId === r.addConditionalFormatRule.rule.ranges[0].sheetId);
          (t.rules || (t.rules = [])).push(r.addConditionalFormatRule.rule);
        }
        if (r.sortRange) {
          const { range, sortSpecs } = r.sortRange, t = Object.values(book.tabs).find((x) => x.sheetId === range.sheetId);
          const rows = t.cells.slice(range.startRowIndex, range.endRowIndex), c = sortSpecs[0].dimensionIndex;
          rows.sort((x, y) => String(x[c]).toLowerCase() < String(y[c]).toLowerCase() ? -1 : 1);
          t.cells.splice(range.startRowIndex, rows.length, ...rows);
        }
        if (r.appendDimension) Object.values(book.tabs).find((t) => t.sheetId === r.appendDimension.sheetId).rowCount += r.appendDimension.length;
        return {};
      });
      return json(200, { replies });
    }
    if (m[2] === 'batchGet') {
      assert.equal(u.searchParams.get('valueRenderOption'), 'UNFORMATTED_VALUE');
      return json(200, { valueRanges: u.searchParams.getAll('ranges').map((r) => {
        const p = parseRange(r), t = book.tabs[p.tab];
        const rows = t.cells.slice(p.r0 - 1).map((row) => {
          const out = (row || []).slice(p.c0 - 1, p.c1).map((v) => (v == null ? '' : v));
          while (out.length && out[out.length - 1] === '') out.pop();
          return out;
        });
        while (rows.length && !rows[rows.length - 1].length) rows.pop();
        return rows.length ? { range: r, values: rows } : { range: r };
      }) });
    }
    if (m[2] === 'batchClear') {
      body.ranges.forEach((r) => { const p = parseRange(r); book.tabs[p.tab].cells.forEach((row, i) => { if (row && i >= p.r0 - 1) for (let c = p.c0 - 1; c < p.c1; c++) row[c] = ''; }); });
      return json(200, {});
    }
    if (m[2] === 'batchUpdate') {
      assert.equal(body.valueInputOption, 'RAW', 'comment text must never be parsed as a formula');
      for (const d of body.data) {
        const p = parseRange(d.range), t = book.tabs[p.tab];
        if (p.r0 + d.values.length - 1 > t.rowCount) return json(400, { error: { message: 'Range exceeds grid limits' } });
        d.values.forEach((vals, i) => { const row = t.cells[p.r0 - 1 + i] || (t.cells[p.r0 - 1 + i] = []); vals.forEach((v, j) => { row[p.c0 - 1 + j] = v; }); });
      }
      return json(200, {});
    }
    return json(404, { error: { message: 'unknown call' } });
  };
  return w;
}

function freshConfig() { return new Config(fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-home-'))); }

/** A browser, more or less: talks to the real set-up server over real HTTP. */
function browser(setupUrl) {
  const base = new URL(setupUrl), key = base.searchParams.get('k');
  const get = (p, o) => fetch(base.origin + p + (p.includes('?') ? '&' : '?') + 'k=' + key, { redirect: 'manual', ...o });
  const post = async (p, body) => (await get(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  return { base, key, get, post, state: async () => (await get('/api/state')).json() };
}

module.exports = { CLIENT, LINK, fakeWorld, freshConfig, browser };
