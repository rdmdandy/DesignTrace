#!/usr/bin/env node
/**
 * Draws every icon file in design/icons from the one drawing in cli/theme.js.
 *
 *   node scripts/icons.js     needs Chrome or Edge on this computer; nothing is downloaded
 *
 * Run it after changing the icon, and commit the result. The Windows and Mac
 * builds only copy these files, so they need no drawing tools.
 */
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { icon, iconMac, iconMenuBar } = require('../cli/theme.js');

const out = path.join(__dirname, '..', 'design', 'icons');
const svgs = {
  'icon.svg': icon(512), 'icon-small.svg': icon(32, { small: true }), 'icon-off.svg': icon(32, { small: true, off: true }),
  'icon-mac.svg': iconMac(1024), 'icon-menubar.svg': iconMenuBar(36)
};
const pngs = [];
[16, 20, 24, 32, 40, 48, 64, 128, 256].forEach((s) => pngs.push(['icon-' + s + '.png', s, s > 32 ? 'icon.svg' : 'icon-small.svg']));
[16, 20, 24, 32, 40, 48].forEach((s) => pngs.push(['off-' + s + '.png', s, 'icon-off.svg']));
[16, 32, 64, 128, 256, 512, 1024].forEach((s) => pngs.push(['mac-' + s + '.png', s, 'icon-mac.svg']));
[18, 36].forEach((s) => pngs.push(['menubar-' + s + '.png', s, 'icon-menubar.svg']));

module.exports = { svgs, pngs, out };
if (require.main !== module) return;

fs.mkdirSync(out, { recursive: true });
Object.keys(svgs).forEach((f) => fs.writeFileSync(path.join(out, f), svgs[f] + '\n'));

const page = `<!doctype html><script>
const S = ${JSON.stringify(svgs)}, P = ${JSON.stringify(pngs)};
(async () => {
  for (const [file, size, from] of P) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(S[from].replace(/width="\\d+" height="\\d+"/, 'width="' + size + '" height="' + size + '"'));
    await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(img, 0, 0, size, size);
    await fetch('/' + file, { method: 'POST', body: await new Promise((r) => c.toBlob(r)) });
  }
  await fetch('/done', { method: 'POST' });
})();
</script>`;

const browsers = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const browser = browsers.find((b) => b && fs.existsSync(b));
if (!browser) { console.error('Chrome or Edge was not found. Set CHROME to its path.'); process.exit(1); }

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'designtrace-icons-'));
let child;
const stop = (code) => { if (child) child.kill(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* the system clears it */ } process.exit(code); }, 800); };
const server = http.createServer(async (req, res) => {
  if (req.method === 'GET') { res.setHeader('Content-Type', 'text/html'); return res.end(req.url === '/' ? page : ''); }
  const parts = [];
  for await (const c of req) parts.push(c);
  res.end();
  const name = req.url.slice(1);
  if (name === 'done') { console.log('Wrote ' + (pngs.length + Object.keys(svgs).length) + ' files to design/icons'); return stop(0); }
  if (pngs.some((p) => p[0] === name)) fs.writeFileSync(path.join(out, name), Buffer.concat(parts));
}).listen(0, '127.0.0.1', () => {
  child = spawn(browser, ['--headless=new', '--no-first-run', '--user-data-dir=' + profile, 'http://127.0.0.1:' + server.address().port + '/'], { stdio: 'ignore' });
});
setTimeout(() => { console.error('The browser did not answer.'); stop(1); }, 30000);
