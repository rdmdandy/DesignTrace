#!/usr/bin/env node
/**
 * Builds the files that are made from other files. No bundler, no dependencies.
 *   google-sheet/Code.gs  what people paste into Google Apps Script: core/core.js, then apps-script/glue.js
 *   docs/guide.html       the 10-page guide (scripts/guide.js)
 *   design/system.html    the design system on one page (scripts/design-page.js)
 *
 *   node scripts/build.js          write them
 *   node scripts/build.js --check  exit 1 if one is out of date (used by the tests)
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');

function build() {
  return [
    '// DesignTrace - generated file, do not edit.',
    '// Edit core/core.js or apps-script/glue.js, then run: node scripts/build.js',
    '// MIT licence. Not affiliated with Figma.',
    '',
    '/**',
    ' * @OnlyCurrentDoc  Limits this script to the spreadsheet it is pasted into.',
    ' */',
    '',
    read('core/core.js'),
    read('apps-script/glue.js')
  ].join('\n');
}

module.exports = { build };

const FILES = { 'google-sheet/Code.gs': build, 'docs/guide.html': require('./guide.js'), 'design/system.html': require('./design-page.js'),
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
