#!/usr/bin/env node
/**
 * DesignTrace, fully automatic: Figma comments into Google Sheets.
 * macOS, Windows and Linux. Node 20 or newer. No dependencies, no AI.
 *
 *   node cli/designtrace.js          set up if needed (opens a page in your browser), then keep syncing
 *   node cli/designtrace.js setup    open the set-up page again (add a Figma file, sign in again)
 *   node cli/designtrace.js sync     sync every connected file once, then exit
 *   node cli/designtrace.js status   show what is connected
 *
 * Everything is stored in ~/.designtrace on this computer. See docs/GOOGLE-SETUP.md.
 */
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const core = require('../core/core.js');
const { Config } = require('./config.js');
const google = require('./google.js');
const { fetchFigma, figmaGet } = require('./sync.js');
const page = require('./setup-page.js');

const nameFromLink = (link, key) => {
  const m = /figma\.com\/[a-z]+\/[A-Za-z0-9]+\/(?:branch\/[A-Za-z0-9]+\/)?([^/?#]+)/.exec(link);
  let name = '';
  try { name = m ? decodeURIComponent(m[1]).replace(/-/g, ' ').trim() : ''; } catch (e) { /* keep empty */ }
  return name || 'Figma file ' + key.slice(0, 6);
};

function auth(cfg, fetchImpl) {
  const client = cfg.googleClient, token = cfg.credentials.googleRefreshToken;
  if (!client || !token) throw new Error('Google is not connected yet. Run: node cli/designtrace.js setup');
  return new google.GoogleAuth({ client: google.parseClient(client), refreshToken: token, fetchImpl });
}

/** One sync of one Figma file into its sheet. Never throws for Figma or network trouble. */
async function syncFile(file, ctx) {
  const book = new google.SheetBook({ id: file.sheetId, auth: ctx.auth, fetchImpl: ctx.fetchImpl });
  await book.open();
  const tabs = await book.read();
  let figma = null, problem = '';
  const state = ctx.state[file.figmaKey] || (ctx.state[file.figmaKey] = {});
  try {
    figma = await fetchFigma(ctx.fetchImpl, ctx.figmaToken, file.figmaKey, tabs, state);
  } catch (e) {
    problem = e.status ? e.message : 'Offline or Figma unreachable.';
  }
  const plan = core.fhPlanSync({
    tabs, figma, now: ctx.now || new Date().toISOString(),
    settings: { fileKey: file.figmaKey, bucket: ctx.bucket, timeZone: book.timeZone }
  });
  await book.apply(plan.ops);
  return { summary: plan.summary, problem, counts: plan.counts, writes: plan.ops.length };
}

async function syncAll(cfg, ctx, log) {
  const s = cfg.settings;
  ctx = { fetchImpl: fetch, state: {}, bucket: s.bucket, figmaToken: cfg.figmaToken, ...ctx };
  ctx.auth = ctx.auth || auth(cfg, ctx.fetchImpl);
  const results = [];
  for (const file of s.files) {
    let r;
    try { r = await syncFile(file, ctx); }
    catch (e) { r = { problem: e.cause ? 'Offline or Google unreachable.' : e.message, summary: '' }; }
    results.push(r);
    if (log) log(file.name + ': ' + (r.problem ? 'PROBLEM: ' + r.problem + ' Will retry.' : r.summary));
  }
  return results;
}

/** Connect one more Figma file: check it can be read, make its sheet, do the first sync. */
async function addFile(cfg, link, ctx) {
  const parsed = core.fhParseFigmaUrl(link);
  if (parsed.error) throw new Error(parsed.error);
  const s = cfg.settings;
  const had = s.files.find((f) => f.figmaKey === parsed.key);
  if (had) throw new Error('This file is already connected: ' + had.sheetUrl);
  const fetchImpl = ctx.fetchImpl || fetch;
  await figmaGet(fetchImpl, cfg.figmaToken, '/v1/files/' + encodeURIComponent(parsed.key) + '/comments');
  const a = ctx.auth || auth(cfg, fetchImpl);
  const name = nameFromLink(link, parsed.key);
  const book = await google.SheetBook.create({
    title: 'DesignTrace - ' + name, auth: a, fetchImpl,
    timeZone: ctx.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone
  });
  const file = { name, figmaKey: parsed.key, sheetId: book.id, sheetUrl: book.url };
  s.files.push(file);
  cfg.saveSettings(s);
  const r = await syncFile(file, { fetchImpl, auth: a, state: {}, bucket: s.bucket, figmaToken: cfg.figmaToken, now: ctx.now });
  return { ...file, summary: r.summary };
}

/* ---------- the set-up page server (this computer only) ---------- */

function startSetup(cfg, opts) {
  opts = opts || {};
  const fetchImpl = opts.fetchImpl || fetch;
  const key = crypto.randomBytes(18).toString('hex');
  let login = null, lastError = null, finish;
  const done = new Promise((resolve) => { finish = resolve; });

  const state = () => {
    const c = cfg.credentials;
    return {
      client: !!cfg.googleClient, google: !!c.googleRefreshToken, figma: !!cfg.figmaToken,
      files: cfg.settings.files.map((f) => ({ name: f.name, sheetUrl: f.sheetUrl })),
      interval: cfg.settings.interval, error: lastError, errorStep: 'm2'
    };
  };
  const actions = {
    '/api/client': async (b) => {
      let json;
      try { json = JSON.parse(b.json); } catch (e) { throw new Error('That is not the whole JSON file. Paste everything from { to }.'); }
      google.parseClient(json);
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
    '/api/add': (b) => addFile(cfg, String(b.link || ''), { fetchImpl }),
    '/api/done': async () => { setTimeout(finish, 50); }
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const origin = 'http://127.0.0.1:' + server.address().port;
    const send = (code, body, type) => {
      res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    /* only this computer's browser, on the address we handed out */
    if (req.headers.host !== '127.0.0.1:' + server.address().port) return send(403, { error: 'Wrong address.' });
    try {
      if (url.pathname === '/' && url.searchParams.has('state')) {
        /* Google sends the person back here after they allow access */
        if (!login || url.searchParams.get('state') !== login.state) return send(400, 'This sign-in link is not valid any more. Go back to the set-up page and try again.', 'text/plain; charset=utf-8');
        const code = url.searchParams.get('code'), used = login;
        login = null;
        if (!code) lastError = 'Google sign-in was cancelled.';
        else {
          const t = await google.exchangeCode(fetchImpl, google.parseClient(cfg.googleClient), code, origin, used);
          if (!t.refresh_token) lastError = 'Google did not return a lasting sign-in. Remove this app at myaccount.google.com/permissions and try again.';
          else { cfg.saveCredentials({ googleRefreshToken: t.refresh_token }); lastError = null; }
        }
        res.writeHead(302, { Location: '/?k=' + key });
        return res.end();
      }
      if (url.searchParams.get('k') !== key) return send(403, { error: 'This page was opened with an old link. Use the link printed in the terminal.' });
      if (req.method === 'GET' && url.pathname === '/') return send(200, page(key), 'text/html; charset=utf-8');
      if (req.method === 'GET' && url.pathname === '/api/state') { const s = state(); lastError = null; return send(200, s); }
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
        catch (e) { return send(200, { error: e.message }); }
      }
      send(404, { error: 'Not found.' });
    } catch (e) {
      lastError = e.message;
      res.writeHead(302, { Location: '/?k=' + key });
      res.end();
    }
  });

  return new Promise((resolve) => {
    server.listen(opts.port || 0, '127.0.0.1', () => {
      resolve({ url: 'http://127.0.0.1:' + server.address().port + '/?k=' + key, done, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* the link is printed anyway */ }
}

/* ---------- command line ---------- */

const stamp = () => new Date().toLocaleString('sv-SE').slice(0, 16);

async function runSetup(cfg) {
  const s = await startSetup(cfg);
  console.log('Set-up page (opens in your browser):\n  ' + s.url + '\nFinish the steps there, then press "Start syncing".');
  if (!process.env.DESIGNTRACE_NO_BROWSER) openBrowser(s.url);
  await s.done;
  await s.close();
}

async function main() {
  const cmd = process.argv[2] || '';
  const cfg = new Config();
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(require('fs').readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\n\/\*\*\n?/, '').replace(/^ \* ?/gm, ''));
    return;
  }
  if (cmd === 'status') {
    const s = cfg.settings;
    console.log('Settings folder: ' + cfg.dir);
    console.log('Google client: ' + (cfg.googleClient ? 'saved' : 'missing') + ' | Google sign-in: ' +
      (cfg.credentials.googleRefreshToken ? 'yes' : 'no') + ' | Figma token: ' + (cfg.figmaToken ? 'saved' : 'missing'));
    s.files.forEach((f) => console.log('  ' + f.name + '  ->  ' + f.sheetUrl));
    if (!s.files.length) console.log('  No Figma file connected yet.');
    return;
  }
  const ready = () => cfg.googleClient && cfg.credentials.googleRefreshToken && cfg.figmaToken && cfg.settings.files.length;
  if (cmd === 'setup' || (cmd === '' && !ready())) await runSetup(cfg);
  if (!ready()) { console.log('Set-up is not finished. Run this command again to continue.'); process.exitCode = 1; return; }
  if (cmd === 'setup') { console.log('Saved. Run "node cli/designtrace.js" to start syncing.'); return; }

  const log = (line) => console.log(stamp() + '  ' + line);
  const state = {};
  const results = await syncAll(cfg, { state }, log);
  if (cmd === 'sync') { process.exitCode = results.some((r) => r.problem) ? 2 : 0; return; }
  const minutes = Math.max(1, Number(cfg.settings.interval) || 10);
  console.log('Checking every ' + minutes + ' minutes. Press Ctrl+C to stop. Nothing is lost while this is off.');
  for (;;) {
    await new Promise((r) => setTimeout(r, minutes * 60000));
    try { await syncAll(cfg, { state }, log); } catch (e) { log('PROBLEM: ' + e.message); }
  }
}

module.exports = { syncFile, syncAll, addFile, startSetup, nameFromLink };

if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
