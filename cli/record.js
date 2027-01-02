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

const object = (x) => x && typeof x === 'object' && !Array.isArray(x);
const string = (x) => typeof x === 'string';
const fields = (x, names) => Object.fromEntries(names.filter((k) => Object.hasOwn(x, k)).map((k) => [k, x[k]]));
const id = (x) => string(x) && /^\d{1,40}$/.test(x);
const node = (x) => string(x) && /^[A-Za-z0-9:;-]{1,200}$/.test(x) && !Object.hasOwn(Object.prototype, x);
const date = (x) => string(x) && /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?Z$/.test(x) &&
  new Date(x).getUTCDate() === +x.slice(8, 10);      /* 30 February is no day */

/** Read only fields in the record format. Links are always rebuilt from validated ids. */
function validate(v, kind) {
  let bad = v.v !== undefined && v.v !== 1;
  const valid = (ok) => { if (!ok) bad = true; return ok; };
  if (kind === 'sorted') {
    const set = {};
    if (valid(object(v.set))) Object.entries(v.set).forEach(([k, x]) => {
      if (valid(Array.isArray(x) && x.length === 2 && fits(k, x[0]) && Number.isSafeInteger(x[1]) && x[1] >= 0)) set[k] = x;
    });
    return { value: { v: 1, set }, bad };
  }
  const places = {}, comments = [], log = [];
  const optional = (o, keys, check) => keys.every((k) => !Object.hasOwn(o, k) || check(o[k]));
  if (v.places !== undefined && valid(object(v.places))) Object.entries(v.places).forEach(([k, p]) => {
    if (valid(node(k) && object(p) && optional(p, ['frame', 'heading'], string) &&
        optional(p, ['gone', 'near'], (x) => typeof x === 'boolean') &&
        optional(p, ['above'], (x) => Array.isArray(x) && x.every(string)))) places[k] = fields(p, ['frame', 'above', 'heading', 'near', 'gone']);
  });
  if (valid(Array.isArray(v.comments))) v.comments.forEach((c) => {
    if (object(c) && c.created === '') c = { ...c, created: c.firstSeen };      /* 0.5.0 could save one without a date */
    if (!valid(object(c) && id(c.id) && id(c.threadId) && string(c.author) && date(c.created) &&
        date(c.firstSeen) && date(c.lastChanged) && ['live', 'missing'].includes(c.state) &&
        optional(c, ['resolved', 'before'], (x) => x === '' || date(x)) &&
        optional(c, ['nodeId'], (x) => x === '' || node(x)) && optional(c, ['orderId', 'reactions'], string) &&
        Array.isArray(c.texts))) return;
    const texts = c.texts.filter((x) => valid(Array.isArray(x) && x.length === 2 && date(x[0]) && string(x[1])));
    if (valid(texts.length)) {
      const comment = fields(c, ['id', 'threadId', 'author', 'created', 'resolved', 'before', 'nodeId', 'orderId', 'reactions', 'state', 'firstSeen', 'lastChanged']);
      comments.push({ ...comment, texts });
    }
  });
  if (v.log !== undefined && valid(Array.isArray(v.log))) v.log.forEach((e) => {
    if (valid(object(e) && id(e.id) && date(e.at) && ['Edited', 'Resolved', 'Reopened', 'Reaction added', 'Reaction removed', 'No longer in Figma', 'Back in Figma'].includes(e.type) &&
        optional(e, ['who', 'from', 'to', 'emoji'], string))) log.push(fields(e, ['id', 'type', 'at', 'who', 'from', 'to', 'emoji']));
  });
  valid(optional(v, ['name', 'folder'], string));
  return { value: { v: 1, name: string(v.name) ? v.name : '', folder: string(v.folder) ? v.folder : '', places, comments, log }, bad };
}

const print = (file) => { const s = fs.statSync(file); return s.size + ' ' + s.mtimeMs + ' ' + s.ino; };

class Record {
  /** root: the folder. device: this computer's random number. make: create the folder when it is missing (only for our own standard folder). */
  constructor(root, device, make, local, privateKeys) {
    this.readable = new Map(); this.checked = new Map();
    this.local = local;
    this.private = new Set(privateKeys);
    this.root = root; this.device = device; this.make = make; this.cache = {}; this.edits = {};
  }

  dir(key) { if (!KEY.test(key)) throw new Error('That is not a Figma file.'); return path.join(this.private.has(key) ? this.local : this.root, key); }
  mine(key, kind) { return path.join(this.dir(key), kind + '-' + this.device + '.json'); }
  check(key) {
    if (this.private.has(key) || fs.existsSync(this.root)) return;
    if (!this.make) throw new Error(NOT_THERE(this.root));
    fs.mkdirSync(this.root, { recursive: true, mode: 0o700 });
  }

  /** Files that have a record here, also the ones only a colleague records. */
  keys() { this.check(); return [...new Set([...this.private, ...fs.readdirSync(this.root, { withFileTypes: true }).filter((d) => d.isDirectory() && KEY.test(d.name)).map((d) => d.name)])]; }

  /** Changes whenever anyone's file changes. */
  stamp(key) {
    let names = [];
    try { names = fs.readdirSync(this.dir(key)).filter((n) => n.endsWith('.json')).sort(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const h = crypto.createHash('sha1').update(this.dir(key) + (this.edits[key] || 0));
    names.forEach((n) => { try { const s = fs.statSync(path.join(this.dir(key), n)); h.update(n + ' ' + s.size + ' ' + s.mtimeMs + '\n'); } catch (e) { /* it is being replaced */ } });
    return h.digest('hex').slice(0, 16);
  }

  /** Keep the last readable copy per writer, so recovery never republishes a colleague's records. */
  read(file, kind, writing = false) {
    let result;
    try {
      const is = print(file);                                          /* read and checked before, and not touched since */
      if (this.checked.get(file) === is) return { value: this.readable.get(file), bad: false };
      result = validate(parse(file), kind);
      if (!result.bad) { this.readable.set(file, result.value); this.checked.set(file, is); return result; }
    } catch (e) {
      if (writing && e.code && e.code !== 'ENOENT') throw new Error('Cannot read ' + path.basename(file) + '.');
    }
    let prior = this.readable.get(file);
    if (!prior) {
      try { prior = validate(parse(file + '.bak'), kind).value; } catch (e) { /* no readable backup */ }
    }
    const value = result ? result.value : prior;
    if (prior && result) {
      if (kind === 'sorted') value.set = { ...prior.set, ...value.set };
      else {
        const all = new Map(prior.comments.map((c) => [c.id, c]));
        value.comments.forEach((c) => all.set(c.id, together(all.get(c.id), c)));
        value.comments = [...all.values()];
        value.places = { ...prior.places, ...value.places };
        if (!value.name) value.name = prior.name;
      }
    }
    if (value && !prior) this.readable.set(file, value);
    return { value, bad: true };
  }
  own(key, kind) {
    const file = this.mine(key, kind);
    const { value, bad } = this.read(file, kind, true);
    if (bad && fs.existsSync(file)) {
      fs.renameSync(file, file.replace(/\.json$/, '.broken-' + Date.now()));
    }
    return value;
  }
  write(key, kind, value) {
    this.check(key);
    fs.mkdirSync(this.dir(key), { recursive: true, mode: 0o700 });
    const file = this.mine(key, kind);
    if (fs.existsSync(file)) save(file + '.bak', parse(file));
    save(file, value);
    this.readable.set(file, value); this.checked.delete(file);
    this.edits[key] = (this.edits[key] || 0) + 1;
  }

  /** Keep readable entries while a file is damaged or still syncing. */
  load(key) {
    this.check(key);
    const stamp = this.stamp(key), had = this.cache[key];
    if (had && !had.unread && had.stamp === stamp) return had;
    let names = [], name = '', folder = '', unread = 0;
    try { names = fs.readdirSync(this.dir(key)).sort(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    let warning = '', kept = '';
    const warn = (n) => { unread++; warning ||= 'Could not read all of ' + n + '.'; };
    const sources = new Set(names);
    for (const file of this.readable.keys()) {
      if (path.dirname(file) === this.dir(key)) sources.add(path.basename(file));
    }
    names.filter((n) => n.endsWith('.json.bak')).forEach((n) => sources.add(n.slice(0, -4)));
    const comments = new Map(), sorted = new Map(), log = [], places = {};
    sources.forEach((n) => {
      const kind = /^(figma|sorted)-.*\.json$/.exec(n);
      if (!kind) {
        if (/^(figma|sorted)-.*\.broken-\d+$/.test(n)) kept ||= 'Damaged file kept: ' + n.replace(/\.broken-\d+$/, '.json');
        return;
      }
      const { value: v, bad } = this.read(path.join(this.dir(key), n), kind[1]);
      if (bad) warn(n);
      if (!v) return;
      if (kind[1] === 'figma') {
        if (typeof v.name === 'string' && (!name || n === 'figma-' + this.device + '.json')) name = v.name;
        if (typeof v.folder === 'string' && v.folder && (!folder || n === 'figma-' + this.device + '.json')) folder = v.folder;
        Object.entries(v.places).forEach(([id, p]) => { if (!places[id] || places[id].gone || !N.hint(places[id]).length) places[id] = p; });
        v.log.forEach((e) => log.push(e));
        v.comments.forEach((c) => {
          if (future(c.lastChanged) || c.texts.some(([utc]) => future(utc))) warning ||= 'Check the clock for ' + n + '.';
          comments.set(c.id, together(comments.get(c.id), c));
        });
      } else Object.entries(v.set || {}).forEach(([k, x]) => {
        const old = sorted.get(k);
        if (!old || x[1] > old[1] || (x[1] === old[1] && n > old[2])) sorted.set(k, [x[0], x[1], n]);
      });
    });
    return (this.cache[key] = { stamp, name, folder, comments, sorted, log, places, unread, warning, kept });
  }

  /**
   * What Figma says now, against what this computer saw before. Returns what is new.
   * With nothing new, nothing is written. folder: undefined when it could not be read this time.
   */
  seen(key, name, comments, places, now, folder) {
    const own = this.own(key, 'figma') || { v: 1, name: '', comments: [], log: [] }, prev = {}, texts = {}, before = {};
    own.comments.forEach((c) => { texts[c.id] = c.texts; before[c.id] = c.before; prev[c.id] = { ...c, frame: '', message: c.texts[c.texts.length - 1][1] }; });
    /* an odd answer must not make our own file look damaged the next time it is read */
    const cur = comments.map(core.fhNormalizeComment).filter((c) => id(c.id) && id(c.threadId)).map((c) => ({ ...c, created: c.created || (prev[c.id] || {}).created || now, nodeId: node(c.nodeId) ? c.nodeId : '' }));
    const d = core.fhDiff(prev, cur, now, {});
    if (folder == null) folder = own.folder || '';
    const corrected = d.raw.filter((c) => prev[c.id] && Date.parse(prev[c.id].lastChanged) > Date.parse(now));
    corrected.forEach((c) => { c.lastChanged = now; });
    /* everyone's copies together may say something older, from a clock that was ahead. What Figma says now wins */
    const joined = this.load(key).comments, stale = d.raw.filter((c) => { const m = c.state === 'live' && prev[c.id] && joined.get(c.id); return m && (m.texts.at(-1)[1] !== c.message || (m.resolved || '') !== c.resolved || m.state !== 'live'); });
    stale.forEach((c) => { c.lastChanged = now; });
    const same = !corrected.length && !stale.length && own.name === name && (own.folder || '') === folder && !Object.keys(places).length && !d.events.length && d.raw.every((r) => { const p = prev[r.id]; return p && p.nodeId === r.nodeId; });
    const count = (type) => d.events.filter((e) => e.type === type).length;
    const news = { comments: count('New comment'), replies: count('Reply'), edited: count('Edited'), resolved: count('Resolved'), reopened: count('Reopened'), gone: count('No longer in Figma'), votes: count('Reaction added') + count('Reaction removed') };
    if (same && fs.existsSync(this.mine(key, 'figma'))) return news;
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
  sort(key, patch, now, expected) {
    let keys = Object.keys(patch || {});
    keys.forEach((k) => { if (!fits(k, patch[k])) throw new Error('This change could not be understood, so nothing was saved.'); });
    if (!keys.length) return;
    const all = this.load(key).sorted;
    const count = keys.length;
    if (expected) keys = keys.filter((k) => {
      const x = all.get(k);
      return x && x[1] === expected && x[2] === path.basename(this.mine(key, 'sorted'));
    });
    /* a function that someone else has used since stays */
    if (expected) {
      const used = new Set(); all.forEach((x, k) => { if (x[0] && !keys.includes(k) && (/^t\./.test(k) || /^f\..*\.parent$/.test(k))) used.add(x[0]); });
      keys = keys.filter((k) => !(patch[k] === null && k.startsWith('f.') && used.has(k.split('.')[1])));
    }
    if (!keys.length) return { skipped: true };
    const own = { v: 1, set: {}, ...this.own(key, 'sorted') };
    let at = now || Date.now();
    all.forEach((x) => { if (x[1] >= at) at = x[1] + 1; });          /* a colleague's clock may be ahead */
    own.set = { ...own.set };
    keys.forEach((k) => { own.set[k] = [patch[k], at]; });
    this.write(key, 'sorted', own);
    return { written: at, skipped: keys.length !== count };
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
            kind: 'say', id: c.id, who: c.author, at: C.local(c.created), utc: c.created, text: last[1], observed: c.texts[0][0],
            reactions: core.fhReactionsList(c.reactions).map((r) => ({ who: r.user, emoji: r.emoji })),
            ...(c.state === 'missing' ? { gone: true } : {}), ...(changed ? { revisions: c.texts.map(([utc, text], i) => ({ utc: i ? utc : c.created, at: C.local(i ? utc : c.created), text, ...(future(utc) ? { future: true } : {}) })), was: first, edited: C.local(last[0]), editedUtc: last[0] } : {})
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
  copyTo(root, keys) {
    keys.forEach((key) => {
      if (path.dirname(this.dir(key)) === root) return;
      /* ours, and the copies of ours that an earlier change of folder put beside them: together they are the history */
      const ours = new RegExp('^(figma|sorted)-' + this.device + '(-[a-z0-9]+)?\\.json$'), list = (at) => { try { return fs.readdirSync(at).filter((n) => ours.test(n)); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
      const from = this.dir(key), to = path.join(root, key), had = list(to).map((n) => fs.readFileSync(path.join(to, n), 'utf8'));
      list(from).forEach((n) => {
        if (had.includes(fs.readFileSync(path.join(from, n), 'utf8'))) return;
        fs.mkdirSync(to, { recursive: true });
        if (fs.lstatSync(to).isSymbolicLink()) throw new Error('Choose a folder without shortcuts.');
        fs.copyFileSync(path.join(from, n), path.join(to, fs.existsSync(path.join(to, n)) ? n.replace(/^(\w+)-.*$/, '$1-' + this.device + '-' + crypto.randomBytes(6).toString('hex') + '.json') : n), fs.constants.COPYFILE_EXCL);
      });
    });
  }
}

/** The same comment, seen by two computers: the latest look wins, and every earlier text is kept in order. */
const future = (utc) => Date.parse(utc) > Date.now() + 300000;   /* no two clocks are exactly the same */
function together(a, b) {
  if (!a) return b;
  const later = future(a.lastChanged) !== future(b.lastChanged) ? future(a.lastChanged) : Date.parse(a.lastChanged) <= Date.parse(b.lastChanged);
  const [old, late] = later ? [a, b] : [b, a], texts = [];
  a.texts.concat(b.texts).sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).forEach((t) => { if (!texts.length || texts[texts.length - 1][1] !== t[1]) texts.push(t); });
  // A suspect timestamp stays in history. Only the trusted writer supplies the current text.
  const winner = late.texts.at(-1);
  if (texts.at(-1)[1] !== winner[1]) {
    const index = texts.findLastIndex((x) => x[1] === winner[1]);
    texts.push(...texts.splice(index, 1));
  }
  return { ...late, before: late.before || old.before, texts };
}

/** Is this one of the values that sorting is made of (sortOf in chat.js)? Anything else is refused, also from a colleague's file. */
function fits(k, v) {
  const id = /^(?:([fv])\.[A-Za-z0-9]{1,40}\.(name|parent|spot)|t\.\d{1,40})$/.exec(k);
  if (!id || (id[1] === 'f' && id[2] === 'spot') || (id[1] === 'v' && id[2] === 'parent')) return false;
  if (v === null) return true;
  if (typeof v !== 'string') return false;
  if (id[2] === 'name') return v.trim().length > 0 && v.length <= 200;
  if (id[2] === 'spot') return date(v.split(' ')[2]) && /^\d{1,40} (\d{1,40}|-) \d{4}-\d\d-\d\dT[\d:.]{5,12}Z$/.test(v);
  return /^[A-Za-z0-9]{0,40}$/.test(v);
}

module.exports = { Record, save, fits };
