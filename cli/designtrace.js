#!/usr/bin/env node
/**
 * DesignTrace, fully automatic: Figma comments into Google Sheets.
 * macOS, Windows and Linux. Node 20 or newer. No dependencies, no AI.
 *
 *   node cli/designtrace.js          start the app: set-up screen if needed, then keeps syncing until you stop it
 *   node cli/designtrace.js open     same, and always open the app screen in your browser
 *   node cli/designtrace.js sync     sync every connected file once, then exit
 *   node cli/designtrace.js status   show what is connected
 *
 * The Mac app (packaging/mac) runs this same file with Node bundled inside.
 * Everything is stored in ~/.designtrace on this computer. See docs/GOOGLE-SETUP.md.
 */
const { spawn } = require('child_process');
const core = require('../core/core.js');
const { Config } = require('./config.js');
const google = require('./google.js');
const { fetchFigma, figmaGet } = require('./sync.js');
const { startApp, DEFAULT_PORT } = require('./app.js');
const { autostart } = require('./autostart.js');

const nameFromLink = (link, key) => {
  const m = /figma\.com\/[a-z]+\/[A-Za-z0-9]+\/(?:branch\/[A-Za-z0-9]+\/)?([^/?#]+)/.exec(link);
  let name = '';
  try { name = m ? decodeURIComponent(m[1]).replace(/-/g, ' ').trim() : ''; } catch (e) { /* keep empty */ }
  return name || 'Figma file ' + key.slice(0, 6);
};

/** The link to open the file in Figma again: what was pasted, without the part after "?". */
const figmaUrl = (link, key) => (/^https:\/\/([a-z0-9-]+\.)?figma\.com\//i.test(link) ? link.split(/[?#]/)[0] : 'https://www.figma.com/design/' + key);

function auth(cfg, fetchImpl) {
  const client = cfg.googleClient, token = cfg.credentials.googleRefreshToken;
  if (!client || !token) throw new Error('Google is not connected yet. Open DesignTrace and finish the set-up steps.');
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
    timeZone: ctx.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone, bucket: core.fhBucketMode(s.bucket)
  });
  const file = { name, figmaKey: parsed.key, figmaUrl: figmaUrl(link, parsed.key), sheetId: book.id, sheetUrl: book.url };
  let notice = '';
  if (s.folder) {
    try { await google.moveToFolder({ auth: a, fetchImpl }, book.id, s.folder.id); file.folderId = s.folder.id; }
    catch (e) { notice = 'The sheet is in My Drive, not in the folder: ' + e.message; }
  }
  s.files.push(file);
  cfg.saveSettings(s);
  const r = await syncFile(file, { fetchImpl, auth: a, state: {}, bucket: s.bucket, figmaToken: cfg.figmaToken, now: ctx.now });
  return { ...file, summary: r.summary, counts: r.counts, notice };
}

/* ---------- one folder in Google Drive for the sheets ---------- */

async function createFolder(cfg, fetchImpl) {
  const folder = await google.createFolder({ auth: auth(cfg, fetchImpl), fetchImpl }, 'DesignTrace');
  const s = cfg.settings;
  s.folder = folder;
  cfg.saveSettings(s);
}

/** Moves the sheets that are not in the folder yet. Goes on after a problem and says which ones stayed. */
async function moveSheets(cfg, fetchImpl) {
  const s = cfg.settings, ctx = { auth: auth(cfg, fetchImpl), fetchImpl }, stayed = [];
  let moved = 0, first = null;
  if (!s.folder) throw new Error('Make a folder first.');
  for (const f of s.files.filter((x) => x.folderId !== s.folder.id)) {
    try { await google.moveToFolder(ctx, f.sheetId, s.folder.id); f.folderId = s.folder.id; moved++; }
    catch (e) { first = first || e; stayed.push(f.name); }
  }
  /* the list may have changed while Google was busy: only note where the sheets are now */
  const latest = cfg.settings;
  latest.files.forEach((f) => { const m = s.files.find((x) => x.sheetId === f.sheetId); if (m && m.folderId) f.folderId = m.folderId; });
  cfg.saveSettings(latest);
  if (first) { const e = new Error((moved ? moved + ' moved. ' : '') + 'Not moved: ' + stayed.join(', ') + '. ' + first.message); e.link = first.link; throw e; }
  return { moved };
}

const bookOf = (cfg, file, fetchImpl) => new google.SheetBook({ id: file.sheetId, auth: auth(cfg, fetchImpl), fetchImpl });
const refreshLook = (cfg, file, fetchImpl) => bookOf(cfg, file, fetchImpl).refreshLook(core.fhBucketMode(cfg.settings.bucket));
const showBucket = (cfg, file, fetchImpl) => bookOf(cfg, file, fetchImpl).showBucket(core.fhBucketMode(cfg.settings.bucket));

/* ---------- the app: screen + background syncing (this computer only) ---------- */

/** What one round of syncing needs. Called once per round by cli/app.js. */
function context(cfg, fetchImpl, state) {
  return { fetchImpl, auth: auth(cfg, fetchImpl), state: state || {}, bucket: cfg.settings.bucket, figmaToken: cfg.figmaToken };
}

const engine = { syncFile, addFile, context, createFolder, moveSheets, refreshLook, showBucket };

/** The app screen without the background loop. Kept for tests and scripts. */
const startSetup = (cfg, opts) => startApp(cfg, engine, { loop: false, ...opts });

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* the link is printed anyway */ }
}

/* ---------- command line ---------- */

const stamp = () => new Date().toLocaleString('sv-SE').slice(0, 16);

/** Start the app and keep it running: screen + background syncing. Returns when it could not start. */
async function runApp(cfg, alwaysOpen) {
  const env = process.env, native = !!env.DESIGNTRACE_NATIVE;
  /* started by the Mac app or DesignTrace.exe on Windows: they hold our input open, and own the screen */
  const held = native || !!env.DESIGNTRACE_HELD;
  if (env.DESIGNTRACE_LOG) {
    const out = require('fs').createWriteStream(env.DESIGNTRACE_LOG, { flags: 'w' });
    console.log = console.error = (...parts) => { out.write(parts.join(' ') + '\n'); };
  }
  const app = await startApp(cfg, engine, {
    port: env.DESIGNTRACE_PORT ? Number(env.DESIGNTRACE_PORT) : DEFAULT_PORT,
    key: /^[A-Za-z0-9]{24,80}$/.test(env.DESIGNTRACE_KEY || '') ? env.DESIGNTRACE_KEY : undefined,
    native, autostart: autostart(env, process.platform),
    onQuit: () => process.exit(0),
    log: (line) => console.log(stamp() + '  ' + line)
  });
  if (held) {
    /* the Mac app or DesignTrace.exe holds our input open; when it goes away, so do we */
    process.stdin.on('end', () => process.exit(0)).on('error', () => process.exit(0)).resume();
    console.log('DesignTrace engine ' + core.FH_VERSION + ' running on port ' + app.port);
    return;
  }
  const isReady = cfg.googleClient && cfg.credentials.googleRefreshToken && cfg.figmaToken && cfg.settings.files.length;
  console.log('DesignTrace ' + core.FH_VERSION + ' is running. Its screen:\n  ' + app.url +
    (isReady ? '\nChecking Figma every ' + cfg.settings.interval + ' minutes.' : '\nFinish the set-up steps there.') +
    '\nPress Ctrl+C to stop. Nothing is lost while it is off.');
  if ((alwaysOpen || !isReady) && !env.DESIGNTRACE_NO_BROWSER) openBrowser(app.url);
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
  if (cmd === 'sync') {
    if (!(cfg.googleClient && cfg.credentials.googleRefreshToken && cfg.figmaToken && cfg.settings.files.length)) {
      console.log('Set-up is not finished. Run "node cli/designtrace.js" first.');
      process.exitCode = 1;
      return;
    }
    const results = await syncAll(cfg, {}, (line) => console.log(stamp() + '  ' + line));
    process.exitCode = results.some((r) => r.problem) ? 2 : 0;
    return;
  }
  if (cmd && cmd !== 'open' && cmd !== 'app' && cmd !== 'setup') {
    console.log('Unknown command "' + cmd + '". Try: node cli/designtrace.js help');
    process.exitCode = 1;
    return;
  }
  await runApp(cfg, cmd === 'open' || cmd === 'setup');
}

module.exports = { syncFile, syncAll, addFile, startSetup, nameFromLink, context, engine, runApp };

if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
