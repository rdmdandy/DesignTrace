/**
 * The record: what was seen in Figma, and how people sorted it. Plain JSON files
 * in one folder, that a person or a team can choose:
 *
 *   <folder>/<Figma file key>/figma-<computer>.json    comments this computer saw, with every earlier text
 *   <folder>/<Figma file key>/sorted-<computer>.json   functions, versions and what belongs where
 *
 * Each computer writes only its own two files and reads everyone's. So a synced
 * folder (OneDrive, Dropbox, a network drive) can be shared by a team: no file
 * ever has two writers. <computer> is a random number, not a name.
 *
 * Nothing that was ever seen is dropped. A comment deleted in Figma stays, marked as gone.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const core = require('../core/core.js');
const C = require('./chat.js');
const N = require('./suggest.js');
const { KEY } = require('./figma.js');

const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const NOT_THERE = (dir) => 'The folder for the record is not there: ' + dir + '. Is the drive connected? Nothing was changed.';

/** Whole or not at all: a power cut or a full disk leaves the old file as it was. */
function save(file, value) {
  const tmp = file + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  try {
    const h = fs.openSync(tmp, 'w', 0o600);
    try { fs.writeFileSync(h, JSON.stringify(value)); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    for (let i = 0; ; i++) {
      try { fs.renameSync(tmp, file); break; }
      catch (e) { if (i > 7 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; nap(15 * 2 ** i); }   /* a sync program or virus scanner is reading it */
    }
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    if (e.code === 'ENOSPC') throw new Error('The disk is full, so nothing could be saved.');
    if (['EPERM', 'EBUSY', 'EACCES', 'EROFS'].includes(e.code)) throw new Error('DesignTrace may not write in ' + path.dirname(file) + ' (' + e.code + ').');
    throw e;
  }
}

const parse = (file) => { const v = JSON.parse(fs.readFileSync(file, 'utf8')); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new SyntaxError('not a record'); return v; };

class Record {
  /** root: the folder. device: this computer's random number. make: create the folder when it is missing (only for our own standard folder). */
  constructor(root, device, make) { this.root = root; this.device = device; this.make = make; this.cache = {}; this.edits = {}; }

  dir(key) { if (!KEY.test(key)) throw new Error('That is not a Figma file.'); return path.join(this.root, key); }
  mine(key, kind) { return path.join(this.dir(key), kind + '-' + this.device + '.json'); }
  check() {
    if (fs.existsSync(this.root)) return;
    if (!this.make) throw new Error(NOT_THERE(this.root));
    fs.mkdirSync(this.root, { recursive: true, mode: 0o700 });
  }

  /** Files that have a record here, also the ones only a colleague records. */
  keys() { this.check(); return fs.readdirSync(this.root, { withFileTypes: true }).filter((d) => d.isDirectory() && KEY.test(d.name)).map((d) => d.name); }

  /** Changes whenever anyone's file changes. */
  stamp(key) {
    let names = [];
    try { names = fs.readdirSync(this.dir(key)).filter((n) => n.endsWith('.json')).sort(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const h = crypto.createHash('sha1').update(this.root + (this.edits[key] || 0));
    names.forEach((n) => { try { const s = fs.statSync(path.join(this.dir(key), n)); h.update(n + ' ' + s.size + ' ' + s.mtimeMs + '\n'); } catch (e) { /* it is being replaced */ } });
    return h.digest('hex').slice(0, 16);
  }

  /** Our own file. A damaged one is set aside, never overwritten. */
  own(key, kind) {
    const file = this.mine(key, kind);
    try { return parse(file); } catch (e) {
      if (e.code === 'ENOENT') return null;
      if (!(e instanceof SyntaxError)) throw new Error('The record cannot be read at the moment (' + e.code + '). Nothing was changed.');
      fs.renameSync(file, file.replace(/\.json$/, '.broken-' + Date.now()));
      try { return kind === 'sorted' ? parse(file + '.bak') : null; } catch (e2) { return null; }
    }
  }
  write(key, kind, value) {
    this.check();
    fs.mkdirSync(this.dir(key), { recursive: true, mode: 0o700 });
    const file = this.mine(key, kind);
    if (kind === 'sorted' && fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
    save(file, value);
    this.edits[key] = (this.edits[key] || 0) + 1;
  }

  /** Everyone's files put together. A file that is only half copied is left out until it is whole. */
  load(key) {
    this.check();
    const stamp = this.stamp(key), had = this.cache[key];
    if (had && had.stamp === stamp) return had;
    let names = [], name = '', folder = '', unread = 0;
    try { names = fs.readdirSync(this.dir(key)).sort(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const comments = new Map(), sorted = new Map(), log = [], places = {};
    names.forEach((n) => {
      const kind = /^(figma|sorted)-.*\.json$/.exec(n);
      if (!kind) return;
      let v;
      try { v = parse(path.join(this.dir(key), n)); } catch (e) { unread++; return; }
      if (kind[1] === 'figma') {
        if (typeof v.name === 'string' && (!name || n === 'figma-' + this.device + '.json')) name = v.name;
        if (typeof v.folder === 'string' && v.folder && (!folder || n === 'figma-' + this.device + '.json')) folder = v.folder;
        Object.entries(v.places || {}).forEach(([id, p]) => { if (/^[A-Za-z0-9:;-]{1,200}$/.test(id) && p && typeof p === 'object' && (!places[id] || places[id].gone || !N.hint(places[id]).length)) places[id] = p; });
        (Array.isArray(v.log) ? v.log : []).forEach((e) => log.push(e));
        (Array.isArray(v.comments) ? v.comments : []).forEach((c) => { if (c && c.id && Array.isArray(c.texts) && c.texts.length) comments.set(c.id, together(comments.get(c.id), c)); });
      } else Object.entries(v.set || {}).forEach(([k, x]) => {
        if (!Array.isArray(x) || !fits(k, x[0])) return;
        const old = sorted.get(k);
        if (!old || x[1] > old[1] || (x[1] === old[1] && n > old[2])) sorted.set(k, [x[0], x[1], n]);
      });
    });
    return (this.cache[key] = { stamp, name, folder, comments, sorted, log, places, unread });
  }

  /**
   * What Figma says now, against what this computer saw before. Returns what is new.
   * With nothing new, nothing is written. folder: undefined when it could not be read this time.
   */
  seen(key, name, comments, places, now, folder) {
    const own = this.own(key, 'figma') || { v: 1, name: '', comments: [], log: [] }, prev = {}, texts = {}, before = {};
    own.comments.forEach((c) => { texts[c.id] = c.texts; before[c.id] = c.before; prev[c.id] = { ...c, message: c.texts[c.texts.length - 1][1] }; });
    const cur = comments.map(core.fhNormalizeComment);
    const d = core.fhDiff(prev, cur, now, {});
    if (folder == null) folder = own.folder || '';
    const same = own.name === name && (own.folder || '') === folder && !Object.keys(places).length && !d.events.length && d.raw.every((r) => { const p = prev[r.id]; return p && p.nodeId === r.nodeId; });
    const count = (type) => d.events.filter((e) => e.type === type).length;
    const news = { comments: count('New comment'), replies: count('Reply'), edited: count('Edited'), resolved: count('Resolved'), reopened: count('Reopened'), gone: count('No longer in Figma'), votes: count('Reaction added') + count('Reaction removed') };
    if (same) return news;
    d.events.forEach((e) => { if (e.type === 'Reopened') before[e.commentId] = prev[e.commentId].resolved; });
    this.write(key, 'figma', {
      v: 1, name, folder, places: { ...own.places, ...places },
      comments: d.raw.map((r) => {
        const { message, frame, texts: t, before: b, ...rest } = r, old = texts[r.id] || [];
        const list = old.length && old[old.length - 1][1] === message ? old : old.concat([[now, message]]);
        return { ...rest, texts: list, ...(before[r.id] ? { before: before[r.id] } : {}) };
      }),
      /* new comments are in the list above; the log holds what happened to them later */
      log: own.log.concat(d.events.filter((e) => e.type !== 'New comment' && e.type !== 'Reply' && e.when).map((e) => ({ type: e.type, id: e.commentId, at: e.when, who: e.who, ...(e.type === 'Edited' ? { from: e.before, to: e.detail } : e.detail && /^Reaction/.test(e.type) ? { emoji: e.detail } : {}) })))
    });
    return news;
  }

  /** Someone sorted something. patch: { key: value or null } as made by changes() in chat.js. */
  sort(key, patch, now) {
    const keys = Object.keys(patch || {});
    keys.forEach((k) => { if (!fits(k, patch[k])) throw new Error('This change could not be understood, so nothing was saved.'); });
    if (!keys.length) return;
    const all = this.load(key).sorted, own = this.own(key, 'sorted') || { v: 1, set: {} };
    let at = now || Date.now();
    all.forEach((x) => { if (x[1] >= at) at = x[1] + 1; });          /* a colleague's clock may be ahead */
    keys.forEach((k) => { own.set[k] = [patch[k], at]; });
    this.write(key, 'sorted', own);
  }

  /** The file as the chat draws it (cli/chat.js). */
  chat(key, me) {
    const all = this.load(key), threads = new Map();
    if (all.chat && all.me === me) return all.chat;
    [...all.comments.values()].sort((a, b) => (a.created < b.created ? -1 : a.created > b.created ? 1 : a.id < b.id ? -1 : 1)).forEach((c) => {
      if (!threads.has(c.threadId)) threads.set(c.threadId, []);
      threads.get(c.threadId).push(c);
    });
    const d = { key, file: all.name || 'Figma file', folder: all.folder, me: me || '', functions: [], threads: [...threads].map(([id, list]) => {
      const root = list.find((c) => c.id === id) || list[0], place = all.places[root.nodeId || 'c' + id];
      return {
        id, fn: '', node: root.nodeId, hint: N.hint(place), frame: N.title(place) || (root.nodeId ? 'Artboard ' + root.nodeId : 'Beside the artboards'),
        link: core.fhCommentLink(key, { id, root }), resolved: root.resolved ? C.local(root.resolved) : '',
        ...(!root.resolved && root.before ? { before: C.local(root.before) } : {}),
        items: list.map((c) => {
          const first = c.texts[0][1], last = c.texts[c.texts.length - 1], changed = c.texts.length > 1;
          return {
            kind: 'say', id: c.id, who: c.author, at: C.local(c.created), utc: c.created, text: last[1],
            reactions: core.fhReactionsList(c.reactions).map((r) => ({ who: r.user, emoji: r.emoji })),
            ...(c.state === 'missing' ? { gone: true } : {}), ...(changed ? { was: first, edited: C.local(last[0]), editedUtc: last[0] } : {})
          };
        })
      };
    }) };
    const s = {};
    all.sorted.forEach((x, k) => { s[k] = x[0]; });
    C.arrange(d, s);
    all.me = me;
    return (all.chat = d);
  }

  /** Copies this computer's files to another folder. What is already there stays. The old folder is not touched. */
  copyTo(root) {
    if (!fs.existsSync(this.root)) return;
    this.keys().forEach((key) => {
      ['figma', 'sorted'].forEach((kind) => {
        const from = this.mine(key, kind), to = path.join(root, key, path.basename(from));
        if (!fs.existsSync(from)) return;
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, fs.existsSync(to) ? to.replace(/\.json$/, '-' + Date.now().toString(36) + '.json') : to);
      });
    });
  }
}

/** The same comment, seen by two computers: the latest look wins, and every earlier text is kept in order. */
function together(a, b) {
  if (!a) return b;
  const [old, late] = a.lastChanged <= b.lastChanged ? [a, b] : [b, a], texts = [];
  a.texts.concat(b.texts).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).forEach((t) => { if (!texts.length || texts[texts.length - 1][1] !== t[1]) texts.push(t); });
  return { ...late, before: late.before || old.before, texts };
}

/** Is this one of the values that sorting is made of (sortOf in chat.js)? Anything else is refused, also from a colleague's file. */
function fits(k, v) {
  const id = /^(?:([fv])\.[A-Za-z0-9]{1,40}\.(name|parent|spot)|t\.\d{1,40})$/.exec(k);
  if (!id || (id[1] === 'f' && id[2] === 'spot') || (id[1] === 'v' && id[2] === 'parent')) return false;
  if (v === null) return true;
  if (typeof v !== 'string') return false;
  if (id[2] === 'name') return v.trim().length > 0 && v.length <= 200;
  if (id[2] === 'spot') return /^\d{1,40} (\d{1,40}|-) \d{4}-\d\d-\d\dT[\d:.]{5,12}Z$/.test(v);
  return /^[A-Za-z0-9]{0,40}$/.test(v);
}

module.exports = { Record, save, fits };
