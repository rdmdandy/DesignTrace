/**
 * The DesignTrace design system, in one file. No dependencies.
 *
 * The app screen (app-page.js), the guide (docs/guide.html), the design system
 * page (design/system.html) and every icon (design/icons) are made from what is
 * here. Change it here once; do not add colours or components anywhere else.
 * The rules, in words: design/README.md
 */

/* ---------- colours ---------- */

/** The pop colours. About 10 % of any screen, never more. */
const BRAND = { ink: '#160d2e', pink: '#ff3f8e', yellow: '#ffd80d', cyan: '#1fd0f5', violet: '#6b4bff', cream: '#fffdf5' };

/** The calm 90 %: the dark greys of the React Aria site. */
const TOKENS = {
  shell: '#1b1b1b', base: '#111111', card: '#1c1c1c', raised: '#2e2e2e', hover: '#3a3a3a', field: '#0d0d0d',
  line: '#6b6b6b', faint: '#303030', text: '#f2f2f2', soft: '#b6b6b6',
  pink: BRAND.pink, 'pink-text': '#ff8dbb', yellow: BRAND.yellow, cyan: BRAND.cyan, violet: BRAND.violet, ink: BRAND.ink, cream: BRAND.cream,
  ok: '#5fd38a', 'ok-bg': '#12351f', bad: '#ff9d94', 'bad-bg': '#451a17'
};

const FONT = '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif';
const DISPLAY = '"Segoe UI Variable Display", "SF Pro Display", "Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = 'ui-monospace, Consolas, Menlo, monospace';

/* ---------- the icon: "Stacked D" (a D that is a comment bubble, in three versions) ---------- */

const D = 'M12 10H48C79 10 98 30 98 55C98 80 79 100 60 98L26 123V100H12Z';
const HOLE = 'M37 34H48C64 34 73 43 73 55C73 67 64 76 48 76H37Z';
const GREY = { ink: '#3c3a42', pink: '#8f8c97', yellow: '#cfccd6', cyan: '#b3b0bb', dots: '#77747f' };

const svg = (size, inner, defs, box) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box || '0 0 128 128'}" width="${size}" height="${size}" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;

/** Comic-book dots that grow downwards. */
function halftone(x0, y0, x1, y1, step, big, fill) {
  let s = '', row = 0;
  for (let y = y0; y <= y1; y += step, row++) {
    const r = big * (y - y0) / (y1 - y0);
    if (r > 0.4) for (let x = x0 + (row % 2 ? step / 2 : 0); x <= x1; x += step) s += `<circle cx="${+x.toFixed(1)}" cy="${+y.toFixed(1)}" r="${+r.toFixed(2)}"/>`;
  }
  return `<g fill="${fill}">${s}</g>`;
}

/** The drawing. small: for 32 px and under (thicker line, no dots, two layers). off: grey, recording is paused. */
function mark({ small, off } = {}) {
  const c = off ? { ...BRAND, ...GREY } : { ...BRAND, dots: '#c4105c' }, w = small ? 8 : 5;
  const line = `stroke="${c.ink}" stroke-width="${w}" stroke-linejoin="round"`;
  const layer = (dx, fill) => `<path transform="translate(${dx} 0)" d="${D}" fill="${fill}" ${line}/>`;
  return (small ? layer(20, c.yellow) : layer(24, c.yellow) + layer(12, c.cyan)) + layer(0, c.pink) +
    (small ? '' : `<g clip-path="url(#dt-d)">${halftone(16, 62, 100, 122, 8, 3.6, c.dots)}</g><path d="${D}" fill="none" ${line}/>`) +
    `<path d="${HOLE}" fill="${c.cream}" ${line}/>`;
}
const CLIP = `<clipPath id="dt-d"><path d="${D}"/></clipPath>`;

const icon = (size, opts) => svg(size, mark(opts), opts && opts.small ? '' : CLIP);

/** The Mac app icon: the mark on a tile, with the margin macOS expects. */
const iconMac = (size) => svg(size, `<rect x="12.5" y="12.5" width="103" height="103" rx="24" fill="${BRAND.violet}"/>` +
  `<g clip-path="url(#dt-t)">${halftone(12, 66, 120, 118, 8, 3.6, BRAND.cyan)}</g><g transform="translate(25.5 24) scale(.62)">${mark()}</g>`,
CLIP + '<clipPath id="dt-t"><rect x="12.5" y="12.5" width="103" height="103" rx="24"/></clipPath>');

/** The Mac menu bar: one colour, macOS tints it for light and dark bars. */
const iconMenuBar = (size) => svg(size, `<path d="${D}" transform="translate(22 0)" mask="url(#dt-m)"/><path fill-rule="evenodd" d="${D}${HOLE}"/>`,
  `<mask id="dt-m" maskUnits="userSpaceOnUse" x="-30" y="0" width="190" height="128"><rect x="-30" width="190" height="128" fill="#fff"/><path d="${D}" transform="translate(-22 0)" stroke="#000" stroke-width="20"/></mask>`);

/* ---------- small drawings used on screens ---------- */

const squiggle = '<svg class="squiggle" width="8" height="26" viewBox="0 0 8 26" aria-hidden="true"><path d="M4 2q5 4 0 7.500t0 7.500t0 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

const chevron = '<svg class="chev" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 5l4.5 4.500L11.5 5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** The one decoration of a page: top right, behind the title. */
function party() {
  let dots = '';
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 21; x++) {
      const r = 5.2 * (x / 20) * (1 - y / 12);
      if (r > 0.7) dots += `<circle cx="${x * 16 + (y % 2) * 8}" cy="${y * 15 + 6}" r="${+r.toFixed(1)}"/>`;
    }
  }
  return `<svg class="party" width="330" height="190" viewBox="0 0 330 190" aria-hidden="true"><g fill="${BRAND.violet}">${dots}</g>` +
    `<circle cx="262" cy="74" r="38" fill="${BRAND.pink}" stroke="${BRAND.ink}" stroke-width="5"/>` +
    `<path d="M150 52q14 -20 28 0t28 0t28 0" fill="none" stroke="${BRAND.yellow}" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M296 118l26 40h-48z" fill="${BRAND.cyan}" stroke="${BRAND.ink}" stroke-width="5" stroke-linejoin="round"/></svg>`;
}

/** Nothing in here yet: two comments on their way into a folder. */
function nothing() {
  const line = `stroke="${BRAND.ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`, bubble = 'M-34 -28H34Q42 -28 42 -20V16Q42 24 34 24H-10L-24 38V24H-34Q-42 24 -42 16V-20Q-42 -28 -34 -28Z';
  const says = (at, fill, a, b) => `<g transform="${at}"><path d="${bubble}" fill="${fill}" ${line}/><path d="M-24 -10H${a}M-24 6H${b}" fill="none" ${line}/></g>`;
  const front = 'M28 96H192Q200 96 199 104L192 158Q191 166 183 166H37Q29 166 28 158L21 104Q20 96 28 96Z';
  return `<svg class="nothing" width="220" height="176" viewBox="0 0 220 176" aria-hidden="true"><clipPath id="dt-n"><path d="${front}"/></clipPath>` +
    `<path d="M36 70Q36 62 44 62H84L98 76H176Q184 76 184 84V130H36Z" fill="#4a2fd0" ${line}/>` +
    `<g class="drop1">${says('translate(80 58) rotate(-9)', BRAND.pink, 22, 8)}</g><g class="drop2">${says('translate(144 50) rotate(8) scale(.86)', BRAND.cyan, 14, 24)}</g>` +
    `<path d="${front}" fill="${BRAND.violet}" ${line}/><g clip-path="url(#dt-n)">${halftone(26, 118, 200, 172, 9, 3.6, '#9d86ff')}</g><path d="${front}" fill="none" ${line}/>` +
    `<circle cx="186" cy="146" r="23" fill="${BRAND.yellow}" ${line}/><path d="M186 135v22M175 146h22" fill="none" ${line}/></svg>`;
}

/* ---------- styles ---------- */

const arrow = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 14 14"><path d="M2.5 5l4.5 4.500L11.5 5" fill="none" stroke="#f2f2f2" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>').replace(/'/g, '%27')}")`;

/** Colours as CSS variables, and every shared component. Sizes follow React Aria: 36 px controls, 12 px inside, 8 px corners. */
const css = `
  :root { color-scheme: dark; ${Object.entries(TOKENS).map(([k, v]) => `--${k}: ${v};`).join(' ')} --display: ${DISPLAY}; --mono: ${MONO}; }
  * { box-sizing: border-box; } [hidden] { display: none !important; }
  body { margin: 0; background: var(--shell); color: var(--text); font: 15px/1.55 ${FONT}; }
  a { color: inherit; } b { font-weight: 600; }
  :focus-visible { outline: 2px solid var(--pink-text); outline-offset: 2px; }
  h1 { font: 800 46px/1.1 var(--display); letter-spacing: -.025em; margin: 0 0 10px; }
  h2 { font: 800 23px/1.25 var(--display); letter-spacing: -.01em; margin: 40px 0 14px; }
  .lead { font-size: 17px; color: var(--soft); margin: 0 0 28px; max-width: 58ch; }
  .hint { font-size: 14px; color: var(--soft); margin: 4px 0 12px; } .hint b, .hint a { color: var(--text); }
  code { background: var(--raised); border-radius: 5px; padding: 2px 6px; font: 12.5px var(--mono); overflow-wrap: anywhere; }
  .squiggle { color: var(--pink); flex: none; } .chev { flex: none; }
  .party { position: absolute; top: 0; right: 0; pointer-events: none; }

  .card { background: var(--card); border-radius: 16px; padding: 22px 24px; margin: 0 0 14px; }
  .list { padding: 0; } .list > .row { padding: 16px 24px; border-top: 1px solid var(--faint); } .list > .row:first-child { border-top: 0; }
  .row { display: flex; gap: 10px 16px; align-items: center; } .grow { flex: 1; min-width: 0; }
  .name { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .list small { color: var(--soft); font-size: 13.5px; line-height: 1.45; display: block; }

  button, a.button { font: inherit; font-size: 14px; font-weight: 600; line-height: 20px; padding: 8px 18px; border-radius: 99px; border: 0; background: var(--raised); color: var(--text); cursor: pointer; text-decoration: none; display: inline-block; white-space: nowrap; }
  button:hover, a.button:hover { background: var(--hover); }
  button.main, a.main { background: var(--yellow); color: var(--ink); font-weight: 700; } button.main:hover, a.main:hover { background: #ffe45c; }
  button[disabled] { opacity: .5; cursor: wait; }

  input, textarea, select { font: inherit; font-size: 14px; color: inherit; }
  .field { display: block; width: 100%; margin: 6px 0 12px; background: var(--field); border: 1px solid var(--line); border-radius: 8px; padding: 8px 12px; }
  textarea.field { height: 96px; font: 12px/1.5 var(--mono); resize: vertical; } ::placeholder { color: var(--soft); opacity: .85; }

  /* drop-down: the arrow sits 12 px inside, like the text. Where the browser can (Chrome, Edge), the open list is drawn in the same style. */
  select { appearance: none; -webkit-appearance: none; height: 36px; min-width: 176px; padding: 0 38px 0 12px; border: 0; border-radius: 8px; font-weight: 500; cursor: pointer;
    background: var(--raised) ${arrow} no-repeat right 12px center; } select:hover { background-color: var(--hover); } select option { background: #2c2c2c; color: var(--text); }
  @supports (appearance: base-select) {
    select, ::picker(select) { appearance: base-select; } select { display: inline-flex; align-items: center; } select::picker-icon { display: none; }
    ::picker(select) { margin-top: 6px; padding: 4px; border: 1px solid #444; border-radius: 10px; background: #2c2c2c; box-shadow: 0 10px 28px #0008; }
    select option { min-height: 32px; padding: 0 12px 0 8px; border-radius: 8px; display: flex; align-items: center; gap: 8px; font-size: 14px; background: none; }
    select option:hover, select option:focus-visible { background: #3d3d3d; outline: 0; } select option::checkmark { content: "✓"; color: var(--pink-text); width: 14px; }
  }

  .switch { display: inline-flex; align-items: center; gap: 14px; cursor: pointer; }
  .switch input { appearance: none; -webkit-appearance: none; flex: none; width: 44px; height: 26px; margin: 0; border-radius: 99px; border: 1px solid #8a8a8a; background: var(--raised); position: relative; cursor: pointer; transition: background .15s; }
  .switch input::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #d0d0d0; transition: transform .15s; }
  .switch input:checked { background: var(--pink); border-color: var(--pink); } .switch input:checked::after { transform: translateX(18px); background: var(--ink); }
  .switch input:disabled { opacity: .5; cursor: wait; } .big { font: 800 20px/1.3 var(--display); }

  .pill { display: inline-block; border-radius: 99px; padding: 3px 11px; font-size: 12.5px; font-weight: 600; white-space: nowrap; background: var(--raised); color: var(--soft); }
  .pill.ok { background: var(--ok-bg); color: var(--ok); } .pill.bad { background: var(--bad-bg); color: var(--bad); }
  .n { width: 30px; height: 30px; flex: none; border-radius: 50%; border: 3px solid var(--ink); background: var(--raised); color: var(--text); display: inline-grid; place-items: center; font: 800 13px/1 var(--display); }
  .n.pop1 { background: var(--pink); color: var(--ink); } .n.pop2 { background: var(--yellow); color: var(--ink); } .n.pop3 { background: var(--cyan); color: var(--ink); } .n.pop4 { background: #a792ff; color: var(--ink); }
  .msg { margin: 10px 0 0; font-size: 14px; } .msg:empty { display: none; } .msg.bad { color: var(--bad); } .msg.ok { color: var(--ok); }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

/**
 * The chat. Grey, left: other people. Pink, right: the person whose copy this is.
 * Cyan: a decision. Violet: a version. Its date stands beside it, small.
 */
const chatCss = `
  .chat { display: flex; flex-direction: column; gap: 10px; } .txt { white-space: pre-wrap; overflow-wrap: anywhere; } .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .say { display: flex; gap: 10px; align-items: flex-end; max-width: min(82%, 560px); } .say.mine { align-self: flex-end; } .say.more { margin-top: -6px; }
  .av { width: 32px; height: 32px; flex: none; border-radius: 50%; display: grid; place-items: center; font: 800 12px/1 var(--display); color: var(--ink); } .say.more .av { visibility: hidden; }
  .av.t1 { background: var(--yellow); } .av.t2 { background: #a792ff; } .av.t3 { background: #ffb08a; } .av.t4 { background: #7fe0b0; } .av.t5 { background: #9cc7ff; } .av.t6 { background: #dcd3bd; } .av.ai { background: var(--text); font-size: 16px; }
  .bub { position: relative; min-width: 0; background: var(--raised); border-radius: 20px 20px 20px 6px; padding: 9px 15px 8px; } .mine .bub { background: var(--pink); color: var(--ink); border-radius: 20px 20px 6px 20px; } .say.more .bub { border-top-left-radius: 8px; } .mine.more .bub { border-radius: 20px 8px 6px 20px; } .ai .bub { box-shadow: inset 0 0 0 1.5px var(--soft); }
  .bub b, .note b { display: block; font: 700 13px/1.5 var(--display); } .bub small, .note small { display: block; font-size: 12px; line-height: 1.4; margin-top: 2px; color: var(--soft); } .mine .bub small { color: var(--ink); text-align: right; }
  .bub.gone { background: none; border: 1px dashed var(--line); } .mine .bub.gone { color: var(--text); border-color: var(--pink); } .mine .bub.gone small { color: var(--soft); }
  .old .bub { background: none; border: 1px solid var(--faint); color: var(--soft); } .mine.old .bub small { color: var(--soft); } .up { display: block; font-size: 13px; margin-top: 3px; }
  .votes { display: flex; flex-wrap: wrap; gap: 5px; margin: 6px 0 2px; } .vote { background: var(--base); color: var(--text); border-radius: 99px; padding: 2px 10px; font-size: 12.5px; } button.vote { font-weight: 400; line-height: 1.5; white-space: normal; text-align: left; } button.vote:hover { background: #3a3a3a; } .vote.me { box-shadow: inset 0 0 0 1.5px var(--pink-text); } .note .vote { display: inline-block; margin: 6px 5px 0 0; }
  .note { align-self: center; width: min(100%, 520px); background: var(--cyan); color: var(--ink); border-radius: 16px; padding: 11px 18px; margin: 6px 0; } .note b { font-size: 14px; } .note small { color: var(--ink); }
  .mark { display: flex; align-items: center; gap: 14px; margin: 10px 0 6px; font-size: 13px; } .mark::before, .mark::after { content: ""; flex: 1 0 8px; border-top: 1px solid var(--faint); }
  .tabs { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px 10px; min-width: 0; } .ver { background: var(--violet); color: #fff; white-space: normal; border-radius: 99px; padding: 5px 15px; font: 600 14px/20px ${FONT}; } button.ver { cursor: grab; } button.ver:hover { background: #5b3df0; } .ver b { font: 800 15px/1 var(--display); } .ver small { font-weight: 400; opacity: .85; } .date { color: var(--soft); font-size: 12.5px; }
  .where { align-self: flex-start; background: none; padding: 4px 0; margin: 14px 0 0 42px; font-weight: 600; font-size: 14px; } button.where:hover { background: none; text-decoration: underline; } .mark + .where { margin-top: 0; }
  .leaf { background: var(--raised); color: var(--text); border-radius: 6px; padding: 2px 8px; font-size: 12.5px; font-weight: 600; margin-right: 8px; }
  .crumbs { display: flex; flex-wrap: wrap; align-items: center; margin: 0; font-size: 13.5px; line-height: 20px; color: var(--soft); } .crumbs button { background: none; color: var(--soft); font-size: 13.5px; font-weight: 500; padding: 2px 6px; border-radius: 6px; white-space: normal; text-align: left; } .crumbs button:first-child { margin-left: -6px; } .crumbs button:hover { background: var(--raised); color: var(--text); }
  .receipt { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: -4px 0 6px 42px; font-size: 12.5px; color: var(--soft); } .receipt.right { align-self: flex-end; justify-content: flex-end; margin-left: 0; } .receipt.ok { color: var(--ok); } .receipt.ai { color: var(--text); } .go { color: var(--text); white-space: nowrap; }
  mark { background: var(--yellow); color: var(--ink); border-radius: 3px; padding: 0 1px; }
  .jumps { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0; font-size: 13px; color: var(--soft); } .jumps a { background: var(--violet); color: #fff; text-decoration: none; font: 800 12.5px/18px var(--display); border-radius: 99px; padding: 3px 11px; }
  .say:target .bub, .flash .bub, .ver:target, .ver.flash { outline: 3px solid var(--yellow); outline-offset: 2px; } .say:target, .ver:target { scroll-margin: 30vh; }
  @media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
  html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  /* Phone: bigger text, and the bubbles use the width. */
  @media (pointer: coarse) { button.vote, .addver { position: relative; } button.vote::after, .addver::after { content: ''; position: absolute; inset: -9px -3px; } }   /* small to look at, easy to press */
  @media (max-width: 900px) { .say { max-width: 94%; gap: 8px; } .say.mine { max-width: 86%; } .txt { font-size: 16px; line-height: 1.45; } .av { width: 28px; height: 28px; } .bub b { font-size: 14px; } .bub small, .note small, .vote, .receipt { font-size: 13.5px; } .up { font-size: 14px; padding: 4px 0; } .where { margin-left: 36px; font-size: 15px; } .receipt { margin-left: 36px; line-height: 1.7; }
    .mark { gap: 8px; } .date { font-size: 13px; } .jumps a { font-size: 14px; padding: 6px 14px; } .go { padding: 4px 0; } }
`;

/** Everything a shared file needs, on top of the colours above. */
const shareCss = `${chatCss}
  .shared header > svg { flex: none; } .shared header { display: flex; gap: 14px; align-items: center; padding: 16px 28px; } .shared header b { display: block; font: 800 19px/1.3 var(--display); } .shared header small { color: var(--soft); font-size: 13.5px; }
  .cols { display: grid; grid-template-columns: 250px minmax(0, 1fr); } .shared nav { padding: 20px 14px 20px 20px; position: sticky; top: 0; align-self: start; max-height: 100vh; overflow: auto; } .shared nav a { display: flex; justify-content: space-between; gap: 10px; padding: 8px 12px; border-radius: 8px; text-decoration: none; font-size: 14px; } .shared nav ul { list-style: none; margin: 0; padding: 0; } .shared nav ul ul { margin-left: 12px; padding-left: 6px; border-left: 1px solid var(--faint); } .shared nav b { display: block; padding: 8px 12px 4px; font-size: 14px; color: var(--soft); } .shared section > .crumbs { margin-top: 36px; } .shared .crumbs + h2 { margin-top: 0; } .shared nav a:hover { background: var(--raised); } .shared nav span { color: var(--soft); }
  .shared main { background: var(--base); border-radius: 16px 0 0 0; min-height: 100vh; padding: 36px 40px 80px; } .shared main > * { max-width: 760px; } .shared h1 { font-size: 36px; margin-bottom: 24px; } .shared h2 { margin-bottom: 8px; } .shared .jumps { margin-bottom: 12px; }
  @media (max-width: 760px) { .cols { grid-template-columns: minmax(0, 1fr); } .shared nav { position: static; padding: 0 12px 12px; } .shared main { border-radius: 16px 16px 0 0; padding: 24px 18px 60px; } .shared header { padding: 14px 18px; } .shared h1 { font-size: 30px; margin-bottom: 14px; } .shared h2 { font-size: 21px; margin-top: 30px; } .shared nav a { font-size: 16px; padding: 11px 12px; } }
  @media print { .shared nav { display: none; } .cols { display: block; } .say, .note, .mark, .receipt { break-inside: avoid; } .shared, .shared main { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

module.exports = { chatCss, shareCss, BRAND, TOKENS, FONT, DISPLAY, css, icon, iconMac, iconMenuBar, squiggle, chevron, party, nothing };
