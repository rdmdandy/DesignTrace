#!/usr/bin/env node
/**
 * DesignTrace: every Figma comment as a chat, sorted by function.
 * macOS, Windows and Linux. Node 20 or newer. No dependencies, no AI.
 *
 *   node cli/designtrace.js          start the app: two set-up steps, then it keeps recording until you stop it
 *   node cli/designtrace.js open     same, and always open the app screen in your browser
 *   node cli/designtrace.js sync     check every file once, then exit
 *   node cli/designtrace.js status   show what is recorded (no secrets)
 *
 * The Mac app and DesignTrace.exe run this same file with Node bundled inside.
 * Everything is stored in ~/.designtrace on this computer, or in a folder you choose.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const core = require('../core/core.js');
const { Config } = require('./config.js');
const { startApp, syncFile, summary, DEFAULT_PORT } = require('./app.js');
const { autostart } = require('./autostart.js');

function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* the link is printed anyway */ }
}

/** The normal "choose a folder" window of this computer. '' when the person cancels. */
function folderPicker(platform) {
  const windows = 'Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.Form -Property @{TopMost=$true; ShowInTaskbar=$false}; ' +
    '$d = New-Object System.Windows.Forms.FolderBrowserDialog -Property @{Description="Where should DesignTrace keep its record?"}; ' +
    'if ($d.ShowDialog($f) -eq "OK") { [Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($d.SelectedPath))) }';
  const how = { win32: ['powershell.exe', ['-NoProfile', '-STA', '-Command', windows], 'base64'], darwin: ['osascript', ['-e', 'POSIX path of (choose folder with prompt "Where should DesignTrace keep its record?")'], 'utf8'] }[platform];
  return how && (() => new Promise((resolve, reject) => {
    const out = [], run = spawn(how[0], how[1], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    run.stdout.on('data', (x) => out.push(x));
    run.on('error', () => reject(new Error('The folder window could not be opened. Paste the path of the folder instead.')));
    run.on('close', () => { const text = Buffer.concat(out).toString('utf8').trim(); resolve(how[2] === 'base64' ? Buffer.from(text, 'base64').toString('utf8') : text); });
  }));
}

const stamp = () => new Date().toLocaleString('sv-SE').slice(0, 16);

/** Start the app and keep it running: screen + background recording. */
async function runApp(cfg, alwaysOpen) {
  const env = process.env, native = !!env.DESIGNTRACE_NATIVE;
  /* started by the Mac app or DesignTrace.exe on Windows: they hold our input open, and own the screen */
  const held = native || !!env.DESIGNTRACE_HELD;
  if (env.DESIGNTRACE_LOG) {
    const out = fs.createWriteStream(env.DESIGNTRACE_LOG, { flags: 'w' });
    console.log = console.error = (...parts) => { out.write(parts.join(' ') + '\n'); };
  }
  const app = await startApp(cfg, {
    port: env.DESIGNTRACE_PORT ? Number(env.DESIGNTRACE_PORT) : DEFAULT_PORT,
    key: /^[A-Za-z0-9]{24,80}$/.test(env.DESIGNTRACE_KEY || '') ? env.DESIGNTRACE_KEY : undefined,
    native, autostart: autostart(env, process.platform), pickFolder: folderPicker(process.platform),
    onQuit: () => process.exit(0),
    log: (line) => console.log(stamp() + '  ' + line)
  });
  if (held) {
    /* the Mac app or DesignTrace.exe holds our input open; when it goes away, so do we */
    process.stdin.on('end', () => process.exit(0)).on('error', () => process.exit(0)).resume();
    console.log('DesignTrace engine ' + core.FH_VERSION + ' running on port ' + app.port);
    return;
  }
  const isReady = cfg.figmaToken && cfg.settings.files.length;
  console.log('DesignTrace ' + core.FH_VERSION + ' is running. Its screen:\n  ' + app.url +
    (isReady ? '\nChecking Figma every ' + cfg.settings.interval + ' minutes.' : '\nFinish the two set-up steps there.') +
    '\nPress Ctrl+C to stop. The next start reads everything Figma still has.');
  if ((alwaysOpen || !isReady) && !env.DESIGNTRACE_NO_BROWSER) openBrowser(app.url);
}

async function main() {
  const cmd = process.argv[2] || '', cfg = new Config();
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\r?\n\/\*\*\r?\n?/, '').replace(/^ \* ?/gm, ''));
  } else if (cmd === 'status') {
    console.log('Settings folder: ' + cfg.dir + '\nRecord folder: ' + cfg.record.root + '\nFigma token: ' + (cfg.figmaToken ? 'saved' : 'missing'));
    cfg.settings.files.forEach((f) => console.log('  ' + f.name + '  ' + cfg.record.chat(f.figmaKey, '').threads.length + ' threads'));
    if (!cfg.settings.files.length) console.log('  No Figma file added yet.');
  } else if (cmd === 'sync') {
    if (!cfg.figmaToken || !cfg.settings.files.length) { console.log('Set-up is not finished. Run "node cli/designtrace.js" first.'); process.exitCode = 1; return; }
    const memory = {};
    for (const file of cfg.settings.files) {
      try { console.log(stamp() + '  ' + file.name + ': ' + summary(await syncFile(cfg, file, fetch, memory))); }
      catch (e) { console.log(stamp() + '  ' + file.name + ': PROBLEM: ' + e.message); process.exitCode = 2; }
    }
  } else if (cmd && !['open', 'app', 'setup'].includes(cmd)) {
    console.log('Unknown command "' + cmd + '". Try: node cli/designtrace.js help');
    process.exitCode = 1;
  } else await runApp(cfg, cmd === 'open' || cmd === 'setup');
}

module.exports = { runApp, folderPicker };

if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
