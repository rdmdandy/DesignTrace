#!/usr/bin/env node
/**
 * Builds the files that are made from other files. No bundler, no dependencies.
 *   docs/guide.html       the visual guide (scripts/guide.js)
 *   design/system.html    the design system on one page (scripts/design-page.js)
 *   design/chat-prototype.html, design/shared-example.html   the app screen and a shared file, with made-up comments
 *
 *   node scripts/build.js          write them
 *   node scripts/build.js --check  exit 1 if one is out of date (used by the tests)
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');

const FILES = { 'docs/guide.html': require('./guide.js'), 'design/system.html': require('./design-page.js'),
  'design/chat-prototype.html': require('./chat-prototype.js').prototype, 'design/shared-example.html': require('./chat-prototype.js').example };

if (require.main === module) {
  const check = process.argv.includes('--check');
  Object.keys(FILES).forEach((name) => {
    const out = path.join(root, name), text = FILES[name]();
    if (check) {
      if ((fs.existsSync(out) ? read(name) : '') === text) return console.log(name + ' is up to date.');
      console.error(name + ' is out of date. Run: node scripts/build.js');
      process.exitCode = 1;
    } else {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, text);
      console.log('Wrote ' + name);
    }
  });
}
