/**
 * The DesignTrace mini app engine: a small web server on this computer that
 * serves the app screen, runs the set-up steps and keeps syncing in the
 * background. The Mac app (packaging/mac) and `node cli/designtrace.js` both
 * start this.
 *
 * It listens on 127.0.0.1 only, and answers only requests that carry the
 * session key. Nothing is sent anywhere except to Google and Figma.
 */
const http = require('http');
const crypto = require('crypto');
const core = require('../core/core.js');
const google = require('./google.js');
const fs = require('fs');
const path = require('path');
const page = require('./app-page.js');

const DEFAULT_PORT = 47615;
const INTERVALS = [5, 10, 15, 30, 60];
/* Figma allows people with a View seat about 5 questions a minute, and a check asks 2 per file.
   With more than two files the timed round therefore takes its time. "Sync now" does not wait. */
const PAUSE_BETWEEN_FILES = 24000;

function startApp(cfg, engine, opts) {
  opts = opts || {};
  const fetchImpl = opts.fetchImpl || fetch;
  const key = opts.key || crypto.randomBytes(18).toString('hex');
  const native = !!opts.native;
  const status = {};           // figma key -> { at, summary, problem, threads, open }
  const syncState = {};        // per-file memory between syncs (rate-limit pauses)
  let screenSeen = false, login = null, lastError = null, running = null, timer = null, nextAt = null, hurry = null, slow = false, finish;
  const done = new Promise((resolve) => { finish = resolve; });
  const log = opts.log || (() => {});
  const autostart = opts.autostart || null;
  if (autostart) autostart.refresh();

  const ready = () => !!(cfg.googleClient && cfg.credentials.googleRefreshToken && cfg.figmaToken);
  const note = (file, r) => {
    status[file.figmaKey] = {
      at: new Date().toISOString(), summary: r.summary || '', problem: r.problem || '',
      okAt: r.problem ? (status[file.figmaKey] || {}).okAt : new Date().toISOString(),
      threads: r.counts ? r.counts.threads : (status[file.figmaKey] || {}).threads,
      open: r.counts ? r.counts.open : (status[file.figmaKey] || {}).open
    };
  };

  /** Sync every connected file once. Calls made while one is running join it. */
  function syncNow(timed) {
    if (timed !== true) slow = false;
    if (running) { if (!slow && hurry) hurry(); return running; }
    slow = timed === true;
    running = (async () => {
      /* switched off by the person: nothing is read from Figma, nothing is written to a sheet */
      if (!ready() || cfg.settings.paused) return;
      const ctx = engine.context(cfg, fetchImpl, syncState);
      const files = cfg.settings.files.slice();
      for (const file of files) {
        if (slow && files.length > 2 && file !== files[0]) {
          await new Promise((r) => { const t = setTimeout(r, opts.pause == null ? PAUSE_BETWEEN_FILES : opts.pause); if (opts.unref) t.unref(); hurry = () => { clearTimeout(t); r(); }; });
          hurry = null;
          if (cfg.settings.paused) return;
        }
        let r;
        try { r = await engine.syncFile(file, ctx); }
        catch (e) { r = { problem: e.cause ? 'Offline or Google unreachable.' : e.message }; }
        note(file, r);
        log(file.name + ': ' + (r.problem ? 'PROBLEM: ' + r.problem : r.summary));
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
    const s = cfg.settings;
    return {
      version: core.FH_VERSION, client: !!cfg.googleClient, google: !!cfg.credentials.googleRefreshToken,
      figma: !!cfg.figmaToken, interval: s.interval, bucket: core.fhBucketMode(s.bucket), syncing: !!running,
      files: s.files.map((f) => ({ key: f.figmaKey, name: f.name, sheetUrl: f.sheetUrl, figmaUrl: f.figmaUrl || 'https://www.figma.com/design/' + f.figmaKey, ...(status[f.figmaKey] || {}) })),
      nextAt: ready() && !s.paused && nextAt ? new Date(nextAt).toISOString() : null,
      folder: s.folder || null, toMove: s.folder ? s.files.filter((f) => f.folderId !== s.folder.id).length : 0,
      paused: !!s.paused, native, startAtLogin: autostart ? autostart.enabled() : null,
      error: lastError, errorStep: 'm2'
    };
  };

  const actions = {
    '/api/client': async (b) => {
      let json;
      try { json = JSON.parse(b.json); } catch (e) { throw new Error('That is not the whole JSON file. Paste everything from { to }.'); }
      const next = google.parseClient(json), before = cfg.googleClient && google.parseClient(cfg.googleClient);
      if (before && before.id !== next.id) {
        /* Google ties the sheets to the project of the client that made them */
        const same = google.projectOf(before) && google.projectOf(before) === google.projectOf(next);
        if (!same && cfg.settings.files.length && !b.sure) {
          return { confirm: 'This client is from another Google project. DesignTrace could then no longer open the ' + cfg.settings.files.length + ' sheet' + (cfg.settings.files.length > 1 ? 's' : '') + ' it already made. They stay in your Drive.' };
        }
        cfg.saveCredentials({ googleRefreshToken: '' });
      }
      cfg.saveGoogleClient(json);
    },
    '/api/token': async (b) => {
      const token = String(b.token || '').trim();
      if (!token) throw new Error('Paste the token first.');
      const res = await fetchImpl('https://api.figma.com/v1/me', { headers: { 'X-Figma-Token': token } });
      /* 403 here only means the token has no "current user" scope, which is fine */
      if (res.status === 401) throw new Error('Figma does not accept this token. Copy it again, or generate a new one.');
      cfg.saveCredentials({ figmaToken: token });
    },
    '/api/add': async (b) => {
      const added = await engine.addFile(cfg, String(b.link || ''), { fetchImpl });
      note({ figmaKey: added.figmaKey }, added);
      schedule();
      return added;
    },
    '/api/remove': async (b) => {
      const s = cfg.settings;
      s.files = s.files.filter((f) => f.figmaKey !== b.key);
      cfg.saveSettings(s);
      delete status[b.key];
    },
    /* "Refresh the look": today's widths, colours and drop-downs on a sheet made earlier. Never the text. */
    '/api/look': async (b) => {
      const file = cfg.settings.files.find((f) => f.figmaKey === b.key);
      if (!file) throw new Error('This file is not in the list any more.');
      if (running) await running;
      await engine.refreshLook(cfg, file, fetchImpl);
    },
    '/api/folder': async (b) => {
      if (b.what === 'create') await engine.createFolder(cfg, fetchImpl);
      else if (b.what === 'move') return engine.moveSheets(cfg, fetchImpl);
      else if (b.what === 'forget') { const s = cfg.settings; delete s.folder; cfg.saveSettings(s); }
      else throw new Error('Unknown request.');
    },
    '/api/sync': async () => {
      if (cfg.settings.paused) throw new Error('Recording is off. Turn it on first.');
      await syncNow();
    },
    '/api/settings': async (b) => {
      const s = cfg.settings;
      if (b.interval != null) {
        if (!INTERVALS.includes(Number(b.interval))) throw new Error('Choose 5, 10, 15, 30 or 60 minutes.');
        s.interval = Number(b.interval);
      }
      if (b.bucket != null) s.bucket = core.fhBucketMode(b.bucket);
      if (b.paused != null) s.paused = !!b.paused;
      if (b.startAtLogin != null) {
        if (!autostart) throw new Error('Starting at login is offered when DesignTrace runs as an app: the Mac app, or DesignTrace.exe on Windows.');
        autostart.set(!!b.startAtLogin);
      }
      cfg.saveSettings(s);
      schedule();
      /* switched back on, or regrouped: catch up straight away */
      if (b.bucket != null || b.paused === false) syncNow().catch(() => {});
      if (b.bucket != null && ready() && !s.paused) (async () => { await running; for (const f of s.files) await engine.showBucket(cfg, f, fetchImpl); })().catch(() => {});
    },
    '/api/disconnect': async (b) => {
      if (b.what === 'google') cfg.saveCredentials({ googleRefreshToken: '' });
      if (b.what === 'figma') cfg.saveCredentials({ figmaToken: '' });
    },
    '/api/done': async () => { setTimeout(finish, 50); },
    /* Quit from the screen: the whole app stops, not only the window */
    '/api/quit': async () => { setTimeout(() => { finish(); if (opts.onQuit) opts.onQuit(); }, 150); }
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const port = server.address().port, origin = 'http://127.0.0.1:' + port;
    const send = (code, body, type) => {
      res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    const home = () => { res.writeHead(302, { Location: native ? '/signed-in' : '/?k=' + key }); res.end(); };
    /* only this computer's browser, on the address we handed out */
    if (req.headers.host !== '127.0.0.1:' + port) return send(403, { error: 'Wrong address.' });
    try {
      if (req.method === 'GET' && url.pathname === '/api/health') return send(200, { ok: true, app: 'designtrace', version: core.FH_VERSION });
      if (req.method === 'GET' && url.pathname === '/guide') {          /* the same public page as on GitHub: needs no key */
        const guide = path.join(__dirname, '..', 'docs', 'guide.html');
        return fs.existsSync(guide) ? send(200, fs.readFileSync(guide, 'utf8'), 'text/html; charset=utf-8') : send(404, { error: 'The guide is not in this copy.' });
      }
      if (req.method === 'GET' && url.pathname === '/signed-in') {
        return send(200, '<!doctype html><meta charset="utf-8"><title>DesignTrace</title><body style="font:18px system-ui;margin:80px auto;max-width:420px;text-align:center">' +
          (lastError ? 'Google sign-in did not finish. Go back to DesignTrace to see why.' : 'Signed in. You can close this tab and go back to DesignTrace.') + '</body>', 'text/html; charset=utf-8');
      }
      if (url.pathname === '/' && url.searchParams.has('state')) {
        /* Google sends the person back here after they allow access */
        if (!login || url.searchParams.get('state') !== login.state) return send(400, 'This sign-in link is not valid any more. Go back to DesignTrace and try again.', 'text/plain; charset=utf-8');
        const code = url.searchParams.get('code'), used = login;
        login = null;
        if (!code) lastError = 'Google sign-in was cancelled.';
        else {
          const t = await google.exchangeCode(fetchImpl, google.parseClient(cfg.googleClient), code, origin, used);
          if (!t.refresh_token) lastError = 'Google did not return a lasting sign-in. Remove this app at myaccount.google.com/permissions and try again.';
          else { cfg.saveCredentials({ googleRefreshToken: t.refresh_token }); lastError = null; }
        }
        return home();
      }
      if (url.searchParams.get('k') !== key) return send(403, { error: 'This page was opened with an old link. Open DesignTrace again.' });
      if (req.method === 'GET' && url.pathname === '/') return send(200, page(key, native), 'text/html; charset=utf-8');
      if (req.method === 'GET' && url.pathname === '/api/state') {
        const s = state();
        if (!url.searchParams.has('peek')) {          /* asked by the screen itself, not by the icon's menu */
          lastError = null;
          if (!screenSeen) { screenSeen = true; log('The screen is open.'); }
        }
        return send(200, s);
      }
      if (req.method === 'GET' && url.pathname === '/google-start') {
        login = google.newLogin();
        res.writeHead(302, { Location: google.authUrl(google.parseClient(cfg.googleClient), origin, login) });
        return res.end();
      }
      if (req.method === 'POST' && actions[url.pathname]) {
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(415, { error: 'Unsupported request.' });
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (raw.length > 200000) return send(413, { error: 'Too large.' }); }
        try { return send(200, (await actions[url.pathname](JSON.parse(raw || '{}'))) || {}); }
        catch (e) { return send(200, { error: e.message, link: e.link }); }
      }
      send(404, { error: 'Not found.' });
    } catch (e) {
      lastError = e.message;
      home();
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

module.exports = { startApp, DEFAULT_PORT };
