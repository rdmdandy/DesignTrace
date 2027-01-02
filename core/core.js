/**
 * DesignTrace - core logic: what Figma says, and what changed since last time.
 *
 * Pure functions only: no network, no files, no Node or browser APIs. Every
 * top-level name starts with fh or FH.
 */

var FH_VERSION = '0.5.1';
var FH_MAX_TEXT = 40000;

function fhStr(v) { return v == null ? '' : String(v); }

/** Comment text as we store and compare it. */
function fhMsg(v) {
  var s = fhStr(v).replace(/\r\n?/g, '\n').trim();
  return s.length > FH_MAX_TEXT ? s.slice(0, FH_MAX_TEXT) + ' [cut]' : s;
}

function fhIso(v) {
  if (!v) return '';
  var d = new Date(v);
  return isNaN(d.getTime()) ? '' : d.toISOString();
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
  /* "name|emoji; name|emoji". A name may itself hold "; " or "|", an emoji code never does. */
  var out = [], one = /([\s\S]*?)\|([^|;\s]*)(?:; |$)/g, s = fhStr(text), m;
  while (one.lastIndex < s.length && (m = one.exec(s))) out.push({ user: m[1], emoji: m[2] });
  return out;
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

function fhCommentLink(fileKey, t) {
  if (!fileKey) return '';
  var node = t.root.nodeId ? '?node-id=' + t.root.nodeId.replace(/:/g, '-') : '';
  return 'https://www.figma.com/design/' + fileKey + '/' + node + '#' + t.id;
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    FH_VERSION: FH_VERSION, fhParseFigmaUrl: fhParseFigmaUrl, fhNormalizeComment: fhNormalizeComment,
    fhReactionsList: fhReactionsList, fhCommentLink: fhCommentLink, fhDiff: fhDiff
  };
}
