/**
 * "Start DesignTrace when I log in". Off unless the person turns it on.
 *
 * macOS: one small file in ~/Library/LaunchAgents that opens the app, hidden,
 * at login. Turning it off deletes that file. Nothing else is installed.
 * Other systems: not offered yet.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const LABEL = 'io.github.rdmdandy.designtrace';
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function macAutostart(appPath, dir) {
  dir = dir || path.join(os.homedir(), 'Library', 'LaunchAgents');
  const file = path.join(dir, LABEL + '.plist');
  const plist = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
    '<plist version="1.0"><dict>\n' +
    '  <key>Label</key><string>' + LABEL + '</string>\n' +
    '  <key>ProgramArguments</key><array>\n' +
    ['/usr/bin/open', '-g', '-a', appPath, '--args', '--hidden'].map((a) => '    <string>' + xml(a) + '</string>\n').join('') +
    '  </array>\n' +
    '  <key>RunAtLoad</key><true/>\n' +
    '</dict></plist>\n';
  /* macOS runs a freshly downloaded app from a temporary copy until it is moved */
  const movable = /\/AppTranslocation\//.test(appPath) || /^\/Volumes\//.test(appPath);
  const self = {
    file,
    enabled: () => fs.existsSync(file),
    set(on) {
      if (!on) return fs.rmSync(file, { force: true });
      if (movable) throw new Error('Move DesignTrace into your Applications folder, open it from there, then turn this on.');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, plist);
    },
    /** The app was moved since this was turned on: point the login item at where it is now. */
    refresh() {
      if (!self.enabled() || movable) return;
      try { if (fs.readFileSync(file, 'utf8') !== plist) fs.writeFileSync(file, plist); } catch (e) { /* not worth stopping for */ }
    }
  };
  return self;
}

/** The start-at-login switch for this run, or null where it is not offered. */
function autostart(env, platform) {
  if (platform === 'darwin' && env.DESIGNTRACE_APP_PATH) return macAutostart(env.DESIGNTRACE_APP_PATH, env.DESIGNTRACE_LAUNCH_AGENTS);
  return null;
}

module.exports = { autostart, macAutostart, LABEL };
