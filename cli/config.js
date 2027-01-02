/**
 * Where DesignTrace keeps its own settings: a folder in your home directory.
 *
 *   ~/.designtrace/config.json         which Figma files to record, and your choices (no secrets)
 *   ~/.designtrace/credentials.json    your Figma token, readable only by you
 *   ~/.designtrace/record/             the comments and how you sorted them (cli/record.js),
 *                                      unless you chose another folder
 *
 * Nothing here is ever sent anywhere, except the token to Figma itself.
 * Set DESIGNTRACE_HOME to use another folder.
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Record, save } = require('./record.js');

class Config {
  constructor(dir) {
    this.dir = dir || process.env.DESIGNTRACE_HOME || path.join(os.homedir(), '.designtrace');
  }
  file(name) { return path.join(this.dir, name); }

  readJson(name, fallback) {
    try { return JSON.parse(fs.readFileSync(this.file(name), 'utf8')); } catch (e) {
      if (e.code === 'ENOENT') return fallback;
      throw new Error('Cannot read ' + this.file(name) + ' (' + (e.code || 'it is damaged') + '). Fix or delete that file.');   /* never its text: it may hold the token */
    }
  }
  writeJson(name, value) {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    save(this.file(name), value);                      /* 0600: only you */
  }

  get settings() {
    const s = { interval: 5, files: [], ...this.readJson('config.json', {}) };
    /* before 0.4 the standard was 10 minutes, and it was saved even if nobody chose it */
    if (!s.v && s.interval === 10) s.interval = 5;
    return s;
  }
  saveSettings(s) { this.writeJson('config.json', { ...s, v: 2 }); }

  get credentials() { return this.readJson('credentials.json', {}); }
  saveCredentials(patch) { this.writeJson('credentials.json', { ...this.credentials, ...patch }); }
  get figmaToken() { return process.env.FIGMA_TOKEN || this.credentials.figmaToken || ''; }

  /** A random number for this computer. It names its files in the record. */
  get device() {
    const s = this.settings;
    if (!/^[a-z0-9]{8}$/.test(s.device || '')) { s.device = crypto.randomBytes(4).toString('hex'); this.saveSettings(s); }
    return s.device;
  }
  get standardFolder() { return this.file('record'); }
  get record() {
    const { record: chosen, privateKeys = [] } = this.settings, root = chosen || this.standardFolder;
    if (!this.open || this.open.root !== root) this.open = new Record(root, this.device, !chosen, this.standardFolder, privateKeys);
    return this.open;
  }
}

module.exports = { Config };
