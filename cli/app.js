/**
 * The DesignTrace mini app engine: a small web server on this computer that
 * serves the app screen, saves how people sort the threads, and keeps reading
 * Figma in the background. The Mac app, DesignTrace.exe and
 * `node cli/designtrace.js` all start this.
 *
 * It listens on 127.0.0.1 only, and answers only requests that carry the
 * session key. The only address it ever calls is https://api.figma.com (cli/figma.js).
 */
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const core = require('../core/core.js');
const C = require('./chat.js');
const figma = require('./figma.js');
const N = require('./suggest.js');
const page = require('./app-page.js');
const { exportCsv } = require('./export.js');

const DEFAULT_PORT = 47615;
const INTERVALS = [5, 10, 15, 30, 60];
/* Figma allows people with a View seat about 5 questions a minute, and a check asks 1 per file.
   With more than four files the timed round therefore takes its time. "Sync now" does not wait. */
const PAUSE_BETWEEN_FILES = 14000;

const nameFromLink = (link, key) => {
  const m = /figma\.com\/[a-z]+\/[A-Za-z0-9]+\/(?:branch\/[A-Za-z0-9]+\/)?([^/?#]+)/.exec(link);
  let name = '';
  try { name = m ? decodeURIComponent(m[1]).replace(/-/g, ' ').trim() : ''; } catch (e) { /* keep empty */ }
  return name.slice(0, 120) || 'Figma file ' + key.slice(0, 6);
};
const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const summary = (n) => [n.comments && count(n.comments, 'new comment'), n.replies && count(n.replies, 'reply', 'replies'), n.edited && n.edited + ' edited', n.resolved && n.resolved + ' resolved', n.reopened && n.reopened + ' reopened', n.gone && n.gone + ' no longer in Figma', n.votes && count(n.votes, 'change') + ' in votes'].filter(Boolean).join(', ') || 'Nothing new';

/** Reads one file from Figma into the record. asked: a person pressed the button. */
async function syncFile(cfg, file, fetchImpl, memory, asked) {
  const token = cfg.figmaToken, now = () => new Date().toISOString();
  const comments = await figma.comments(fetchImpl, token, file.figmaKey);
  const mem = memory[file.figmaKey] || (memory[file.figmaKey] = { off: 0 });
  const known = cfg.record.load(file.figmaKey).places, roots = comments.filter((c) => !c.parent_id && c.client_meta);
  /* a name is asked for once. Only one that says nothing, such as "Frame 12", is looked at again: someone may have named it since */
  const again = asked || Date.now() > (mem.again || 0), dull = (p) => !p.gone && !N.hint(p).length;
  const need = [...new Set(roots.map((c) => c.client_meta.node_id).filter(Boolean).map(String))].filter((id) => !known[id] || (again && dull(known[id])));
  const loose = roots.filter((c) => !c.client_meta.node_id && Number.isFinite(c.client_meta.x) && !known['c' + c.id]).map((c) => ({ id: String(c.id), x: c.client_meta.x, y: c.client_meta.y || 0 }));
  /* its name and folder: once a day. Without file_metadata:read Figma refuses, and the files are shown without folders */
  const all = memory[''] || (memory[''] = { refused: 0 });
  let folder;
  if (Date.now() > Math.max(mem.about || 0, all.refused)) {
    try { const is = await figma.about(fetchImpl, token, file.figmaKey); if (is.name) file.name = is.name; folder = is.folder; mem.about = Date.now() + 86400000; }
    catch (e) { if (e.status === 403) all.refused = Date.now() + 86400000; else mem.about = Date.now() + 3600000; }
  }
  let places = {};
  if ((need.length || loose.length) && Date.now() > mem.off) {
    try {
      places = await figma.places(fetchImpl, token, file.figmaKey, need, loose);
      mem.again = Date.now() + 2 * 86400000;
      Object.keys(places).forEach((id) => { if (known[id] && (places[id].gone || JSON.stringify(places[id]) === JSON.stringify(known[id]))) delete places[id]; });
    }
    catch (e) { mem.off = Date.now() + (e.status === 403 ? 86400 : Math.max(3600, Math.min(e.retryAfter || 0, 7 * 86400))) * 1000; }       /* names are nice to have: comments are read all the same */
  }
  return cfg.record.seen(file.figmaKey, file.name, comments, places, now(), folder);
}

function startApp(cfg, opts) {
  opts = opts || {};
  const fetchImpl = opts.fetchImpl || fetch;
  const key = opts.key || crypto.randomBytes(18).toString('hex');
  const native = !!opts.native, autostart = opts.autostart || null, log = opts.log || (() => {});
  const status = {};           // figma key -> { at, okAt, summary, problem }
  const memory = {};           // when to ask for names of artboards again
  let screenSeen = false, running = null, timer = null, nextAt = null, hurry = null, slow = false, waitUntil = 0, finish;
  const done = new Promise((resolve) => { finish = resolve; });
  if (autostart) autostart.refresh();

  const note = (k, news, problem, token = false) => {
    const at = new Date().toISOString();
    status[k] = { at, token, okAt: problem ? (status[k] || {}).okAt : at, summary: news ? summary(news) : '', problem: problem || '' };
  };
  async function check(file, asked) {
    if (Date.now() < waitUntil) return note(file.figmaKey, null, 'Figma asked us to slow down. The next try is at ' + C.clock(C.local(waitUntil)) + '.');
    const was = file.name;
    try {
      note(file.figmaKey, await syncFile(cfg, file, fetchImpl, memory, asked));
      if (file.name !== was) setting((s) => { s.files.forEach((f) => { if (f.figmaKey === file.figmaKey) f.name = file.name; }); });      /* renamed in Figma */
    }
    catch (e) {
      if (e.status === 429) waitUntil = Date.now() + Math.min(Math.max(e.retryAfter, 30), 86400) * 1000;
      note(file.figmaKey, null, e.message, e.status === 401 || e.status === 403);
    }
    const s = status[file.figmaKey];
    log(s.problem ? 'PROBLEM: ' + s.problem : count(1, 'file') + ' checked: ' + s.summary);     /* no names and no comments in the log */
  }

  /** Check every file once. Calls made while one round is running join it. */
  function syncNow(timed, asked) {
    if (timed !== true) slow = false;
    if (running) { if (!slow && hurry) hurry(); return running; }
    slow = timed === true;
    running = (async () => {
      const files = cfg.settings.files.slice();
      for (const file of files) {
        /* switched off, or stopped recording this file, since the round began */
        if (!cfg.figmaToken || cfg.settings.paused) return;
        if (!cfg.settings.files.some((f) => f.figmaKey === file.figmaKey)) continue;
        if (slow && files.length > 4 && file !== files[0]) {
          await new Promise((r) => { const t = setTimeout(r, opts.pause == null ? PAUSE_BETWEEN_FILES : opts.pause); if (opts.unref) t.unref(); hurry = () => { clearTimeout(t); r(); }; });
          hurry = null;
          if (cfg.settings.paused) return;
        }
        await check(file, asked);
      }
    })().finally(() => { running = null; });
    return running;
  }
  function schedule() {
    clearTimeout(timer);
    nextAt = null;
    if (opts.loop === false) return;
    const minutes = Math.max(1, Number(cfg.settings.interval) || 5);
    nextAt = Date.now() + minutes * 60000;
    timer = setTimeout(() => { syncNow(true).catch(() => {}).then(schedule); }, minutes * 60000);
    if (timer.unref && opts.unref) timer.unref();
  }

  const state = () => {
    const s = cfg.settings, rec = cfg.record, mine = new Map(s.files.map((f) => [f.figmaKey, f]));
    let keys = [], trouble = '';
    try { keys = rec.keys(); } catch (e) { trouble = e.message; keys = [...rec.private, ...Object.keys(rec.cache)]; }
    const files = [...new Set([...mine.keys(), ...keys])].map((k) => {
      const out = { key: k, name: mine.has(k) ? mine.get(k).name : 'Figma file ' + k.slice(0, 6), recording: mine.has(k), private: rec.private.has(k), rev: '', threads: 0, open: 0, ...(status[k] || {}) };
      try {
        const d = rec.chat(k, s.me || '');
        const record = rec.load(k);
        out.rev = record.stamp;
        out.warning = record.warning || record.kept; out.unsafe = !!record.warning;
        if (!mine.has(k)) { if (!d.threads.length && !out.warning && !out.private) return null; out.name = d.file; }
        out.threads = d.threads.length;
        out.open = d.threads.filter((t) => !t.resolved && t.items.some((m) => m.kind === 'say' && !m.gone)).length;
      } catch (e) { out.problem = trouble || e.message; }
      return out;
    }).filter(Boolean);
    return {
      version: core.FH_VERSION, figma: !!cfg.figmaToken, files, refused: s.files.length > 0 && s.files.every((f) => (status[f.figmaKey] || {}).token), syncing: !!running, paused: !!s.paused, interval: s.interval,
      nextAt: cfg.figmaToken && !s.paused && nextAt ? new Date(nextAt).toISOString() : null,
      me: s.me || '', voting: !!s.voting, record: rec.root, ownFolder: !!s.record, trouble, native, canPick: !!opts.pickFolder, noFolders: !!cfg.figmaToken && !!memory[''] && memory[''].refused > Date.now(), startAtLogin: autostart ? autostart.enabled() : null
    };
  };

  const fileOf = (k) => { if (!figma.KEY.test(String(k)) || !(cfg.settings.files.some((f) => f.figmaKey === k) || cfg.record.keys().includes(k))) throw new Error('This file is not in DesignTrace any more.'); return k; };
  const setting = (change) => { const s = cfg.settings; change(s); cfg.saveSettings(s); };

  function useFolder(dir, copy) {
    dir = String(dir || '').trim().replace(/^"(.*)"$/, '$1');
    if (dir && !path.isAbsolute(dir)) throw new Error('Enter the whole path of the folder, for example ' + (process.platform === 'win32' ? 'C:\\Users\\you\\OneDrive\\DesignTrace' : '/Users/you/DesignTrace') + '.');
    const to = dir ? path.resolve(dir) : cfg.standardFolder;
    if (to === cfg.record.root) return;
    if (dir) {
      let is; try { is = fs.statSync(to); } catch (e) { throw new Error('This folder does not exist: ' + to); }
      if (!is.isDirectory()) throw new Error('This is a file, not a folder: ' + to);
    } else fs.mkdirSync(to, { recursive: true, mode: 0o700 });
    const rec = cfg.record, active = new Map(cfg.settings.files.map((f) => [f.figmaKey, f.name]));
    let found, gone = false; try { found = rec.keys(); } catch (e) { found = [...rec.private]; gone = true; }      /* the old folder is not there: one can still leave it */
    const keys = [...new Set([...active.keys(), ...found.filter((k) => ['figma', 'sorted'].some((kind) => fs.existsSync(rec.mine(k, kind))))])];
    if (!Array.isArray(copy)) {
      const empty = !fs.readdirSync(to, { withFileTypes: true }).some((d) => d.isDirectory() && figma.KEY.test(d.name) &&
        fs.readdirSync(path.join(to, d.name)).some((n) => /^(figma|sorted)-.*\.json/.test(n)));
      return { path: to, empty, gone, files: keys.filter((key) => !gone || rec.private.has(key)).map((key) => ({ key, name: active.get(key) || rec.load(key).name || key, folder: rec.load(key).folder })) };
    }
    const selected = keys.filter((k) => copy.includes(k)), privateKeys = keys.filter((k) => !copy.includes(k));
    const probe = path.join(to, '.designtrace-' + crypto.randomBytes(4).toString('hex') + '.tmp');
    try { fs.writeFileSync(probe, ''); fs.rmSync(probe); } catch (e) { throw new Error('DesignTrace may not write in this folder: ' + to); }
    rec.copyTo(to, selected);
    rec.copyTo(cfg.standardFolder, privateKeys);
    setting((s) => {
      if (to !== cfg.standardFolder) { s.record = to; s.privateKeys = privateKeys; }
      else { delete s.record; delete s.privateKeys; }
    });
  }

  /** The person's own vote, put into Figma as an emoji. One vote per person, so an earlier one is taken away. */
  async function vote(b) {
    const s = cfg.settings, k = fileOf(b.file), token = cfg.figmaToken;
    if (!s.voting) throw new Error('Voting from here is off. Turn it on in Settings, or vote in Figma.');
    if (!s.me) throw new Error('Choose your name in Settings first, so your vote is counted once.');
    if (b.vote && !Object.prototype.hasOwnProperty.call(C.SEND, b.vote)) throw new Error('Unknown vote.');
    const c = cfg.record.load(k).comments.get(String(b.comment));
    if (!c || c.state === 'missing') throw new Error('This comment is no longer in Figma.');
    const mine = core.fhReactionsList(c.reactions).filter((r) => r.user === s.me).map((r) => r.emoji);
    const isVote = (emoji) => (C.votes({ reactions: [{ who: s.me, emoji }] })[0] || {}).key;
    try {
      if (b.vote && !mine.some((e) => isVote(e) === b.vote)) await figma.react(fetchImpl, token, k, c.id, C.SEND[b.vote]);
      for (const e of mine) if (isVote(e) && isVote(e) !== b.vote) await figma.unreact(fetchImpl, token, k, c.id, e);
    } catch (e) {
      if (e.status === 403) throw new Error('Your Figma token may only read. To vote from here, make a new token that also has file_comments:write.');
      throw e;
    }
    const file = s.files.find((f) => f.figmaKey === k);
    if (file) await check(file);
  }

  /** many: Figma may ask to slow down after a few. Then the file is added all the same, and read later. */
  async function addOne(link, many) {
    const parsed = core.fhParseFigmaUrl(link);
    if (parsed.error) throw new Error(parsed.error);
    if (!cfg.figmaToken) throw new Error('Connect Figma first.');
    if (cfg.settings.files.some((f) => f.figmaKey === parsed.key)) return { key: parsed.key, had: true };
    const file = { name: nameFromLink(link, parsed.key), figmaKey: parsed.key };
    let news = null, later = '';
    try { if (many && Date.now() < waitUntil) throw Object.assign(new Error('Waiting for Figma. It is read at the next check.'), { status: 429 }); news = await syncFile(cfg, file, fetchImpl, memory); }
    catch (e) { if (!many || e.status !== 429) throw e; waitUntil = Math.max(waitUntil, Date.now() + Math.min(Math.max(e.retryAfter || 0, 30), 86400) * 1000); later = 'Waiting for Figma. It is read at the next check.'; }
    setting((s) => { if (!s.files.some((f) => f.figmaKey === file.figmaKey)) s.files.push(file); });
    note(file.figmaKey, news, later);
    schedule();
    return { key: file.figmaKey };
  }

  /* adding a file and changing the folder never overlap: a file must not land in a folder it was not chosen for */
  let turn = Promise.resolve();
  const alone = (f) => { const p = turn.then(f); turn = p.catch(() => {}); return p; };
  const change = (dir, copy) => alone(async () => { if (running) await running; return useFolder(dir, copy); });

  const actions = {
    '/api/token': async (b) => {
      const token = String(b.token || '').trim();
      if (!token) throw new Error('Paste the token first.');
      if (!/^[\x21-\x7e]{10,400}$/.test(token)) throw new Error('This does not look like a Figma token. It starts with figd_ and has no spaces.');
      const name = await figma.me(fetchImpl, token);
      cfg.saveCredentials({ figmaToken: token });
      if (name) setting((s) => { s.me = name; });
      waitUntil = 0;
      Object.keys(memory).forEach((k) => { delete memory[k]; });      /* a new token may be allowed more */
      if (cfg.settings.files.length) syncNow().catch(() => {});
    },
    /* one link, or many pasted at once */
    '/api/add': (b) => alone(async () => {
      const links = String(b.link || '').match(/https?:\/\/\S+?(?=https?:\/\/|[\s,;]|$)/gi) || [];
      if (links.length < 2) return addOne(String(b.link || ''));
      const out = { key: '', added: 0, had: 0, failed: [], skipped: Math.max(0, links.length - 100), retry: [] };
      for (const link of links.slice(0, 100)) {
        try { const x = await addOne(link, true); out.key = out.key || x.key; if (x.had) out.had++; else out.added++; }
        catch (e) { out.retry.push(link); out.failed.push(nameFromLink(link, 'link') + ': ' + e.message); }
      }
      out.retry.push(...links.slice(100));
      if (!out.key) out.error = out.failed[0];
      return out;
    }),
    /* only stops reading Figma. What was recorded stays in the folder */
    '/api/remove': async (b) => { setting((s) => { s.files = s.files.filter((f) => f.figmaKey !== b.key); }); delete status[b.key]; },
    '/api/sync': async () => {
      if (cfg.settings.paused) throw new Error('Recording is off. Turn it on first.');
      await syncNow(false, true);
    },
    '/api/edit': async (b) => { const k = fileOf(b.file), was = cfg.record.stamp(k); const result = cfg.record.sort(k, b.patch, undefined, b.expected); return { ...result, was, rev: cfg.record.stamp(k) }; },
    '/api/vote': vote,
    '/api/folder': async (b) => change(b.path, b.copy),
    '/api/pick-folder': async () => {
      if (!opts.pickFolder) throw new Error('Type the path of the folder instead.');
      const dir = await opts.pickFolder();
      if (dir) return change(dir);
    },
    '/api/settings': async (b) => {
      if (b.interval != null && !INTERVALS.includes(Number(b.interval))) throw new Error('Choose 5, 10, 15, 30 or 60 minutes.');
      if (b.startAtLogin != null) {
        if (!autostart) throw new Error('Starting at login is offered when DesignTrace runs as an app: the Mac app, or DesignTrace.exe on Windows.');
        autostart.set(!!b.startAtLogin);
      }
      setting((s) => {
        if (b.interval != null) s.interval = Number(b.interval);
        if (b.paused != null) s.paused = !!b.paused;
        if (b.voting != null) s.voting = !!b.voting;
        if (b.me != null) s.me = String(b.me).slice(0, 200);
      });
      schedule();
      if (b.paused === false) syncNow().catch(() => {});            /* switched back on: catch up straight away */
    },
    '/api/disconnect': async () => { cfg.saveCredentials({ figmaToken: '' }); },
    /* Quit from the screen: the whole app stops, not only the window */
    '/api/quit': async () => { setTimeout(() => { finish(); if (opts.onQuit) opts.onQuit(); }, 150); }
  };

  // Keep the prepared bytes for the browser that handles the native app's download.
  const prepared = new Map();
  const HEADERS = { 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin' };
  const attach = (name) => ({ 'Content-Disposition': 'attachment; filename="DesignTrace' + path.extname(name) + '"; filename*=UTF-8\'\'' + encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16)) });
  const safeName = (s) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80) || 'DesignTrace';

  const server = http.createServer(async (req, res) => {
    const send = (code, body, type, more) => {
      res.writeHead(code, { ...HEADERS, 'Content-Type': type || 'application/json; charset=utf-8', ...more });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    try {
      /* only this computer's browser, on the address we handed out */
      if (req.headers.host !== '127.0.0.1:' + server.address().port) return send(403, { error: 'Wrong address.' });
      const url = new URL(req.url, 'http://127.0.0.1'), get = req.method === 'GET', at = url.pathname, q = (n) => url.searchParams.get(n) || '';
      if (get && at === '/api/health') return send(200, { ok: true, app: 'designtrace', version: core.FH_VERSION });
      if (get && at === '/guide') {          /* the same public page as on GitHub: needs no key */
        const guide = path.join(__dirname, '..', 'docs', 'guide.html');
        return fs.existsSync(guide) ? send(200, fs.readFileSync(guide, 'utf8'), 'text/html; charset=utf-8') : send(404, { error: 'The guide is not in this copy.' });
      }
      if (q('k') !== key) return send(403, { error: 'This page was opened with an old link. Open DesignTrace again.' });
      if (get && at === '/') {
        const nonce = crypto.randomBytes(16).toString('base64');
        return send(200, page.app({ key, native, nonce }), 'text/html; charset=utf-8', { 'Content-Security-Policy': "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" });
      }
      if (get && at === '/api/state') {
        if (!url.searchParams.has('peek') && !screenSeen) { screenSeen = true; log('The screen is open.'); }   /* asked by the screen itself, not by the icon's menu */
        return send(200, state());
      }
      if (get && at === '/api/data') { const k = fileOf(q('file')), d = cfg.record.chat(k, cfg.settings.me || ''); return send(200, { ...d, rev: cfg.record.load(k).stamp }); }
      if (get && at === '/download') {
        const ready = prepared.get(q('id'));
        if (!ready) return send(404, { error: 'Prepare the file again.' });
        return send(200, ready.html, 'text/html; charset=utf-8', ready.headers);
      }
      if (get && at === '/share') {
        const d = cfg.record.chat(fileOf(q('file')), cfg.settings.me || ''), what = q('thread') ? { thread: q('thread') } : url.searchParams.has('fn') ? { fn: q('fn') } : 'all';
        const list = C.pick(d, what), shown = q('names') === '0' ? C.hideNames({ ...d, threads: list }) : d;
        if (!list.length) return send(404, { error: 'There is nothing to share here any more.' });
        const name = safeName(what === 'all' ? shown.file : C.path(shown, what.thread ? list[0].fn : what.fn)) + '.html';
        const html = C.sharePage(shown, what, { ...page.share, now: C.local(Date.now()) }), headers = q('look') ? {} : attach(name);
        if (q('prepare')) {
          if (q('rev') && q('rev') !== cfg.record.load(d.key || q('file')).stamp) return send(200, { changed: true });      /* not what the person saw */
          const id = crypto.randomBytes(16).toString('hex');
          prepared.set(id, { html, headers });
          setTimeout(() => prepared.delete(id), 60000).unref();
          return send(200, { download: '/download?id=' + id });
        }
        return send(200, html, 'text/html; charset=utf-8', headers);
      }
      if (get && at === '/export') {
        const d = cfg.record.chat(fileOf(q('file')), cfg.settings.me || '');
        return send(200, exportCsv(d), 'text/csv; charset=utf-8', attach(safeName(d.file) + '.csv'));
      }
      if (req.method === 'POST' && Object.prototype.hasOwnProperty.call(actions, at)) {
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(415, { error: 'Unsupported request.' });
        const parts = [];
        let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 4000000) { res.setHeader('Connection', 'close'); return send(413, { error: 'Too large.' }); } parts.push(chunk); }
        let body;
        try { body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch (e) { return send(400, { error: 'Unsupported request.' }); }
        return send(200, (await actions[at](body && typeof body === 'object' ? body : {})) || {});
      }
      send(404, { error: 'Not found.' });
    } catch (e) {
      if (!res.headersSent) send(200, { error: e.message }); else res.end();
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', (e) => reject(e.code === 'EADDRINUSE'
      ? new Error('DesignTrace is already running on this computer (port ' + opts.port + ').') : e));
    server.listen(opts.port == null ? 0 : opts.port, '127.0.0.1', () => {
      if (opts.loop !== false) syncNow(true).catch(() => {}).then(schedule);
      resolve({
        url: 'http://127.0.0.1:' + server.address().port + '/?k=' + key, port: server.address().port, done, syncNow,
        close: () => { clearTimeout(timer); return new Promise((r) => { server.close(r); server.closeAllConnections && server.closeAllConnections(); }); }
      });
    });
  });
}

module.exports = { startApp, syncFile, summary, nameFromLink, DEFAULT_PORT };
