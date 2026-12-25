#!/usr/bin/env node
/**
 * DesignTrace in the terminal: no Google account, no LLM, no dependencies.
 * Works the same on macOS, Windows and Linux (Node 20 or newer).
 *
 *   node cli/sync.js <figma-file-link>              one sync, then exit
 *   node cli/sync.js <figma-file-link> --watch 10   keep checking every 10 minutes
 *
 * Options:  --bucket day|week|hour|4h    --tz Europe/London    --out some/folder
 *
 * The Figma token is read from the FIGMA_TOKEN environment variable, or asked
 * for once when the program starts. It is never written to disk.
 *
 * Output: data/<file key>/  with workbook.json (the record) and one CSV per tab.
 * To file a comment, open Inbox.csv in Excel or Numbers, fill in the Function /
 * version / note columns, save, and close it. The next sync picks your edits up.
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const core = require('../core/core.js');
const { Workbook } = require('./workbook.js');

const API = 'https://api.figma.com';

function parseArgs(argv) {
  const out = { link: '', watch: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--watch') out.watch = Math.max(1, Number(argv[++i]) || 10);
    else if (a === '--bucket') out.bucket = argv[++i];
    else if (a === '--tz') out.timeZone = argv[++i];
    else if (a === '--out') out.dir = argv[++i];
    else if (a === '--help' || a === '-h') out.help = true;
    else if (!out.link) out.link = a;
  }
  return out;
}

/** Minimal CSV reader (quotes, commas and line breaks inside cells). */
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  /* undo the formula guard that the export adds */
  return rows.map((r) => r.map((v) => (/^'[=+\-@]/.test(v) ? v.slice(1) : v)));
}

/** Bring a person's edits from the CSV files back into the workbook. */
function readEdits(wb, dir) {
  const load = (tab) => {
    const file = path.join(dir, tab + '.csv');
    return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, 'utf8')).slice(1) : null;
  };
  const inbox = load('Inbox');
  if (inbox) {
    const typed = new Map(inbox.filter((r) => r[0]).map((r) => [String(r[0]).trim(), r]));
    wb.tabs.Inbox.forEach((row) => {
      const mine = typed.get(String(row[0]));
      if (mine) [5, 6, 7, 8].forEach((c) => { row[c] = mine[c] == null ? '' : mine[c]; });
    });
  }
  /* these two tabs belong to people: rows can be added or removed by hand */
  ['Functions', 'Versions'].forEach((tab) => {
    const rows = load(tab);
    if (rows) wb.tabs[tab] = rows.filter((r) => r.some((v) => v !== ''));
  });
}

async function figmaGet(fetchImpl, token, urlOrPath) {
  const url = urlOrPath.startsWith('http') ? urlOrPath : API + urlOrPath;
  const res = await fetchImpl(url, { headers: { 'X-Figma-Token': token } });
  if (res.status === 200) return res.json();
  const err = new Error(
    res.status === 401 || res.status === 403 ? 'Figma refused the token. It may have expired, lack the scope, or your account cannot open this file.'
      : res.status === 404 ? 'Figma cannot find this file. Check the link.'
        : res.status === 429 ? 'Figma asked us to slow down (rate limit).'
          : 'Figma answered with error ' + res.status + '.');
  err.status = res.status;
  err.retryAfter = Number(res.headers && res.headers.get && res.headers.get('retry-after')) || 0;
  throw err;
}

async function fetchFigma(fetchImpl, token, fileKey, tabs, state) {
  const base = '/v1/files/' + encodeURIComponent(fileKey);
  const comments = (await figmaGet(fetchImpl, token, base + '/comments')).comments || [];
  let versions = [];
  try {
    let next = base + '/versions', pages = tabs.Raw.length ? 1 : 5;
    while (next && pages-- > 0) {
      const page = await figmaGet(fetchImpl, token, next);
      versions = versions.concat(page.versions || []);
      next = page.pagination && page.pagination.next_page;
    }
  } catch (e) { /* optional */ }
  const frames = {};
  const need = core.fhNeededFrames(tabs, comments).slice(0, 80);
  if (need.length && Date.now() > (state.framesOffUntil || 0)) {
    try {
      const got = await figmaGet(fetchImpl, token, base + '/nodes?depth=1&ids=' + encodeURIComponent(need.join(',')));
      need.forEach((id) => {
        const n = got.nodes && got.nodes[id];
        frames[id] = (n && n.document && n.document.name) || '(frame ' + id + ')';
      });
    } catch (e) { state.framesOffUntil = Date.now() + 24 * 3600 * 1000; }
  }
  return { comments, versions, frames };
}

/**
 * One sync. Returns { summary, problem }. Never throws for network or Figma
 * trouble: the record on disk stays as it was and the next run catches up.
 */
async function runOnce(opts) {
  const dir = opts.dir;
  const file = path.join(dir, 'workbook.json');
  const wb = Workbook.load(file);
  const state = opts.state || {};
  const notes = [];
  try { readEdits(wb, dir); } catch (e) { notes.push('Could not read your CSV edits (' + e.message + ').'); }

  let figma = null, problem = '';
  try {
    figma = await fetchFigma(opts.fetchImpl || fetch, opts.token, opts.fileKey, wb.tabs, state);
  } catch (e) {
    problem = e.status ? e.message : 'Offline or Figma unreachable (' + (e.cause && e.cause.code || e.message) + ').';
    state.retryAfter = e.retryAfter || 0;
  }
  const plan = core.fhPlanSync({
    tabs: wb.read(), figma, now: opts.now || new Date().toISOString(),
    settings: { fileKey: opts.fileKey, bucket: opts.bucket, timeZone: opts.timeZone }
  });
  wb.apply(plan.ops);
  wb.save(file);
  try { wb.exportCsv(dir); } catch (e) {
    notes.push('Could not rewrite the CSV files: close them in Excel / Numbers and the next sync will.');
  }
  return { summary: plan.summary, problem, notes, counts: plan.counts };
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.link) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\n\/\*\*\n?/, '').replace(/^ \* ?/gm, ''));
    process.exitCode = args.help ? 0 : 1;
    return;
  }
  const parsed = core.fhParseFigmaUrl(args.link);
  if (parsed.error) { console.error(parsed.error); process.exitCode = 1; return; }
  const token = process.env.FIGMA_TOKEN || await ask('Figma personal access token (not saved): ');
  if (!token) { console.error('A token is needed to read the comments.'); process.exitCode = 1; return; }

  const opts = {
    token, fileKey: parsed.key, bucket: args.bucket, state: {},
    timeZone: args.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    dir: path.resolve(args.dir || path.join(__dirname, '..', 'data', parsed.key))
  };
  const stamp = () => new Date().toLocaleString('sv-SE', { timeZone: opts.timeZone }).slice(0, 16);
  const once = async () => {
    const r = await runOnce(opts);
    console.log(stamp() + '  ' + (r.problem ? 'PROBLEM: ' + r.problem + ' Will retry.' : r.summary +
      '  (' + r.counts.threads + ' threads, ' + r.counts.open + ' open)'));
    r.notes.forEach((n) => console.log('          ' + n));
    return r;
  };

  const first = await once();
  console.log('Record and CSV files: ' + opts.dir);
  /* no process.exit() here: on Windows it can crash while a network handle is closing */
  if (!args.watch) { process.exitCode = first.problem ? 2 : 0; return; }
  console.log('Checking every ' + args.watch + ' minutes. Press Ctrl+C to stop. Nothing is lost while this is off:');
  console.log('the next run reads everything Figma still has.');
  for (;;) {
    const wait = Math.max(args.watch * 60, opts.state.retryAfter || 0);
    await new Promise((r) => setTimeout(r, wait * 1000));
    await once();
  }
}

module.exports = { runOnce, parseCsv, parseArgs, fetchFigma, figmaGet };

if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
