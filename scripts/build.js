#!/usr/bin/env node
/**
 * Builds google-sheet/Code.gs: the single file people paste into Google Apps Script.
 * It is just core/core.js followed by apps-script/glue.js. No bundler, no dependencies.
 *
 *   node scripts/build.js          write google-sheet/Code.gs
 *   node scripts/build.js --check  exit 1 if google-sheet/Code.gs is out of date (used by the tests)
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

if (require.main === module) {
  const out = path.join(root, 'google-sheet', 'Code.gs');
  const text = build();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n') : '';
    if (current !== text) {
      console.error('google-sheet/Code.gs is out of date. Run: node scripts/build.js');
      process.exit(1);
    }
    console.log('google-sheet/Code.gs is up to date.');
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
    console.log('Wrote google-sheet/Code.gs (' + text.split('\n').length + ' lines)');
  }
}
