/**
 * Where the terminal bot keeps its settings: a folder in your home directory.
 *
 *   ~/.designtrace/config.json         which Figma files go to which sheets (no secrets)
 *   ~/.designtrace/credentials.json    Figma token and Google sign-in, readable only by you
 *   ~/.designtrace/google-client.json  your own Google OAuth client (docs/GOOGLE-SETUP.md)
 *
 * Nothing here is ever sent anywhere except to Figma and Google themselves.
 * Set DESIGNTRACE_HOME to use another folder.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

class Config {
  constructor(dir) {
    this.dir = dir || process.env.DESIGNTRACE_HOME || path.join(os.homedir(), '.designtrace');
  }
  file(name) { return path.join(this.dir, name); }

  readJson(name, fallback) {
    try { return JSON.parse(fs.readFileSync(this.file(name), 'utf8')); } catch (e) {
      if (e.code === 'ENOENT') return fallback;
      throw new Error('Cannot read ' + this.file(name) + ' (' + e.message + '). Fix or delete that file.');
    }
  }
  writeJson(name, value, secret) {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    const tmp = this.file(name) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: secret ? 0o600 : 0o644 });
    fs.renameSync(tmp, this.file(name));
  }

  get settings() {
    const s = { interval: 5, bucket: 'day', files: [], ...this.readJson('config.json', {}) };
    /* before 0.4 the standard was 10 minutes, and it was saved even if nobody chose it */
    if (!s.v && s.interval === 10) s.interval = 5;
    return s;
  }
  saveSettings(s) { this.writeJson('config.json', { ...s, v: 2 }, false); }

  get credentials() { return this.readJson('credentials.json', {}); }
  saveCredentials(patch) { this.writeJson('credentials.json', { ...this.credentials, ...patch }, true); }

  get googleClient() { return this.readJson('google-client.json', null); }
  saveGoogleClient(json) { this.writeJson('google-client.json', json, true); }

  get figmaToken() { return process.env.FIGMA_TOKEN || this.credentials.figmaToken || ''; }
}

module.exports = { Config };
