/**
 * DesignTrace - core logic.
 *
 * Pure functions only: no network, no files, no Google or Node APIs.
 * The same file runs unchanged in Node (tests, terminal runner) and inside
 * Google Apps Script (it is copied into google-sheet/Code.gs by scripts/build.js).
 *
 * The whole product is one function:
 *
 *   fhPlanSync({ tabs, figma, settings, now })  ->  { ops, events, summary }
 *
 * "tabs" is what the workbook looks like right now (rows without the header),
 * "figma" is what the Figma REST API just returned, and "ops" is the list of
 * cell writes that bring the workbook up to date. Every runtime (Google Sheet,
 * local JSON file, ...) only has to read tabs and apply ops.
 *
 * Style rules so it keeps working in Apps Script: no import/export, every
 * top-level name starts with fh/FH, no optional chaining.
 */

var FH_VERSION = '0.4.0';

/* Column layout of every tab. Positions are fixed: do not reorder.
   widths, hideCols, foldCols and notes are only looks: both routes apply them when they make a tab,
   and again when the person asks for "Refresh the look". */
var FH_SCHEMA = [
  {
    name: 'Inbox',
    headers: ['Thread ID', 'Bucket', 'Created', 'Author', 'Comment',
      'Function', 'About version', 'Led to version', 'Decision / note',
      'Figma status', 'Replies', 'Latest reply', 'Agreed by', 'Frame',
      'Figma version (inferred)', 'Last activity', 'Latest change', 'Link',
      'Area', 'Action'],
    userCols: [5, 6, 7, 8, 18, 19],
    autoCols: [],
    wide: [4, 8, 11],
    widths: [100, 110, 130, 110, 320, 190, 80, 80, 260, 130, 70, 260, 120, 120, 130, 130, 170, 80, 110, 140],
    hideCols: [0, 1],
    /* Frame ... Latest change: folded away behind the [+] above the columns */
    foldCols: [13, 16],
    notes: {
      5: 'Optional. Which part of the product is this about?\n\nCheckout\nCheckout / Card form\nCheckout / Promo code\n\nA slash makes a level. Type it once, then pick it from the list. The Functions tab builds the tree at the next sync.',
      6: 'Optional. The version people were looking at, for example v1.',
      7: 'Optional. If this comment changed the design, the version it led to, for example v2.',
      8: 'Optional. What you decided and why, in a few words.',
      18: 'Optional label. Pick one or type your own.',
      19: 'Optional label. Pick one or type your own.'
    },
    /* optional labels for slicing a long project; type anything else if these do not fit */
    lists: {
      18: ['UI', 'UX', 'Product', 'Business', 'Engineering'],
      19: ['Direct patch', 'Question', 'Proposed solution', 'Decision required', 'Follow-up', 'No action']
    }
  },
  {
    name: 'Functions',
    headers: ['Function', 'Focus / Side', 'Added', 'Removed', 'Note',
      'Current version', 'Threads', 'Open', 'Last activity'],
    userCols: [0, 1, 2, 3, 4],
    autoCols: [2, 3],
    wide: [0, 4],
    widths: [240, 90, 110, 110, 280, 90, 80, 70, 130],
    hideCols: [],
    notes: {
      0: 'Builds itself from the Function column of Inbox. "Checkout / Card form" is a part of "Checkout". You can also add your own at the bottom.',
      6: 'Comments filed under exactly this function. Its parts have their own rows.'
    },
    lists: { 1: ['Focus', 'Side'] }
  },
  {
    name: 'Versions',
    headers: ['Function', 'Version', 'Date', 'What changed', 'Figma version',
      'Caused by', 'Agreed by'],
    userCols: [0, 1, 2, 3, 4],
    autoCols: [2],
    wide: [0, 3, 5],
    widths: [240, 80, 110, 320, 160, 320, 130],
    hideCols: [],
    notes: { 3: 'Optional. One line about what is different in this version.' }
  },
  {
    name: 'Timeline',
    headers: ['Function', 'Version', 'When', 'Type', 'Who', 'What', 'Status',
      'About', 'Led to', 'Agreed by', 'Link'],
    userCols: [],
    autoCols: [],
    wide: [0, 5],
    widths: [240, 80, 130, 100, 110, 360, 130, 80, 80, 130, 80],
    hideCols: []
  },
  {
    name: 'Log',
    headers: ['#', 'Seen at', 'Happened at', 'Event', 'Thread ID', 'Comment ID',
      'Who', 'Detail', 'Before'],
    userCols: [],
    autoCols: [],
    wide: [7, 8],
    widths: [60, 130, 130, 130, 100, 100, 110, 320, 320],
    hideCols: []
  },
  {
    name: 'Raw',
    headers: ['Comment ID', 'Thread ID', 'Author', 'Message', 'Created (UTC)',
      'Resolved (UTC)', 'Reactions', 'Node ID', 'Frame', 'Order #', 'State',
      'First seen (UTC)', 'Last changed (UTC)'],
    userCols: [],
    autoCols: [],
    wide: [3],
    widths: [100, 100, 110, 320, 150, 150, 120, 90, 120, 70, 90, 150, 150],
    hideCols: []
  }
];

/* The first tab of a new sheet. Plain help text: the sync never reads or writes it.
   Each row: [kind, mark, text, second text]. Kinds: title, lead, head, note, tab, ex, exhead, tree, step, user, bot. */
var FH_START_TAB = 'Start here';
var FH_START = [
  ['title', '', 'You don\'t have to fill in anything'],
  ['lead', '', 'Every Figma comment, reply and resolve lands in the Inbox tab by itself.'],
  ['note', '', ''],
  ['head', '', 'The tabs at the bottom are all made for you'],
  ['tab', 'You', 'Inbox', 'Every comment, one row each. The only tab you need to type in, and only when a comment matters.'],
  ['tab', '', 'Functions', 'The parts of your product, big to small, with the number of comments. Builds itself from what you type in Inbox.'],
  ['tab', '', 'Versions', 'v1, v2, v3 of each function, and which comment caused it. Builds itself too. You can add what changed.'],
  ['tab', '', 'Timeline', 'The story of each function: version, comment, next version. Open this one to answer "why?"'],
  ['tab', '', 'Log', 'The full history. Please leave Log and Raw alone.'],
  ['note', '', ''],
  ['head', '', 'Sort comments by function: use a slash to make a level'],
  ['exhead', '', 'A comment in Inbox', 'What you type in its yellow Function column'],
  ['ex', '1', 'I cannot find the CVV field', 'Checkout / Card form'],
  ['ex', '2', 'Can we show the card logos?', 'Checkout / Card form'],
  ['ex', '3', 'Do we still need promo codes?', 'Checkout / Promo code'],
  ['note', '', 'After the next sync, the Functions tab shows this:'],
  ['tree', '', 'Checkout', 'the big part, added for you'],
  ['tree', '', 'Checkout / Card form', '2 comments'],
  ['tree', '', 'Checkout / Promo code', '1 comment'],
  ['note', '', 'Next time, pick the name from the list. A new comment on the same frame gets its Function by itself.'],
  ['note', '', 'To rename a function, change it in Inbox, Functions and Versions.'],
  ['note', '', ''],
  ['head', '', 'When a comment changed the design'],
  ['note', '', 'In Inbox, type v1 under "About version" and v2 under "Led to version". Timeline then shows v1, the comment, v2.'],
  ['note', '', ''],
  ['head', '', 'Can I change the tabs?'],
  ['note', '', 'Yes. Move, rename, colour or hide them, and add tabs of your own.'],
  ['note', '', 'Only do not add, move or delete columns inside these tabs. DesignTrace would stop and ask you to undo it.'],
  ['note', '', ''],
  ['head', '', 'Colours'],
  ['user', '', 'Yellow: yours, optional'],
  ['bot', '', 'Grey: filled in for you'],
  ['note', '', ''],
  ['head', '', 'Typed something, or a new comment is not here yet?'],
  ['note', '', 'DesignTrace looks every few minutes. To see it now, press Sync now in DesignTrace.']
];

/** Is this the header row of that tab? Finds a tab again after a person renamed it. */
function fhIsTab(spec, row) {
  var names = (row || []).map(function (v) { return fhStr(v).trim(); });
  var same = spec.headers.filter(function (h) { return names.indexOf(h) >= 0; }).length;
  return same >= spec.headers.length * 0.7;
}

/**
 * Column positions are fixed, so a column that was added, moved or deleted would put notes
 * in the wrong place. Says what to undo, or '' when all is well. Other header names are fine.
 */
function fhMovedColumn(spec, row) {
  var names = (row || []).map(function (v) { return fhStr(v).trim(); });
  for (var i = 0; i < spec.headers.length; i++) {
    var at = names.indexOf(spec.headers[i]);
    if (at >= 0 && at !== i && names[i] !== spec.headers[i]) {
      return 'A column was added, moved or deleted in the tab "' + spec.name + '" of the sheet: "' + spec.headers[i] +
        '" should be column ' + (i + 1) + ' and is now column ' + (at + 1) + '. Undo that in the sheet (Edit > Undo, or move it back). ' +
        'Until then nothing is written, so nothing gets mixed up.';
    }
  }
  return '';
}

var FH_AGREE_EMOJI = [':+1:', ':thumbsup:', ':white_check_mark:', ':heavy_check_mark:',
  ':ok_hand:', ':100:', '👍', '✅'];
var FH_AGREE_WORDS = /^\s*(agree|agreed|\+1|lgtm|approved|sounds good|looks good)\b/i;
var FH_MAX_CELL = 40000;
var FH_ZWSP = '\u200B';

/* ---------- small helpers ---------- */

function fhIsDate(v) {
  return v != null && typeof v === 'object' && typeof v.getTime === 'function';
}

/** Any cell value -> clean string. Dates become ISO, the guard prefix is removed. */
function fhStr(v) {
  if (v == null) return '';
  if (fhIsDate(v)) return isNaN(v.getTime()) ? '' : v.toISOString();
  var s = String(v);
  while (s.charAt(0) === FH_ZWSP) s = s.slice(1);
  return s;
}

/** Comment text as we store and compare it. */
function fhMsg(v) {
  var s = fhStr(v).replace(/\r\n?/g, '\n').trim();
  return s.length > FH_MAX_CELL ? s.slice(0, FH_MAX_CELL) + ' [cut]' : s;
}

function fhIso(v) {
  if (!v) return '';
  var d = fhIsDate(v) ? v : new Date(v);
  return isNaN(d.getTime()) ? '' : d.toISOString();
}

function fhPad2(n) { return (n < 10 ? '0' : '') + n; }

function fhCut(s, n) {
  s = fhStr(s).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/** "Checkout/Payment /Card form" -> "Checkout / Payment / Card form" */
function fhPath(v) {
  return fhStr(v).split('/').map(function (p) { return p.trim(); })
    .filter(function (p) { return p; }).join(' / ');
}

function fhKey(path) { return fhPath(path).toLowerCase(); }

function fhParentPath(path) {
  var parts = fhPath(path).split(' / ');
  parts.pop();
  return parts.join(' / ');
}

function fhComparePaths(a, b) {
  var x = fhKey(a).split(' / '), y = fhKey(b).split(' / ');
  for (var i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  }
  return x.length - y.length;
}

/* ---------- time: everything shown to people is local "YYYY-MM-DD HH:mm" ---------- */

/** Default clock for Node. Apps Script passes its own settings.parts instead. */
function fhIntlParts(timeZone) {
  var fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
  });
  return function (date) {
    var o = {};
    fmt.formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, dow: o.weekday };
  };
}

function fhSettings(s) {
  s = s || {};
  return {
    fileKey: s.fileKey || '',
    bucket: fhBucketMode(s.bucket),
    parts: s.parts || fhIntlParts(s.timeZone),
    agreeEmoji: s.agreeEmoji || FH_AGREE_EMOJI,
    agreeWords: s.agreeWords || FH_AGREE_WORDS
  };
}

function fhLocal(iso, S) {
  if (!iso) return '';
  var d = fhIsDate(iso) ? iso : new Date(iso);
  if (isNaN(d.getTime())) return '';
  var p = S.parts(d);
  return p.y + '-' + fhPad2(p.m) + '-' + fhPad2(p.d) + ' ' + fhPad2(p.h) + ':' + fhPad2(p.mi);
}

/** A date a person typed (or a Date from the sheet) -> local "YYYY-MM-DD HH:mm". */
function fhUserWhen(v, S) {
  if (v == null || v === '') return '';
  if (fhIsDate(v)) return fhLocal(v, S);
  var s = fhStr(v).trim();
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
  if (m) {
    return m[1] + '-' + fhPad2(+m[2]) + '-' + fhPad2(+m[3]) + ' ' +
      fhPad2(+(m[4] || 0)) + ':' + fhPad2(+(m[5] || 0));
  }
  var t = Date.parse(s);
  return isNaN(t) ? '' : fhLocal(new Date(t), S);
}

function fhShowWhen(when) {
  return when && when.slice(11) === '00:00' ? when.slice(0, 10) : when;
}

function fhBucketMode(v) {
  var s = fhStr(v).toLowerCase().trim();
  if (s === 'week' || s === 'hour' || s === 'day') return s;
  var m = /^(\d{1,2})\s*h$/.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 24) return +m[1] === 1 ? 'hour' : +m[1] + 'h';
  return 'day';
}

function fhIsoWeek(y, m, d) {
  var t = new Date(Date.UTC(y, m - 1, d));
  var day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  var start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  var week = Math.ceil(((t - start) / 86400000 + 1) / 7);
  return t.getUTCFullYear() + '-W' + fhPad2(week);
}

/** Which group a comment belongs to: per day (default), week, hour or N-hour block. */
function fhBucket(iso, S) {
  var d = new Date(iso);
  if (!iso || isNaN(d.getTime())) return '';
  var p = S.parts(d);
  var ymd = p.y + '-' + fhPad2(p.m) + '-' + fhPad2(p.d);
  if (S.bucket === 'week') return fhIsoWeek(p.y, p.m, p.d);
  if (S.bucket === 'hour') return ymd + ' ' + fhPad2(p.h) + ':00';
  if (S.bucket !== 'day') {
    var n = parseInt(S.bucket, 10);
    var from = Math.floor(p.h / n) * n;
    return ymd + ' ' + fhPad2(from) + ':00-' + fhPad2(Math.min(from + n, 24)) + ':00';
  }
  return ymd + ' ' + p.dow;
}

/* ---------- Figma input ---------- */

/** Accepts a Figma Design link (or a bare file key). Branch links use the branch key. */
function fhParseFigmaUrl(url) {
  var s = fhStr(url).trim();
  if (/^[A-Za-z0-9]{15,}$/.test(s)) return { key: s };
  var m = /figma\.com\/([a-z]+)\/([A-Za-z0-9]+)(?:\/branch\/([A-Za-z0-9]+))?/.exec(s);
  if (!m) return { error: 'That does not look like a Figma file link.' };
  if (m[1] !== 'design' && m[1] !== 'file') {
    return { error: 'Only Figma Design files are supported for now (this is a "' + m[1] + '" link).' };
  }
  return { key: m[3] || m[2], branch: !!m[3] };
}

function fhReactionsText(list) {
  var out = (list || []).map(function (r) {
    return ((r.user && r.user.handle) || 'Someone') + '|' + (r.emoji || '');
  });
  out.sort();
  return out.filter(function (x, i) { return i === 0 || x !== out[i - 1]; }).join('; ');
}

function fhReactionsList(text) {
  return fhStr(text).split('; ').filter(function (x) { return x; }).map(function (x) {
    var i = x.lastIndexOf('|');
    return { user: x.slice(0, i), emoji: x.slice(i + 1) };
  });
}

/** One comment from GET /v1/files/:key/comments -> our flat record. */
function fhNormalizeComment(c) {
  var meta = c.client_meta || {};
  var id = String(c.id);
  return {
    id: id,
    threadId: c.parent_id ? String(c.parent_id) : id,
    author: (c.user && c.user.handle) || 'Unknown',
    message: fhMsg(c.message),
    created: fhIso(c.created_at),
    resolved: fhIso(c.resolved_at),
    reactions: fhReactionsText(c.reactions),
    nodeId: meta.node_id ? String(meta.node_id) : '',
    orderId: c.order_id != null ? String(c.order_id) : ''
  };
}

function fhRawToRow(r) {
  return [r.id, r.threadId, r.author, r.message, r.created, r.resolved, r.reactions,
    r.nodeId, r.frame, r.orderId, r.state, r.firstSeen, r.lastChanged];
}

function fhRowToRaw(row) {
  return {
    id: fhStr(row[0]).trim(), threadId: fhStr(row[1]).trim(), author: fhStr(row[2]),
    message: fhMsg(row[3]), created: fhIso(fhStr(row[4])), resolved: fhIso(fhStr(row[5])),
    reactions: fhStr(row[6]), nodeId: fhStr(row[7]).trim(), frame: fhStr(row[8]),
    orderId: fhStr(row[9]).trim(), state: fhStr(row[10]).trim() || 'live',
    firstSeen: fhStr(row[11]), lastChanged: fhStr(row[12])
  };
}

/** Frames we have comments on but no name for yet (ask Figma once, then it is cached in Raw). */
function fhNeededFrames(tabs, comments) {
  var known = {}, need = {};
  ((tabs && tabs.Raw) || []).forEach(function (row) {
    var r = fhRowToRaw(row);
    if (r.nodeId && r.frame) known[r.nodeId] = true;
  });
  (comments || []).forEach(function (c) {
    var id = c.client_meta && c.client_meta.node_id;
    if (id && !known[id]) need[id] = true;
  });
  return Object.keys(need);
}

/* ---------- what changed since last time ---------- */

/**
 * prev: { commentId: rawRecord } as stored, cur: normalized comments from Figma now.
 * Nothing is ever dropped: a comment Figma no longer returns is kept as "missing".
 */
function fhDiff(prev, cur, now, frames) {
  var events = [], raw = [], seen = {};
  frames = frames || {};

  function ev(type, c, when, detail, before, who) {
    events.push({
      type: type, threadId: c.threadId, commentId: c.id, when: when || '',
      who: who == null ? c.author : who, detail: detail || '', before: before || ''
    });
  }
  function reactionKeys(text) {
    var o = {};
    fhReactionsList(text).forEach(function (r) { o[r.user + '|' + r.emoji] = r; });
    return o;
  }

  cur.forEach(function (c) {
    if (seen[c.id]) return;
    seen[c.id] = true;
    var p = prev[c.id];
    var isRoot = c.threadId === c.id;
    var rec = {
      id: c.id, threadId: c.threadId, author: c.author, message: c.message,
      created: c.created, resolved: c.resolved, reactions: c.reactions,
      nodeId: c.nodeId, orderId: c.orderId, state: 'live',
      frame: frames[c.nodeId] || (p && p.nodeId === c.nodeId ? p.frame : '') || '',
      firstSeen: p ? p.firstSeen : now, lastChanged: p ? p.lastChanged : now
    };
    var was = reactionKeys(p ? p.reactions : ''), is = reactionKeys(c.reactions);
    var changed = false;

    if (!p) {
      ev(isRoot ? 'New comment' : 'Reply', c, c.created, c.message);
      if (c.resolved) ev('Resolved', c, c.resolved, '', '', '');
    } else {
      if (p.state === 'missing') { ev('Back in Figma', c, now, c.message); changed = true; }
      if (p.message !== c.message) { ev('Edited', c, now, c.message, p.message); changed = true; }
      if (p.resolved !== c.resolved) {
        if (!c.resolved) ev('Reopened', c, now, '', '', '');
        else if (!p.resolved) ev('Resolved', c, c.resolved, '', '', '');
        else ev('Resolved', c, c.resolved, 'Resolved again (it was reopened in between)', '', '');
        changed = true;
      }
      if (p.nodeId !== c.nodeId || p.frame !== rec.frame) changed = true;
    }
    Object.keys(is).forEach(function (k) {
      if (!was[k]) { ev('Reaction added', c, p ? now : '', is[k].emoji, '', is[k].user); changed = true; }
    });
    Object.keys(was).forEach(function (k) {
      if (!is[k]) { ev('Reaction removed', c, now, was[k].emoji, '', was[k].user); changed = true; }
    });
    if (p && changed) rec.lastChanged = now;
    raw.push(rec);
  });

  Object.keys(prev).forEach(function (id) {
    if (seen[id]) return;
    var p = prev[id];
    if (p.state !== 'missing') {
      ev('No longer in Figma', p, now, p.message);
      var gone = {};
      Object.keys(p).forEach(function (k) { gone[k] = p[k]; });
      gone.state = 'missing';
      gone.lastChanged = now;
      p = gone;
    }
    raw.push(p);
  });

  events.forEach(function (e, i) { e.order = i; });
  events.sort(function (a, b) {
    var x = a.when || now, y = b.when || now;
    return x < y ? -1 : x > y ? 1 : a.order - b.order;
  });
  return { events: events, raw: raw };
}

/* ---------- threads ---------- */

function fhIsAgreeEmoji(emoji, S) {
  return S.agreeEmoji.some(function (e) { return emoji.indexOf(e) === 0; });
}

function fhBuildThreads(raw, S) {
  var byThread = {}, order = [];
  raw.forEach(function (r) {
    if (!byThread[r.threadId]) { byThread[r.threadId] = []; order.push(r.threadId); }
    byThread[r.threadId].push(r);
  });
  var threads = order.map(function (id) {
    var list = byThread[id].slice().sort(function (a, b) {
      return a.created < b.created ? -1 : a.created > b.created ? 1 : 0;
    });
    var root = list.filter(function (r) { return r.id === id; })[0] || list[0];
    var replies = list.filter(function (r) { return r !== root; });
    var liveReplies = replies.filter(function (r) { return r.state !== 'missing'; });
    var last = root.created, agreed = {};
    list.forEach(function (r) {
      if (r.created > last) last = r.created;
      if (r.state === 'missing') return;
      fhReactionsList(r.reactions).forEach(function (x) {
        if (fhIsAgreeEmoji(x.emoji, S)) agreed[x.user] = true;
      });
      if (r !== root && S.agreeWords.test(r.message)) agreed[r.author] = true;
    });
    if (root.resolved && root.resolved > last) last = root.resolved;
    var lastReply = liveReplies[liveReplies.length - 1];
    var status = root.state === 'missing' ? 'No longer in Figma'
      : root.resolved ? 'Resolved ' + fhLocal(root.resolved, S) : 'Open';
    var change = root.state === 'missing' ? 'No longer in Figma'
      : root.resolved && root.resolved >= last ? 'Resolved'
        : lastReply ? 'Reply by ' + lastReply.author : 'New comment';
    return {
      id: id, root: root, replies: replies, liveReplies: liveReplies, lastReply: lastReply,
      created: root.created, lastActivity: last, status: status, latestChange: change,
      open: status === 'Open', agreed: Object.keys(agreed).sort()
    };
  });
  threads.sort(function (a, b) {
    return a.created < b.created ? -1 : a.created > b.created ? 1 : a.id < b.id ? -1 : 1;
  });
  return threads;
}

function fhCommentLink(fileKey, t) {
  if (!fileKey) return '';
  var node = t.root.nodeId ? '?node-id=' + t.root.nodeId.replace(/:/g, '-') : '';
  return 'https://www.figma.com/design/' + fileKey + '/' + node + '#' + t.id;
}

/** Latest named Figma version saved at or before a moment. Always a guess, never a fact. */
function fhFigmaVersionAt(versions, iso) {
  var best = null;
  (versions || []).forEach(function (v) {
    var at = fhIso(v.created_at);
    if (!v.label || !at || at > iso) return;
    if (!best || at > best.at) best = { at: at, label: v.label };
  });
  return best ? best.label : '';
}

function fhSame(a, b) {
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (fhStr(a[i]) !== fhStr(b[i])) return false;
  return true;
}

function fhSameTable(a, b) {
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (!fhSame(a[i], b[i])) return false;
  return true;
}

/** What makes two Log rows "the same event". Only "Resolved" carries a real time from Figma. */
function fhLogKey(row) {
  var type = fhStr(row[3]);
  return [type, fhStr(row[6]), fhStr(row[7]), fhStr(row[8]), type === 'Resolved' ? fhStr(row[2]) : ''].join('\u0001');
}

function fhSummary(events) {
  var names = [['New comment', 'new comment'], ['Reply', 'new reply'], ['Resolved', 'resolved'],
    ['Reopened', 'reopened'], ['Edited', 'edited'], ['No longer in Figma', 'no longer in Figma']];
  var parts = [];
  names.forEach(function (n) {
    var c = events.filter(function (e) { return e.type === n[0]; }).length;
    if (!c) return;
    var plural = c > 1 && / (comment|reply)$/.test(n[1]);
    parts.push(c + ' ' + (plural ? n[1].replace(/y$/, 'ie') + 's' : n[1]));
  });
  return parts.length ? parts.join(', ') : 'No changes';
}

/* ---------- the plan ---------- */

function fhPlanSync(input) {
  var S = fhSettings(input.settings);
  var now = fhIso(input.now) || new Date().toISOString();
  var tabs = input.tabs || {};
  var figma = input.figma || null;
  var ops = [];

  /* 1. Raw snapshot and change events */
  var prev = {}, rawRowOf = {}, rawTidy = true, rawCount = 0;
  var rawRows = tabs.Raw || [];
  rawRows.forEach(function (row, i) {
    var r = fhRowToRaw(row);
    if (!r.id) return;
    /* a copied row or a gap: the whole tab is rewritten once to repair it */
    if (prev[r.id] || i !== rawCount) rawTidy = false;
    rawCount++;
    prev[r.id] = r;
    rawRowOf[r.id] = i + 2;
  });
  var firstSync = Object.keys(prev).length === 0;
  var raw, events = [];
  if (figma && figma.comments) {
    var d = fhDiff(prev, figma.comments.map(fhNormalizeComment), now, figma.frames);
    raw = d.raw;
    events = d.events;
  } else {
    raw = Object.keys(prev).map(function (id) { return prev[id]; });
  }

  var rawOps = [];
  var threads = fhBuildThreads(raw, S);
  var threadById = {};
  threads.forEach(function (t) { threadById[t.id] = t; });

  if (figma && figma.comments) {
    var rootCreated = {};
    threads.forEach(function (t) { rootCreated[t.id] = t.created; });
    raw.sort(function (a, b) {
      var x = rootCreated[a.threadId] || '', y = rootCreated[b.threadId] || '';
      if (x !== y) return x < y ? -1 : 1;
      if (a.threadId !== b.threadId) return a.threadId < b.threadId ? -1 : 1;
      return a.created < b.created ? -1 : a.created > b.created ? 1 : 0;
    });
    /* Raw is updated in place: a changed comment rewrites its own row, a new one is
       added at the end. Rows never move, so a half-finished write cannot lose one. */
    if (!rawTidy) {
      rawOps.push({ op: 'replace', tab: 'Raw', rows: raw.map(fhRawToRow) });
    } else {
      var rawChanged = [], rawNew = [];
      raw.forEach(function (r) {
        var row = fhRawToRow(r), at = rawRowOf[r.id];
        if (!at) rawNew.push(row);
        else if (!fhSame(row, rawRows[at - 2])) rawChanged.push({ at: at, row: row });
      });
      rawChanged.sort(function (a, b) { return a.at - b.at; });
      rawChanged.forEach(function (c) {
        var last = rawOps[rawOps.length - 1];
        if (last && last.row + last.values.length === c.at) last.values.push(c.row);
        else rawOps.push({ op: 'set', tab: 'Raw', row: c.at, col: 1, values: [c.row] });
      });
      if (rawNew.length) rawOps.push({ op: 'append', tab: 'Raw', rows: rawNew });
    }
  }

  /* 2. Log (append only). Written first and Raw last (see the end): if a sync is cut
     short, Raw still holds the old state, the next sync sees the same changes again,
     and what was already logged for a comment in its latest batch is not logged twice. */
  if (events.length) {
    var seq = 0, logged = {};
    (tabs.Log || []).forEach(function (row) {
      var n = parseInt(fhStr(row[0]), 10);
      if (n > seq) seq = n;
      var id = fhStr(row[5]).trim(), at = fhStr(row[1]);
      if (!logged[id] || logged[id].at !== at) logged[id] = { at: at, keys: {} };
      logged[id].keys[fhLogKey(row)] = true;
    });
    var seenAt = fhLocal(now, S);
    var logRows = [];
    var logAdd = function (row) {
      var had = logged[row[5]];
      if (had && had.keys[fhLogKey(row)]) return;
      row[0] = String(++seq);
      logRows.push(row);
    };
    if (firstSync) {
      logAdd(['', seenAt, '', 'First import', '', '', '',
        raw.length + ' comments in ' + threads.length + ' threads. Earlier edits and ' +
        'deletions were not seen and cannot be recovered.', '']);
    }
    events.forEach(function (e) {
      logAdd(['', seenAt, e.when ? fhLocal(e.when, S) : '', e.type,
        e.threadId, e.commentId, e.who, fhCut(e.detail, 2000), fhCut(e.before, 2000)]);
    });
    if (logRows.length) ops.push({ op: 'append', tab: 'Log', rows: logRows });
  }

  /* 3. Inbox: one row per thread. The bot never touches the user columns of an existing row. */
  var inboxRows = tabs.Inbox || [];
  var rowOf = {}, links = {}, frameVotes = {};
  inboxRows.forEach(function (row, i) {
    var id = fhStr(row[0]).trim();
    if (!id || rowOf[id]) return;
    rowOf[id] = i + 2;
    var fn = fhPath(row[5]);
    links[id] = {
      fn: fn, about: fhStr(row[6]).trim(), ledTo: fhStr(row[7]).trim(), note: fhStr(row[8]).trim()
    };
    var t = threadById[id];
    if (fn && t && t.root.nodeId) {
      var votes = frameVotes[t.root.nodeId] || (frameVotes[t.root.nodeId] = {});
      votes[fn] = (votes[fn] || 0) + 1;
    }
  });

  var newInbox = [];
  threads.forEach(function (t) {
    var row = rowOf[t.id] ? inboxRows[rowOf[t.id] - 2] : null;
    var figmaVersion = fhFigmaVersionAt(figma && figma.versions, t.created) ||
      (row ? fhStr(row[14]) : '');
    var left = [t.id, fhBucket(t.created, S), fhLocal(t.created, S), t.root.author,
      t.root.message.slice(0, 5000)];
    var right = [t.status, String(t.liveReplies.length),
      t.lastReply ? t.lastReply.author + ': ' + fhCut(t.lastReply.message, 300) : '',
      t.agreed.join(', '), t.root.frame, figmaVersion, fhLocal(t.lastActivity, S),
      t.latestChange, fhCommentLink(S.fileKey, t)];
    if (row) {
      if (!fhSame(left, row.slice(0, 5))) {
        ops.push({ op: 'set', tab: 'Inbox', row: rowOf[t.id], col: 1, values: [left] });
      }
      var old = row.slice(9, 18);
      while (old.length < 9) old.push('');
      if (!fhSame(right, old)) {
        ops.push({ op: 'set', tab: 'Inbox', row: rowOf[t.id], col: 10, values: [right] });
      }
    } else {
      /* Same frame as threads you already filed? Pre-fill the function. */
      var guess = '', votes = frameVotes[t.root.nodeId] || {}, top = 0;
      Object.keys(votes).sort().forEach(function (fn) {
        if (votes[fn] > top) { top = votes[fn]; guess = fn; }
      });
      links[t.id] = { fn: guess, about: '', ledTo: '', note: '' };
      newInbox.push(left.concat([guess, '', '', ''], right, ['', '']));
    }
  });
  if (newInbox.length) ops.push({ op: 'append', tab: 'Inbox', rows: newInbox });

  /* 4. Versions: one row per function version. Missing ones are created with a best-guess date. */
  var versions = [], versionAt = {};
  (tabs.Versions || []).forEach(function (row, i) {
    var path = fhPath(row[0]), ver = fhStr(row[1]).trim();
    if (!path || !ver) return;
    var k = fhKey(path) + '|' + ver.toLowerCase();
    if (versionAt[k]) return;
    versionAt[k] = {
      rowNum: i + 2, path: path, version: ver, when: fhUserWhen(row[2], S),
      what: fhStr(row[3]).trim(), figma: fhStr(row[4]).trim(),
      oldBot: [fhStr(row[5]), fhStr(row[6])], causes: []
    };
    versions.push(versionAt[k]);
  });

  var wanted = {};
  threads.forEach(function (t) {
    var l = links[t.id];
    if (!l || !l.fn) return;
    [['about', l.about], ['ledTo', l.ledTo]].forEach(function (pair) {
      if (!pair[1]) return;
      var k = fhKey(l.fn) + '|' + pair[1].toLowerCase();
      var w = wanted[k] || (wanted[k] = { path: l.fn, version: pair[1], about: '', ledTo: '' });
      if (pair[0] === 'about' && (!w.about || t.created < w.about)) w.about = t.created;
      /* a change comes after the comment that caused it: resolved time, else the moment we noticed */
      var done = t.root.resolved || now;
      if (pair[0] === 'ledTo' && done > w.ledTo) w.ledTo = done;
    });
  });
  var newVersions = [];
  Object.keys(wanted).sort().forEach(function (k) {
    if (versionAt[k]) return;
    var w = wanted[k], at = w.ledTo || w.about;
    var label = fhFigmaVersionAt(figma && figma.versions, at);
    versionAt[k] = {
      rowNum: 0, path: w.path, version: w.version, when: fhLocal(at, S), what: '',
      figma: label ? label + ' (inferred)' : '', oldBot: ['', ''], causes: []
    };
    versions.push(versionAt[k]);
    newVersions.push(versionAt[k]);
  });
  threads.forEach(function (t) {
    var l = links[t.id];
    if (l && l.fn && l.ledTo) versionAt[fhKey(l.fn) + '|' + l.ledTo.toLowerCase()].causes.push(t);
  });
  versions.forEach(function (v) {
    var agreed = {};
    v.causes.forEach(function (t) { t.agreed.forEach(function (a) { agreed[a] = true; }); });
    v.agreed = Object.keys(agreed).sort().join(', ');
    v.causedBy = v.causes.map(function (t) {
      return t.root.author + ': "' + fhCut(t.root.message, 120) + '" (' +
        fhLocal(t.created, S).slice(0, 10) + ')';
    }).join('\n');
    if (v.rowNum && !fhSame([v.causedBy, v.agreed], v.oldBot)) {
      ops.push({ op: 'set', tab: 'Versions', row: v.rowNum, col: 6, values: [[v.causedBy, v.agreed]] });
    }
  });
  if (newVersions.length) {
    ops.push({
      op: 'append', tab: 'Versions', rows: newVersions.map(function (v) {
        return [v.path, v.version, v.when, '', v.figma, v.causedBy, v.agreed];
      })
    });
  }

  /* 5. Functions: any path used anywhere exists here, together with its parents. */
  var functions = [], fnAt = {};
  (tabs.Functions || []).forEach(function (row, i) {
    var path = fhPath(row[0]);
    if (!path || fnAt[fhKey(path)]) return;
    var old = row.slice(5, 9);
    while (old.length < 4) old.push('');
    fnAt[fhKey(path)] = {
      rowNum: i + 2, path: path, priority: fhStr(row[1]).trim(), added: fhUserWhen(row[2], S),
      removed: fhUserWhen(row[3], S), note: fhStr(row[4]).trim(), oldBot: old
    };
    functions.push(fnAt[fhKey(path)]);
  });
  var firstUse = {};
  function need(path, when) {
    while (path) {
      var k = fhKey(path);
      if (!firstUse[k]) firstUse[k] = { path: path, when: when };
      else if (when && (!firstUse[k].when || when < firstUse[k].when)) firstUse[k].when = when;
      path = fhParentPath(path);
    }
  }
  threads.forEach(function (t) {
    if (links[t.id] && links[t.id].fn) need(links[t.id].fn, fhLocal(t.created, S));
  });
  versions.forEach(function (v) { need(v.path, v.when); });
  var newFunctions = [];
  Object.keys(firstUse).sort().forEach(function (k) {
    if (fnAt[k]) return;
    var when = (firstUse[k].when || fhLocal(now, S)).slice(0, 10);
    fnAt[k] = {
      rowNum: 0, path: firstUse[k].path, priority: '', added: when + ' 00:00', removed: '',
      note: '', oldBot: ['', '', '', '']
    };
    functions.push(fnAt[k]);
    newFunctions.push(fnAt[k]);
  });
  var threadsOf = {}, versionsOf = {};
  threads.forEach(function (t) {
    if (!links[t.id] || !links[t.id].fn) return;
    var k = fhKey(links[t.id].fn);
    (threadsOf[k] || (threadsOf[k] = [])).push(t);
  });
  versions.forEach(function (v) {
    var k = fhKey(v.path);
    (versionsOf[k] || (versionsOf[k] = [])).push(v);
  });
  functions.forEach(function (f) {
    var k = fhKey(f.path), count = 0, open = 0, last = '', current = null;
    (threadsOf[k] || []).forEach(function (t) {
      count++;
      if (t.open) open++;
      if (t.lastActivity > last) last = t.lastActivity;
    });
    (versionsOf[k] || []).forEach(function (v) {
      if (!current || v.when >= current.when) current = v;
    });
    f.bot = [current ? current.version : '', String(count), String(open), fhLocal(last, S)];
    if (f.rowNum && !fhSame(f.bot, f.oldBot)) {
      ops.push({ op: 'set', tab: 'Functions', row: f.rowNum, col: 6, values: [f.bot] });
    }
  });
  if (newFunctions.length) {
    ops.push({
      op: 'append', tab: 'Functions', rows: newFunctions.map(function (f) {
        return [f.path, '', f.added.slice(0, 10), '', ''].concat(f.bot);
      })
    });
  }

  /* 6. Timeline: rebuilt from scratch every time, so it can never drift. */
  var timeline = fhBuildTimeline(functions, versionsOf, threadsOf, links, S);
  if (!fhSameTable(timeline, (tabs.Timeline || []).filter(function (r) { return fhStr(r[0]); }))) {
    ops.push({ op: 'replace', tab: 'Timeline', rows: timeline });
  }

  /* 7. Raw goes last. Everything above can be rebuilt from Raw plus Figma, so an
     interruption anywhere before this point costs nothing. */
  rawOps.forEach(function (o) { ops.push(o); });

  /* 8. Keep Functions in tree order. Only when it was: a person's own order is left alone. */
  if (newFunctions.length) {
    var inOrder = function (list) {
      return list.every(function (f, i) { return !i || fhComparePaths(list[i - 1].path, f.path) <= 0; });
    };
    if (!inOrder(functions) && inOrder(functions.filter(function (f) { return f.rowNum; }))) ops.push({ op: 'sort', tab: 'Functions' });
  }

  return {
    ops: ops, events: events, firstSync: firstSync, summary: fhSummary(events),
    counts: { threads: threads.length, open: threads.filter(function (t) { return t.open; }).length }
  };
}

/**
 * The view you present from. Per function, strictly in time order. The Version
 * column says which version was current at that moment; "About" says which
 * version a comment talks about, so "back to v1" comments read correctly.
 */
function fhBuildTimeline(functions, versionsOf, threadsOf, links, S) {
  var rows = [], childrenOf = {};
  functions.forEach(function (c) {
    var parent = fhKey(fhParentPath(c.path));
    if (parent) (childrenOf[parent] || (childrenOf[parent] = [])).push(c);
  });
  var sorted = functions.slice().sort(function (a, b) { return fhComparePaths(a.path, b.path); });

  sorted.forEach(function (f) {
    var k = fhKey(f.path), entries = [];
    function add(when, rank, cells) {
      entries.push({ when: when || '', rank: rank, n: entries.length, cells: cells });
    }

    /* contents of a bigger function: which smaller functions it held, and when that changed */
    var changes = {};
    (childrenOf[k] || []).forEach(function (c) {
      var name = c.path.split(' / ').pop();
      var a = (c.added || '').slice(0, 10), r = (c.removed || '').slice(0, 10);
      (changes[a] || (changes[a] = { add: [], drop: [] })).add.push(name);
      if (r) (changes[r] || (changes[r] = { add: [], drop: [] })).drop.push(name);
    });
    var inside = [], n = 0;
    Object.keys(changes).sort().forEach(function (day) {
      var c = changes[day];
      c.add.forEach(function (x) { inside.push(x); });
      inside = inside.filter(function (x) { return c.drop.indexOf(x) < 0; });
      n++;
      var text = n === 1 && !c.drop.length ? c.add.slice().sort().join(', ')
        : c.add.map(function (x) { return '+ ' + x; })
          .concat(c.drop.map(function (x) { return '− ' + x; })).join(', ') +
          '  → now: ' + (inside.slice().sort().join(', ') || 'nothing');
      add(day ? day + ' 00:00' : '', 1, ['', 'Contents', '', 'Contents v' + n + ': ' + text, '', '', '', '', '']);
    });

    (versionsOf[k] || []).forEach(function (v) {
      var why = v.causes.map(function (t) { return t.root.author; })
        .filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ');
      add(v.when, 2, [v.version, 'Version', '', (v.what || '(describe what changed in the Versions tab)') +
        (why ? '  ← because of ' + why : '') + (v.figma ? '  [Figma: ' + v.figma + ']' : ''),
        '', '', '', v.agreed, '']);
    });

    (threadsOf[k] || []).forEach(function (t) {
      var l = links[t.id];
      var link = fhCommentLink(S.fileKey, t);
      add(fhLocal(t.created, S), 3, [null, 'Comment', t.root.author, t.root.message.slice(0, 5000),
        t.status, l.about, l.ledTo, t.agreed.join(', '), link]);
      t.replies.forEach(function (r) {
        add(fhLocal(r.created, S), 4, [null, 'Reply', r.author, '↳ ' + r.message.slice(0, 5000),
          r.state === 'missing' ? 'No longer in Figma' : '', '', '', '', '']);
      });
      if (l.note) {
        add(fhLocal(t.root.resolved || t.lastActivity, S), 5,
          [null, 'Decision', '', l.note, '', l.about, l.ledTo, '', link]);
      }
    });

    entries.sort(function (a, b) {
      return a.when < b.when ? -1 : a.when > b.when ? 1 : a.rank !== b.rank ? a.rank - b.rank : a.n - b.n;
    });

    var label = [f.priority, f.note, f.removed ? 'removed ' + f.removed.slice(0, 10) : '']
      .filter(function (x) { return x; }).join(' — ');
    rows.push([f.path, '', '', 'Function', '', label, '', '', '', '', '']);
    var current = '';
    entries.forEach(function (e) {
      var c = e.cells;
      if (c[1] === 'Version') current = c[0];
      rows.push([f.path, c[0] == null ? current : c[0], fhShowWhen(e.when)].concat(c.slice(1)));
    });
  });
  return rows;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FH_VERSION: FH_VERSION, FH_SCHEMA: FH_SCHEMA, FH_ZWSP: FH_ZWSP,
    FH_START_TAB: FH_START_TAB, FH_START: FH_START, fhIsTab: fhIsTab, fhMovedColumn: fhMovedColumn, fhComparePaths: fhComparePaths,
    fhStr: fhStr, fhPath: fhPath, fhLocal: fhLocal, fhUserWhen: fhUserWhen,
    fhBucket: fhBucket, fhBucketMode: fhBucketMode, fhSettings: fhSettings,
    fhParseFigmaUrl: fhParseFigmaUrl, fhNormalizeComment: fhNormalizeComment,
    fhNeededFrames: fhNeededFrames, fhDiff: fhDiff, fhBuildThreads: fhBuildThreads,
    fhPlanSync: fhPlanSync, fhBuildTimeline: fhBuildTimeline, fhSummary: fhSummary
  };
}
