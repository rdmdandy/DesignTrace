/**
 * DesignTrace - Google Sheet glue (Apps Script only).
 *
 * Everything clever lives in core/core.js. This file only:
 *   - reads the tabs of this spreadsheet
 *   - calls the Figma REST API (no LLM, no MCP, no tokens)
 *   - applies the cell writes that fhPlanSync() returns
 *   - installs the menu and the timed trigger (the "heartbeat")
 *
 * The Figma token is kept in your own user properties: other editors of the
 * sheet cannot read it.
 */


var FH_BOT_HEAD = '#e8eaed';
var FH_USER_HEAD = '#fff2cc';
var FH_USER_CELL = '#fffdf5';
var FH_TINT = '#efeaff';
var FH_INTERVALS = [5, 10, 15, 30, 60];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('DesignTrace')
    .addItem('Set up…', 'fhSetup')
    .addItem('Sync now', 'fhSyncNow')
    .addSeparator()
    .addItem('Grouping (day / week / hour)…', 'fhChooseBucket')
    .addItem('Auto-sync interval…', 'fhChooseInterval')
    .addItem('Refresh the look', 'fhRefreshLook')
    .addItem('Status', 'fhShowStatus')
    .addSeparator()
    .addItem('Disconnect', 'fhDisconnect')
    .addToUi();
}

/* ---------- menu actions ---------- */

function fhSetup() {
  var ui = SpreadsheetApp.getUi();
  var doc = PropertiesService.getDocumentProperties();
  var user = PropertiesService.getUserProperties();

  var a = ui.prompt('DesignTrace - step 1 of 2',
    'Paste the link of the Figma Design file this sheet should record:', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var parsed = fhParseFigmaUrl(a.getResponseText());
  if (parsed.error) { ui.alert(parsed.error); return; }

  var had = !!user.getProperty('fh_token');
  var b = ui.prompt('DesignTrace - step 2 of 2',
    'Paste a Figma personal access token.\n\n' +
    'Create one in Figma: Settings > Security > Personal access tokens.\n' +
    'Scopes: file_comments:read (needed), file_versions:read and file_content:read (optional).\n' +
    'It is stored for your Google account only.' +
    (had ? '\n\nLeave empty to keep the token you saved before.' : ''), ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  var token = b.getResponseText().trim();
  if (!token && !had) { ui.alert('A token is needed to read the comments.'); return; }
  if (token) user.setProperty('fh_token', token);

  doc.setProperty('fh_fileKey', parsed.key);
  doc.deleteProperty('fh_framesOffUntil');
  var res = fhRun_();
  if (res.problem) {
    ui.alert('Could not sync yet', res.problem, ui.ButtonSet.OK);
    return;
  }
  var minutes = Number(doc.getProperty('fh_interval')) || 5;
  doc.setProperty('fh_interval', String(minutes));
  fhInstallTriggers_(minutes);
  ui.alert('Connected',
    res.summary + '.\n\nThis sheet now checks Figma every ' + minutes + ' minutes and every time ' +
    'it is opened, even when your computer is off.\n\nYou do not have to fill in anything. The "Start here" tab says what ' +
    'you can add when a comment matters.',
    ui.ButtonSet.OK);
}

function fhSyncNow() {
  var res = fhRun_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (res.problem) SpreadsheetApp.getUi().alert('Sync problem', res.problem, SpreadsheetApp.getUi().ButtonSet.OK);
  else ss.toast(res.summary, 'DesignTrace', 6);
}

function fhChooseBucket() {
  var ui = SpreadsheetApp.getUi();
  var doc = PropertiesService.getDocumentProperties();
  var r = ui.prompt('Grouping',
    'How should comments be grouped in the Bucket column?\n' +
    'Type one of: day, week, hour, or a block of hours such as 4h.\n' +
    'Now: ' + fhBucketMode(doc.getProperty('fh_bucket')), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  doc.setProperty('fh_bucket', fhBucketMode(r.getResponseText()));
  fhSyncNow();
  var inbox = fhSheet_(SpreadsheetApp.getActiveSpreadsheet(), 'Inbox');
  if (inbox) fhShowBucket_(inbox);
}

function fhChooseInterval() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Auto-sync interval',
    'Check Figma every how many minutes? Type 5, 10, 15, 30 or 60. Type 0 to switch auto-sync off.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var n = Number(r.getResponseText().trim());
  if (n === 0) { fhRemoveTriggers_(); ui.alert('Auto-sync is off. "Sync now" still works.'); return; }
  if (FH_INTERVALS.indexOf(n) < 0) { ui.alert('Please type 5, 10, 15, 30, 60 or 0.'); return; }
  PropertiesService.getDocumentProperties().setProperty('fh_interval', String(n));
  fhInstallTriggers_(n);
  ui.alert('Auto-sync is on: every ' + n + ' minutes, and when the sheet is opened.');
}

/** For a sheet made by an older version: today's widths, colours and drop-downs. Never the text. */
function fhRefreshLook() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Refresh the look', 'Set the widths, colours, hidden columns and drop-downs of this sheet to those of DesignTrace ' +
    FH_VERSION + '? Your own changes to these are replaced. Your text is not touched.', ui.ButtonSet.OK_CANCEL);
  if (r !== ui.Button.OK) return;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  fhEnsureTabs_(ss);
  FH_SCHEMA.forEach(function (spec) {
    var sheet = fhSheet_(ss, spec.name);
    var below = sheet.getMaxRows() - 1;
    fhLook_(sheet, spec);
    /* first take the old arrows off every row, then put them back where there is something */
    fhPickCols_(spec).forEach(function (c) { sheet.getRange(2, c + 1, below, 1).clearDataValidations(); });
    fhLookRows_(ss, sheet, spec, 2, sheet.getLastRow() - 1);
  });
  if (!ss.getSheetByName(FH_START_TAB)) fhStartTab_(ss);
  ss.toast('Done.', 'DesignTrace', 6);
}

function fhShowStatus() {
  var doc = PropertiesService.getDocumentProperties();
  var on = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'fhAutoSync'; });
  SpreadsheetApp.getUi().alert('DesignTrace ' + FH_VERSION,
    'File key: ' + (doc.getProperty('fh_fileKey') || '(not set up)') + '\n' +
    'Grouping: ' + fhBucketMode(doc.getProperty('fh_bucket')) + '\n' +
    'Auto-sync (for your account): ' + (on ? 'on, every ' + (doc.getProperty('fh_interval') || 10) + ' min' : 'off') + '\n' +
    'Last sync: ' + (doc.getProperty('fh_status') || 'never'), SpreadsheetApp.getUi().ButtonSet.OK);
}

function fhDisconnect() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Disconnect', 'Stop syncing and forget your Figma token? The recorded history stays in the sheet.',
    ui.ButtonSet.OK_CANCEL);
  if (r !== ui.Button.OK) return;
  fhRemoveTriggers_();
  PropertiesService.getUserProperties().deleteProperty('fh_token');
  ui.alert('Disconnected.');
}

/* ---------- triggers (the heartbeat) ---------- */

function fhAutoSync() { fhRun_(); }

function fhOpenSync() {
  var res = fhRun_();
  if (!res.problem && res.changed) SpreadsheetApp.getActiveSpreadsheet().toast(res.summary, 'DesignTrace', 8);
}

function fhRemoveTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'fhAutoSync' || fn === 'fhOpenSync') ScriptApp.deleteTrigger(t);
  });
}

function fhInstallTriggers_(minutes) {
  fhRemoveTriggers_();
  var timer = ScriptApp.newTrigger('fhAutoSync').timeBased();
  if (minutes >= 60) timer.everyHours(1).create();
  else timer.everyMinutes(minutes).create();
  ScriptApp.newTrigger('fhOpenSync').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onOpen().create();
}

/* ---------- one sync ---------- */

function fhRun_() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return { problem: '', summary: 'Another sync is running', changed: false };
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var doc = PropertiesService.getDocumentProperties();
    var token = PropertiesService.getUserProperties().getProperty('fh_token');
    var fileKey = doc.getProperty('fh_fileKey');
    var tz = ss.getSpreadsheetTimeZone();
    var now = new Date();

    fhEnsureTabs_(ss);
    var tabs;
    try { tabs = fhReadTabs_(ss); }
    catch (e) {
      doc.setProperty('fh_status', Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm') + ' - PROBLEM: ' + e.message);
      return { problem: e.message, summary: '', changed: false };
    }

    var figma = null, problem = '';
    if (!fileKey) problem = 'Not set up yet. Use DesignTrace > Set up…';
    else if (!token) problem = 'No Figma token saved for your Google account. Use DesignTrace > Set up…';
    else {
      try { figma = fhFetchFigma_(fileKey, token, tabs, doc, now); }
      catch (e) { problem = e.message || String(e); }
    }

    /* Even when Figma cannot be reached, your own edits still rebuild the Timeline. */
    var plan = fhPlanSync({
      tabs: tabs, figma: figma, now: now.toISOString(),
      settings: { fileKey: fileKey, bucket: doc.getProperty('fh_bucket'), parts: fhGasParts_(tz) }
    });
    fhApply_(ss, plan.ops);

    var stamp = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm');
    var status = stamp + ' - ' + (problem ? 'PROBLEM: ' + problem : plan.summary);
    doc.setProperty('fh_status', status);
    fhSheet_(ss, 'Inbox').getRange(1, 3).setNote('DesignTrace - last sync\n' + status);
    return { problem: problem, summary: plan.summary, changed: plan.events.length > 0 };
  } finally {
    lock.releaseLock();
  }
}

function fhGasParts_(tz) {
  return function (date) {
    var p = Utilities.formatDate(date, tz, 'yyyy-MM-dd-HH-mm-EEE').split('-');
    return { y: +p[0], m: +p[1], d: +p[2], h: +p[3] % 24, mi: +p[4], dow: p[5] };
  };
}

/* ---------- Figma REST API ---------- */

function fhFigmaGet_(pathOrUrl, token) {
  var url = pathOrUrl.indexOf('http') === 0 ? pathOrUrl : 'https://api.figma.com' + pathOrUrl;
  var res = UrlFetchApp.fetch(url, { headers: { 'X-Figma-Token': token }, muteHttpExceptions: true });
  var code = res.getResponseCode();
  if (code === 200) return JSON.parse(res.getContentText());
  var err = new Error(
    code === 401 || code === 403 ? 'Figma refused the token. It may have expired, lack the scope, or your account cannot open this file.'
      : code === 404 ? 'Figma cannot find this file. Check the link in Set up.'
        : code === 429 ? 'Figma asked us to slow down (rate limit). The next automatic sync will retry.'
          : 'Figma answered with error ' + code + '. The next automatic sync will retry.');
  err.code = code;
  throw err;
}

function fhFetchFigma_(fileKey, token, tabs, doc, now) {
  var base = '/v1/files/' + encodeURIComponent(fileKey);
  var comments = fhFigmaGet_(base + '/comments', token).comments || [];

  /* Optional extras. They never block the comment sync. */
  var versions = [];
  try {
    var pages = (tabs.Raw || []).length ? 1 : 5;
    var next = base + '/versions';
    while (next && pages-- > 0) {
      var page = fhFigmaGet_(next, token);
      versions = versions.concat(page.versions || []);
      next = page.pagination && page.pagination.next_page;
    }
  } catch (e) { /* no version scope or rate limited: labels stay as they are */ }

  var frames = {};
  var need = fhNeededFrames(tabs, comments).slice(0, 80);
  var offUntil = Number(doc.getProperty('fh_framesOffUntil')) || 0;
  if (need.length && now.getTime() > offUntil) {
    try {
      var got = fhFigmaGet_(base + '/nodes?depth=1&ids=' + encodeURIComponent(need.join(',')), token);
      need.forEach(function (id) {
        var n = got.nodes && got.nodes[id];
        frames[id] = (n && n.document && n.document.name) || '(frame ' + id + ')';
      });
    } catch (e) {
      /* This call has a small monthly allowance on View seats: pause it for a day. */
      doc.setProperty('fh_framesOffUntil', String(now.getTime() + 24 * 3600 * 1000));
    }
  }
  return { comments: comments, versions: versions, frames: frames };
}

/* ---------- reading and writing the spreadsheet ---------- */

function fhTabSpec_(name) {
  return FH_SCHEMA.filter(function (t) { return t.name === name; })[0];
}

function fhEnsureTabs_(ss) {
  var isNew = !fhSheet_(ss, 'Inbox') && !fhSheet_(ss, 'Raw');
  /* create every missing tab first, so the dropdowns can point at each other */
  FH_SCHEMA.forEach(function (spec) {
    if (!fhSheet_(ss, spec.name)) ss.insertSheet(spec.name);
  });
  FH_SCHEMA.forEach(function (spec) {
    var sheet = fhSheet_(ss, spec.name);
    var width = spec.headers.length;
    if (sheet.getRange(1, 1).getDisplayValue() === spec.headers[0]) return;
    if (sheet.getMaxColumns() < width) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());

    sheet.getRange(1, 1, 1, width).setValues([spec.headers]);
    spec.headers.forEach(function (h, i) {
      if (spec.autoCols.indexOf(i) < 0) sheet.getRange(1, i + 1, sheet.getMaxRows(), 1).setNumberFormat('@');
    });
    fhLook_(sheet, spec);
    fhLookRows_(ss, sheet, spec, 2, sheet.getLastRow() - 1);
    if (spec.name === 'Raw' || spec.name === 'Log') {
      sheet.getRange(1, 1).setNote('Written by DesignTrace. Please do not edit this tab.');
    }
  });
  if (isNew) fhStartTab_(ss);
}

/** How a tab looks. Same as lookRequests() in cli/google.js. Never touches what is written in a cell. */
function fhLook_(sheet, spec) {
  var width = spec.headers.length;
  var rows = sheet.getMaxRows();
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, width).setFontWeight('bold').setBackground(FH_BOT_HEAD).setWrap(true);
  sheet.getRange(1, 1, rows, width).setVerticalAlignment('top');
  spec.headers.forEach(function (h, i) {
    if (spec.userCols.indexOf(i) >= 0) sheet.getRange(1, i + 1).setBackground(FH_USER_HEAD);
    if (spec.wide.indexOf(i) >= 0) sheet.getRange(1, i + 1, rows, 1).setWrap(true);
    sheet.setColumnWidth(i + 1, spec.widths[i]);
  });
  Object.keys(spec.notes || {}).forEach(function (c) { sheet.getRange(1, Number(c) + 1).setNote(spec.notes[c]); });
  spec.hideCols.forEach(function (c) { if (c !== 1) sheet.hideColumns(c + 1); });
  if (spec.name === 'Inbox') fhShowBucket_(sheet);
  if (spec.foldCols && !sheet.getColumnGroupDepth(spec.foldCols[0] + 1)) {
    sheet.getRange(1, spec.foldCols[0] + 1, 1, spec.foldCols[1] - spec.foldCols[0] + 1).shiftColumnGroupDepth(1);
    sheet.getColumnGroup(spec.foldCols[0] + 1, 1).collapse();
  }
  /* the tree: a big function stands out from its parts. A person's own colour rules are left alone. */
  if ((spec.name === 'Timeline' || spec.name === 'Functions') && rows > 1 && !sheet.getConditionalFormatRules().length) {
    var rule = SpreadsheetApp.newConditionalFormatRule().setBold(true);
    rule = spec.name === 'Timeline'
      ? rule.whenFormulaSatisfied('=$D2="Function"').setBackground(FH_TINT).setRanges([sheet.getRange(2, 1, rows - 1, width)])
      : rule.whenTextDoesNotContain('/').setRanges([sheet.getRange(2, 1, rows - 1, 1)]);
    sheet.setConditionalFormatRules([rule.build()]);
  }
}

/** The Bucket column is only worth seeing when it says something else than the date. */
function fhShowBucket_(inbox) {
  if (fhBucketMode(PropertiesService.getDocumentProperties().getProperty('fh_bucket')) === 'day') inbox.hideColumns(2);
  else inbox.showColumns(2);
}

/** Columns with a drop-down. */
function fhPickCols_(spec) {
  return Object.keys(spec.lists || {}).map(Number).concat(spec.name === 'Inbox' ? [5] : []);
}

/** Drop-downs and the light yellow, only on rows that hold something. */
function fhLookRows_(ss, sheet, spec, first, count) {
  if (count < 1) return;
  fhPickCols_(spec).forEach(function (c) {
    var rule = SpreadsheetApp.newDataValidation();
    rule = spec.lists && spec.lists[c] ? rule.requireValueInList(spec.lists[c], true)
      : rule.requireValueInRange(fhSheet_(ss, 'Functions').getRange('A2:A'), true);
    sheet.getRange(first, c + 1, count, 1).setDataValidation(rule.setAllowInvalid(true).build());
  });
  if (spec.name === 'Inbox') spec.userCols.forEach(function (c) { sheet.getRange(first, c + 1, count, 1).setBackground(FH_USER_CELL); });
}

/** The "Start here" tab: help text only. The sync never reads it. */
function fhStartTab_(ss) {
  var sheet = ss.insertSheet(FH_START_TAB, 0);
  sheet.getRange(1, 1, FH_START.length, 3).setValues(FH_START.map(function (r) { return [r[1], r[2], r[3] || '']; })).setVerticalAlignment('middle');
  sheet.setColumnWidth(1, 56);
  sheet.setColumnWidth(2, 250);
  sheet.setColumnWidth(3, 620);
  sheet.setHiddenGridlines(true);
  FH_START.forEach(function (r, i) {
    var kind = r[0], big = kind === 'tree' && r[2].indexOf('/') < 0;
    var chip = kind === 'user' || (kind === 'tab' && r[2] === 'Inbox') ? FH_USER_HEAD : kind === 'bot' ? FH_BOT_HEAD : null;
    var bold = big || kind === 'title' || kind === 'head' || kind === 'exhead' || kind === 'tab';
    sheet.getRange(i + 1, 2).setFontSize(kind === 'title' ? 24 : kind === 'head' ? 15 : kind === 'lead' ? 13 : 11).setFontWeight(bold ? 'bold' : 'normal');
    sheet.getRange(i + 1, 1).setFontWeight('bold').setHorizontalAlignment('center');
    if (chip) sheet.getRange(i + 1, 1).setBackground(chip);
    if (kind === 'exhead') sheet.getRange(i + 1, 3).setFontWeight('bold');
    if (kind === 'ex') sheet.getRange(i + 1, 3).setBackground(FH_USER_HEAD);
    if (kind === 'tree') sheet.getRange(i + 1, 2, 1, 2).setBackground(FH_TINT);
    if (kind === 'tab') sheet.getRange(i + 1, 3).setWrap(true);
  });
}

/** A tab by its DesignTrace name, also when a person renamed it: then it is known by its header row. */
function fhSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (sheet) return sheet;
  var spec = fhTabSpec_(name);
  return ss.getSheets().filter(function (s) {
    var n = Math.min(spec.headers.length, s.getMaxColumns());
    return !FH_SCHEMA.some(function (t) { return t.name === s.getName(); }) && fhIsTab(spec, s.getRange(1, 1, 1, n).getDisplayValues()[0]);
  })[0] || null;
}

/** Body rows (no header) of every tab. Bot tabs are read as text, user tabs keep real dates. */
function fhReadTabs_(ss) {
  var tabs = {};
  FH_SCHEMA.forEach(function (spec) {
    var sheet = fhSheet_(ss, spec.name);
    var last = sheet.getLastRow();
    var moved = fhMovedColumn(spec, sheet.getRange(1, 1, 1, spec.headers.length).getDisplayValues()[0]);
    if (moved) throw new Error(moved);
    if (last < 2) { tabs[spec.name] = []; return; }
    var range = sheet.getRange(2, 1, last - 1, spec.headers.length);
    tabs[spec.name] = spec.autoCols.length ? range.getValues() : range.getDisplayValues();
  });
  return tabs;
}

/** Text that Sheets would read as a formula or strip gets an invisible prefix. */
function fhSafe_(v) {
  if (typeof v !== 'string') return v;
  var c = v.charAt(0);
  return (c === '=' || c === '+' || c === "'") ? FH_ZWSP + v : v;
}

function fhWrite_(sheet, spec, row, col, values) {
  if (!values.length) return;
  var width = values[0].length;
  var need = row + values.length - 1;
  if (need > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), need - sheet.getMaxRows());
  var safe = values.map(function (r) { return r.map(fhSafe_); });
  /* keep bot cells as plain text so "1.0" stays "1.0" and ids keep their digits */
  var from = -1;
  for (var c = 0; c <= width; c++) {
    var text = c < width && spec.autoCols.indexOf(col - 1 + c) < 0;
    if (text && from < 0) from = c;
    if (!text && from >= 0) {
      sheet.getRange(row, col + from, values.length, c - from).setNumberFormat('@');
      from = -1;
    }
  }
  sheet.getRange(row, col, values.length, width).setValues(safe);
}

function fhApply_(ss, ops) {
  var appendAt = {}, had = {};
  ops.forEach(function (op) { if (had[op.tab] == null) had[op.tab] = fhSheet_(ss, op.tab).getLastRow(); });
  ops.forEach(function (op) {
    var sheet = fhSheet_(ss, op.tab);
    var spec = fhTabSpec_(op.tab);
    if (op.op === 'set') {
      fhWrite_(sheet, spec, op.row, op.col, op.values);
    } else if (op.op === 'append') {
      var start = appendAt[op.tab] || sheet.getLastRow() + 1;
      fhWrite_(sheet, spec, start, 1, op.rows);
      appendAt[op.tab] = start + op.rows.length;
    } else if (op.op === 'replace') {
      /* new rows first, then clear only what is left over below them */
      var last = sheet.getLastRow();
      fhWrite_(sheet, spec, 2, 1, op.rows);
      var keep = op.rows.length + 1;
      if (last > keep) sheet.getRange(keep + 1, 1, last - keep, spec.headers.length).clearContent();
    } else if (op.op === 'sort' && sheet.getLastRow() > 2) {
      /* whole rows, so what people typed beside them moves along */
      sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getMaxColumns()).sort(1);
    }
  });
  /* rows that are new get their drop-downs */
  Object.keys(had).forEach(function (tab) {
    var sheet = fhSheet_(ss, tab), first = Math.max(2, had[tab] + 1);
    fhLookRows_(ss, sheet, fhTabSpec_(tab), first, sheet.getLastRow() - first + 1);
  });
}
