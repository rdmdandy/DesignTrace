/**
 * Google sign-in and Google Sheets access for the terminal bot. No dependencies.
 *
 * Privacy by design:
 *   - You bring your own Google OAuth client (docs/GOOGLE-SETUP.md). There is
 *     no DesignTrace server and no shared DesignTrace app at Google.
 *   - The only permission asked for is drive.file: the bot can see and edit
 *     the sheets it created itself, and nothing else in your Drive.
 *   - Tokens stay in ~/.designtrace on your computer.
 */
const crypto = require('crypto');
const { FH_SCHEMA, FH_START, FH_START_TAB } = require('../core/core.js');
const { BRAND } = require('./theme.js');

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const BOT_HEAD = { red: 0.91, green: 0.92, blue: 0.93 };
const USER_HEAD = { red: 1, green: 0.95, blue: 0.8 }, USER_CELL = { red: 1, green: 0.985, blue: 0.93 };
const rgb = (hex) => ({ red: parseInt(hex.slice(1, 3), 16) / 255, green: parseInt(hex.slice(3, 5), 16) / 255, blue: parseInt(hex.slice(5, 7), 16) / 255 });

/* ---------- sign-in ---------- */

/** Accepts the JSON file Google gives you for a "Desktop app" OAuth client. */
function parseClient(json) {
  const c = json && (json.installed || json.web);
  if (!c || !c.client_id) {
    throw new Error('This is not a Google OAuth client file. It should start with {"installed":{"client_id": ...');
  }
  return {
    id: c.client_id, secret: c.client_secret || '',
    authUri: c.auth_uri || 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUri: c.token_uri || 'https://oauth2.googleapis.com/token'
  };
}

function newLogin() {
  const verifier = crypto.randomBytes(48).toString('base64url');
  return {
    verifier, state: crypto.randomBytes(16).toString('hex'),
    challenge: crypto.createHash('sha256').update(verifier).digest('base64url')
  };
}

function authUrl(client, redirectUri, login) {
  const q = new URLSearchParams({
    client_id: client.id, redirect_uri: redirectUri, response_type: 'code', scope: SCOPE,
    access_type: 'offline', prompt: 'consent', state: login.state,
    code_challenge: login.challenge, code_challenge_method: 'S256'
  });
  return client.authUri + '?' + q;
}

async function tokenRequest(fetchImpl, client, fields) {
  const res = await fetchImpl(client.tokenUri, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...fields }).toString()
  });
  const body = await res.json().catch(() => ({}));
  if (res.status !== 200) {
    const err = new Error(body.error === 'invalid_grant'
      ? 'Your Google sign-in has expired or was removed. Run set-up again and sign in to Google.'
      : 'Google sign-in failed (' + (body.error_description || body.error || res.status) + ').');
    err.reauth = body.error === 'invalid_grant';
    throw err;
  }
  return body;
}

function exchangeCode(fetchImpl, client, code, redirectUri, login) {
  return tokenRequest(fetchImpl, client, {
    grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: login.verifier
  });
}

class GoogleAuth {
  constructor({ client, refreshToken, fetchImpl }) {
    this.client = client; this.refreshToken = refreshToken; this.fetchImpl = fetchImpl || fetch;
    this.access = ''; this.until = 0;
  }
  async token() {
    if (this.access && Date.now() < this.until) return this.access;
    const t = await tokenRequest(this.fetchImpl, this.client, { grant_type: 'refresh_token', refresh_token: this.refreshToken });
    this.access = t.access_token;
    this.until = Date.now() + Math.max(60, (t.expires_in || 3600) - 120) * 1000;
    return this.access;
  }
}

/* ---------- a Google Sheet that behaves like the workbook the core expects ---------- */

const colLetter = (n) => { let s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const a1 = (tab, row, col, h, w) => `${/ /.test(tab) ? "'" + tab + "'" : tab}!${colLetter(col)}${row}:${colLetter(col + w - 1)}${row + h - 1}`;

/** Sheets stores a typed date as a day count in the sheet's own time zone. */
function serialToLocal(serial) {
  const d = new Date(Math.round((serial - 25569) * 1440) * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

const rangeOf = (sheetId, r0, r1, c0, c1) => ({ sheetId, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c0, endColumnIndex: c1 });
const cellLook = (range, format, fields) => ({ repeatCell: { range, cell: { userEnteredFormat: format }, fields: 'userEnteredFormat(' + fields + ')' } });
const columns = (sheetId, from, to, properties, fields) => ({ updateDimensionProperties: { range: { sheetId, dimension: 'COLUMNS', startIndex: from, endIndex: to }, properties, fields } });

/**
 * How a tab looks: header colours and notes, widths, hidden and folded columns.
 * Never touches what is written in a cell. Safe to send again ("Refresh the look").
 *   bucket   the Group column stays hidden while comments are grouped by day (Created says it already)
 *   folded   true when the tab already has a folded group, so a second one is not stacked on it
 */
function lookRequests(spec, sheetId, { bucket, folded } = {}) {
  const width = spec.headers.length;
  const out = [
    { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } },
    cellLook(rangeOf(sheetId, 0, undefined, 0, width), { verticalAlignment: 'TOP' }, 'verticalAlignment'),
    cellLook(rangeOf(sheetId, 0, 1, 0, width), { textFormat: { bold: true }, backgroundColor: BOT_HEAD, wrapStrategy: 'WRAP' }, 'textFormat,backgroundColor,wrapStrategy')
  ];
  spec.headers.forEach((h, i) => {
    if (spec.userCols.includes(i)) out.push(cellLook(rangeOf(sheetId, 0, 1, i, i + 1), { backgroundColor: USER_HEAD }, 'backgroundColor'));
    if (spec.wide.includes(i)) out.push(cellLook(rangeOf(sheetId, 0, undefined, i, i + 1), { wrapStrategy: 'WRAP' }, 'wrapStrategy'));
    out.push(columns(sheetId, i, i + 1, { pixelSize: spec.widths[i] }, 'pixelSize'));
  });
  Object.keys(spec.notes || {}).forEach((c) => out.push({ repeatCell: { range: rangeOf(sheetId, 0, 1, +c, +c + 1), cell: { note: spec.notes[c] }, fields: 'note' } }));
  spec.hideCols.forEach((c) => out.push(columns(sheetId, c, c + 1, { hiddenByUser: c !== 1 || (bucket || 'day') === 'day' }, 'hiddenByUser')));
  if (spec.foldCols && !folded) {
    const range = { sheetId, dimension: 'COLUMNS', startIndex: spec.foldCols[0], endIndex: spec.foldCols[1] + 1 };
    out.push({ addDimensionGroup: { range } }, { updateDimensionGroup: { dimensionGroup: { range, depth: 1, collapsed: true }, fields: 'collapsed' } });
  }
  return out;
}

/** Drop-downs and the light yellow, only on rows that hold something: no arrows down an empty sheet. */
function rowRequests(spec, sheetId, first, count) {
  const out = [];
  const pick = (col, condition) => out.push({ setDataValidation: { range: rangeOf(sheetId, first - 1, first - 1 + count, col, col + 1), rule: { condition, strict: false, showCustomUi: true } } });
  if (spec.name === 'Inbox') {
    pick(5, { type: 'ONE_OF_RANGE', values: [{ userEnteredValue: '=Functions!A2:A' }] });
    spec.userCols.forEach((c) => out.push(cellLook(rangeOf(sheetId, first - 1, first - 1 + count, c, c + 1), { backgroundColor: USER_CELL }, 'backgroundColor')));
  }
  Object.keys(spec.lists || {}).forEach((c) => pick(+c, { type: 'ONE_OF_LIST', values: spec.lists[c].map((v) => ({ userEnteredValue: v })) }));
  return out;
}

/** A new tab: its look, plus what is only ever set once. */
function formatRequests(spec, sheetId, opts) {
  const out = lookRequests(spec, sheetId, opts);
  /* plain text keeps "1.0", ids and comment text exactly as written */
  spec.headers.forEach((h, i) => { if (!spec.autoCols.includes(i)) out.push(cellLook(rangeOf(sheetId, 1, undefined, i, i + 1), { numberFormat: { type: 'TEXT' } }, 'numberFormat')); });
  /* filter buttons on the header row: after months of comments, pick one function, one week or "Open" in two clicks */
  if (spec.name === 'Inbox' || spec.name === 'Timeline') out.push({ setBasicFilter: { filter: { range: rangeOf(sheetId, 0, undefined, 0, spec.headers.length) } } });
  /* Raw and Log are DesignTrace's own record: Google asks 'are you sure?' before a person edits them.
     A warning only, so nobody is locked out and DesignTrace itself is never stopped. */
  if (spec.name === 'Raw' || spec.name === 'Log') {
    out.push({ addProtectedRange: { protectedRange: { range: { sheetId }, warningOnly: true,
      description: 'Written by DesignTrace. Changes here are overwritten or can confuse the next sync.' } } });
  }
  return out;
}

/** The "Start here" tab: help text only. */
function startRequests(sheetId) {
  const out = [
    { updateSheetProperties: { properties: { sheetId, gridProperties: { hideGridlines: true } }, fields: 'gridProperties.hideGridlines' } },
    columns(sheetId, 0, 1, { pixelSize: 56 }, 'pixelSize'), columns(sheetId, 1, 2, { pixelSize: 720 }, 'pixelSize')
  ];
  const marks = [rgb(BRAND.pink), rgb(BRAND.yellow), rgb(BRAND.cyan)];
  FH_START.forEach(([kind, mark], i) => {
    const size = { title: 24, lead: 13, step: 13, head: 14 }[kind] || 11;
    out.push(cellLook(rangeOf(sheetId, i, i + 1, 1, 2), { textFormat: { fontSize: size, bold: ['title', 'step', 'head'].includes(kind), foregroundColor: rgb(BRAND.ink) }, wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE' }, 'textFormat,wrapStrategy,verticalAlignment'));
    const chip = kind === 'step' ? marks[+mark - 1] : kind === 'user' ? USER_HEAD : kind === 'bot' ? BOT_HEAD : null;
    if (chip) out.push(cellLook(rangeOf(sheetId, i, i + 1, 0, 1), { backgroundColor: chip, horizontalAlignment: 'CENTER', verticalAlignment: 'MIDDLE', textFormat: { bold: true, fontSize: 13, foregroundColor: rgb(BRAND.ink) } }, 'backgroundColor,horizontalAlignment,verticalAlignment,textFormat'));
  });
  return out;
}

/* ---------- Google Drive: one folder for the sheets (still only files DesignTrace made) ---------- */

const DRIVE = 'https://www.googleapis.com/drive/v3/files';

async function drive({ auth, fetchImpl }, method, pathAndQuery, body) {
  const res = await (fetchImpl || fetch)(DRIVE + pathAndQuery, {
    method, headers: { Authorization: 'Bearer ' + await auth.token(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 200) return json;
  const said = (json.error && json.error.message) || '';
  const off = res.status === 403 && /SERVICE_DISABLED|accessNotConfigured|has not been used in project|is disabled/.test(JSON.stringify(json));
  const err = new Error(off ? 'The Google Drive API is not switched on for your Google client yet. Open the page, press Enable, wait a minute and try again.'
    : res.status === 404 ? 'Google cannot find that folder or sheet any more.'
      : res.status === 429 ? 'Google asked us to slow down. Try again in a minute.'
        : 'Google Drive refused this (' + (said || 'error ' + res.status) + ').');
  err.status = res.status;
  if (off) err.link = 'https://console.cloud.google.com/apis/library/drive.googleapis.com' + (projectOf(auth.client) ? '?project=' + projectOf(auth.client) : '');
  throw err;
}

/** The Google project a client belongs to: the digits its id starts with. */
const projectOf = (client) => (/^(\d{5,})-/.exec((client && client.id) || '') || [])[1] || '';

async function createFolder(ctx, name) {
  const f = await drive(ctx, 'POST', '?fields=id,name,webViewLink', { name, mimeType: 'application/vnd.google-apps.folder' });
  return { id: f.id, name: f.name || name, url: f.webViewLink || 'https://drive.google.com/drive/folders/' + f.id };
}

/** Puts a sheet DesignTrace made into the folder. Its link, content and id stay the same. */
async function moveToFolder(ctx, sheetId, folderId) {
  const folder = await drive(ctx, 'GET', '/' + folderId + '?fields=id,trashed&supportsAllDrives=true');
  if (folder.trashed) { const e = new Error('The folder is in the Google Drive bin. Take it out, or make a new one.'); e.status = 404; throw e; }
  const now = (await drive(ctx, 'GET', '/' + sheetId + '?fields=parents&supportsAllDrives=true')).parents || [];
  if (now.includes(folderId)) return;
  const q = new URLSearchParams({ addParents: folderId, supportsAllDrives: 'true', fields: 'id,parents' });
  if (now.length) q.set('removeParents', now.join(','));
  await drive(ctx, 'PATCH', '/' + sheetId + '?' + q, {});
}

class SheetBook {
  constructor({ id, auth, fetchImpl }) {
    this.id = id; this.auth = auth; this.fetchImpl = fetchImpl || fetch;
    this.timeZone = 'UTC'; this.meta = {}; this.rows = {};
  }

  get url() { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; }

  async call(method, pathAndQuery, body) {
    const res = await this.fetchImpl(SHEETS + pathAndQuery, {
      method, headers: { Authorization: 'Bearer ' + await this.auth.token(), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (res.status !== 200) {
      const err = new Error(
        res.status === 404 ? 'Google cannot find this sheet. Was it deleted or moved to the bin?'
          : res.status === 403 ? 'Google refused access to this sheet (' + ((json.error && json.error.message) || 'forbidden') + ').'
            : res.status === 429 ? 'Google asked us to slow down. The next sync will retry.'
              : 'Google Sheets answered with error ' + res.status + ((json.error && json.error.message) ? ': ' + json.error.message : '') + '.');
      err.status = res.status;
      throw err;
    }
    return json;
  }

  /** Make a new spreadsheet in the signed-in person's Drive, with "Start here" and all six tabs. */
  static async create({ title, timeZone, auth, fetchImpl, bucket }) {
    const book = new SheetBook({ id: '', auth, fetchImpl });
    const made = await book.call('POST', '', {
      properties: { title, timeZone },
      sheets: [{ properties: { title: FH_START_TAB, gridProperties: { rowCount: 40, columnCount: 2 } } }].concat(FH_SCHEMA.map((spec) => ({
        properties: { title: spec.name, gridProperties: { rowCount: 1000, columnCount: spec.headers.length, frozenRowCount: 1 } }
      })))
    });
    book.id = made.spreadsheetId;
    book.remember(made);
    await book.dress(FH_SCHEMA, { bucket });
    await book.welcome();
    return book;
  }

  remember(sheet) {
    if (sheet.properties && sheet.properties.timeZone) this.timeZone = sheet.properties.timeZone;
    (sheet.sheets || []).forEach((s) => {
      const p = s.properties;
      this.meta[p.title] = { sheetId: p.sheetId, rowCount: (p.gridProperties || {}).rowCount || 1000 };
    });
  }

  /** Headers and formatting for tabs that were just created. */
  async dress(specs, opts) {
    if (!specs.length) return;
    await this.call('POST', '/' + this.id + '/values:batchUpdate', {
      valueInputOption: 'RAW',
      data: specs.map((spec) => ({ range: a1(spec.name, 1, 1, 1, spec.headers.length), values: [spec.headers] }))
    });
    const requests = [];
    specs.forEach((spec) => formatRequests(spec, this.meta[spec.name].sheetId, opts).forEach((r) => requests.push(r)));
    await this.call('POST', '/' + this.id + ':batchUpdate', { requests });
  }

  /** Fills the "Start here" tab, which must exist. */
  async welcome() {
    await this.call('POST', '/' + this.id + '/values:batchUpdate', {
      valueInputOption: 'RAW', data: [{ range: a1(FH_START_TAB, 1, 1, FH_START.length, 2), values: FH_START.map((r) => [r[1], r[2]]) }]
    });
    await this.call('POST', '/' + this.id + ':batchUpdate', { requests: startRequests(this.meta[FH_START_TAB].sheetId) });
  }

  /**
   * "Refresh the look": brings a sheet made by an older version up to today's look.
   * Widths, colours, hidden and folded columns, drop-downs. Never a value, a filter or a protection.
   */
  async refreshLook(bucket) {
    await this.open();
    await this.read();
    const groups = {};
    ((await this.call('GET', '/' + this.id + '?fields=sheets(properties(title,sheetId),columnGroups)')).sheets || [])
      .forEach((s) => { groups[s.properties.title] = !!(s.columnGroups || []).length; });
    const requests = [];
    FH_SCHEMA.forEach((spec) => {
      const id = this.meta[spec.name].sheetId;
      requests.push(...lookRequests(spec, id, { bucket, folded: groups[spec.name] }));
      const lists = Object.keys(spec.lists || {}).map(Number).concat(spec.name === 'Inbox' ? [5] : []);
      lists.forEach((c) => requests.push({ setDataValidation: { range: rangeOf(id, 1, undefined, c, c + 1) } }));   // no rule: takes the old arrows away
      if (lists.length && this.rows[spec.name]) requests.push(...rowRequests(spec, id, 2, this.rows[spec.name]));
    });
    await this.call('POST', '/' + this.id + ':batchUpdate', { requests });
    if (!this.meta[FH_START_TAB]) {
      const res = await this.call('POST', '/' + this.id + ':batchUpdate', { requests: [{ addSheet: { properties: { title: FH_START_TAB, index: 0, gridProperties: { rowCount: 40, columnCount: 2 } } } }] });
      this.remember({ sheets: (res.replies || []).map((r) => r.addSheet) });
      await this.welcome();
    }
  }

  /** The Group column is only worth seeing when it says something else than the date. */
  async showBucket(bucket) {
    await this.open();
    await this.call('POST', '/' + this.id + ':batchUpdate', { requests: [columns(this.meta.Inbox.sheetId, 1, 2, { hiddenByUser: bucket === 'day' }, 'hiddenByUser')] });
  }

  /** Read the sheet's time zone and tab list; put back any tab someone deleted. */
  async open() {
    this.remember(await this.call('GET', '/' + this.id + '?fields=properties.timeZone,sheets.properties'));
    const missing = FH_SCHEMA.filter((spec) => !this.meta[spec.name]);
    if (missing.length) {
      const res = await this.call('POST', '/' + this.id + ':batchUpdate', {
        requests: missing.map((spec) => ({ addSheet: { properties: { title: spec.name, gridProperties: { rowCount: 1000, columnCount: spec.headers.length } } } }))
      });
      this.remember({ sheets: (res.replies || []).map((r) => r.addSheet) });
      await this.dress(missing);
    }
  }

  async read() {
    const q = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER', majorDimension: 'ROWS' });
    FH_SCHEMA.forEach((spec) => q.append('ranges', `${spec.name}!A2:${colLetter(spec.headers.length)}`));
    const res = await this.call('GET', '/' + this.id + '/values:batchGet?' + q);
    const tabs = {};
    FH_SCHEMA.forEach((spec, i) => {
      const values = ((res.valueRanges || [])[i] || {}).values || [];
      this.rows[spec.name] = values.length;
      tabs[spec.name] = values.map((row) => spec.headers.map((h, c) => {
        const v = row[c] == null ? '' : row[c];
        return typeof v === 'number' && spec.autoCols.includes(c) ? serialToLocal(v) : v;
      }));
    });
    return tabs;
  }

  async apply(ops) {
    if (!ops.length) return;
    const data = [], clears = [], needRows = {}, had = { ...this.rows };
    const put = (tab, row, col, values) => {
      if (!values.length) return;
      needRows[tab] = Math.max(needRows[tab] || 0, row + values.length - 1);
      for (let i = 0; i < values.length; i += 2000) {
        const part = values.slice(i, i + 2000).map((r) => r.map((v) => (v == null ? '' : v)));
        data.push({ range: a1(tab, row + i, col, part.length, part[0].length), values: part });
      }
    };
    ops.forEach((op) => {
      const width = FH_SCHEMA.find((s) => s.name === op.tab).headers.length;
      if (op.op === 'set') put(op.tab, op.row, op.col, op.values);
      else if (op.op === 'append') {
        put(op.tab, this.rows[op.tab] + 2, 1, op.rows);
        this.rows[op.tab] += op.rows.length;
      } else if (op.op === 'replace') {
        /* new rows first, then clear only what is left over below them: never an empty tab in between */
        put(op.tab, 2, 1, op.rows);
        if (this.rows[op.tab] > op.rows.length) clears.push(`${op.tab}!A${op.rows.length + 2}:${colLetter(width)}`);
        this.rows[op.tab] = op.rows.length;
      }
    });
    const grow = Object.keys(needRows).filter((tab) => needRows[tab] > this.meta[tab].rowCount).map((tab) => {
      const length = needRows[tab] - this.meta[tab].rowCount + 200;
      this.meta[tab].rowCount += length;
      return { appendDimension: { sheetId: this.meta[tab].sheetId, dimension: 'ROWS', length } };
    });
    /* new rows get their drop-downs before their text: if this fails, nothing was written and the next sync does both */
    const looks = [];
    FH_SCHEMA.forEach((spec) => {
      const more = this.rows[spec.name] - had[spec.name];
      if ((spec.lists || spec.name === 'Inbox') && more > 0) looks.push(...rowRequests(spec, this.meta[spec.name].sheetId, had[spec.name] + 2, more));
    });
    if (grow.length || looks.length) await this.call('POST', '/' + this.id + ':batchUpdate', { requests: grow.concat(looks) });
    /* RAW: text is stored exactly as given, so a comment can never become a formula.
       Written in the order the core gave: Log first, Raw last. */
    for (let i = 0; i < data.length; i += 20) {
      await this.call('POST', '/' + this.id + '/values:batchUpdate', { valueInputOption: 'RAW', data: data.slice(i, i + 20) });
    }
    if (clears.length) await this.call('POST', '/' + this.id + '/values:batchClear', { ranges: clears });
  }
}

module.exports = { SCOPE, parseClient, projectOf, newLogin, authUrl, exchangeCode, GoogleAuth, SheetBook, serialToLocal, createFolder, moveToFolder };
