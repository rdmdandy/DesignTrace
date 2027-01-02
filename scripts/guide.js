/**
 * Writes docs/guide.html: the visual guide, a cover and ten pages, that also
 * goes into the Windows and Mac downloads. One file, no pictures or fonts from
 * outside, prints on A4 landscape. All names and comments in it are made up.
 * Run by scripts/build.js.
 */
const t = require('../cli/theme.js');
const { FH_VERSION } = require('../core/core.js');
const REPO = 'https://github.com/rdmdandy/DesignTrace';
const VERSION = FH_VERSION.split('.').slice(0, 2).join('.');
const arrow = '<svg class="arrow" viewBox="0 0 60 24" width="60" height="24" aria-hidden="true"><path d="M2 12q8 -10 16 0t16 0t14 0M42 4l10 8l-10 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const bubble = (who, text, cls, foot) => `<div class="bubble ${cls || ''}"><b>${who}</b><span>${text}</span>${foot ? `<small>${foot}</small>` : ''}</div>`;
const n = (i) => `<span class="n pop${i}">${i}</span>`;

/* a small made-up card form, three versions of it */
const form = (kind) => {
  const f = (x, y, w, label, hot) => `<rect x="${x}" y="${y}" width="${w}" height="22" rx="5" fill="${hot ? t.BRAND.yellow : '#fff'}" stroke="${t.BRAND.ink}" stroke-width="2"/><text x="${x + 8}" y="${y + 15}">${label}</text>`;
  const inner = { 1: f(14, 34, 152, 'Card number') + f(14, 62, 152, 'Expiry') + f(14, 90, 152, 'Name on card') + f(14, 118, 70, 'CVV', 1),
    2: f(14, 34, 152, 'Card number') + f(14, 62, 72, 'Expiry') + f(94, 62, 72, 'CVV', 1) + f(14, 90, 152, 'Name on card'),
    3: f(14, 34, 152, 'Card number') + f(14, 62, 152, 'Expiry') + f(14, 90, 152, 'CVV', 1) + '<text x="14" y="134" fill="#777">side by side on desktop</text>' }[kind];
  return `<svg class="form" viewBox="0 0 180 150" role="img" aria-label="Card form, version ${kind}"><rect x="2" y="2" width="176" height="146" rx="12" fill="${t.BRAND.cream}" stroke="${t.BRAND.ink}" stroke-width="4"/><text x="14" y="24" font-weight="700">Card form</text>${inner}</svg>`;
};

const PAGES = [
  ['', `<div class="cover">${t.icon(300)}<div><h1>Remember why you designed it that way</h1>
    <p class="big">Keep designing. DesignTrace remembers why: it keeps your Figma conversations and sorts them by itself.</p>
    <p class="soft">The guide, in ten short pages. DesignTrace ${VERSION}, for Windows and Mac. Free and open source.</p></div></div>`],

  ['The reason gets lost', `<div class="two"><div>
    <p class="big">A design changes because of a conversation. The new version stays. The conversation does not.</p>
    <ul class="plain"><li>Someone resolves the comment, and Figma puts it out of sight.</li><li>By version 7, nobody remembers what was wrong with version 2.</li><li>A new person asks "why is it like this?" and the team has the same discussion again.</li></ul>
    <p>DesignTrace keeps the conversation while it happens, also after it is resolved, edited or deleted.</p></div>
    <div class="fade"><time>4 March</time>${bubble('Amy', 'I cannot find the CVV field.')}${bubble('Dee', 'Moved it beside the expiry date in v2.', 'dim', 'Resolved')}<time>3 months later</time>${bubble('New manager', 'Why is CVV beside the expiry date? Can we move it?', 'ask')}</div></div>`],

  ['Who it is for', `<p class="big">For everyone who has to explain a design, now or in six months.</p>
    <table class="who"><thead><tr><th>You are</th><th>You ask, or get asked</th><th>You do this</th></tr></thead><tbody>
    <tr><td>Product designer</td><td>"Which feedback led to v3?"</td><td>Open the function and read down to v3</td></tr>
    <tr><td>Product manager</td><td>"What is still open before we build?"</td><td>Open Status, then Open</td></tr>
    <tr><td>Design lead or manager</td><td>"Why do we have this design?"</td><td>Open Status, then Decisions, or the file someone shared</td></tr>
    <tr><td>Engineer</td><td>"Was this agreed, and by whom?"</td><td>Look at the votes under the message</td></tr>
    <tr><td>New team member</td><td>"What was tried before?"</td><td>Search design history</td></tr></tbody></table>
    <p class="soft">Only the person who runs DesignTrace installs anything. Reviewers keep commenting in Figma, and a shared file opens in any browser. It works with Figma Design files, not with FigJam, Slides or Make.</p>`],

  ['How it works', `<p class="big">You talk in Figma. The rest happens by itself.</p>
    <div class="flow"><div><span class="blob pink">${bubble('Ben', 'v1 was better on mobile.')}</span><h2>Figma</h2><p>You design, people comment and resolve, as always.</p></div>${arrow}
    <div><span class="blob violet">${t.icon(92)}</span><h2>DesignTrace</h2><p>A small app on your computer. It looks every 5 minutes while it is open, keeps every comment and sorts it.</p></div>${arrow}
    <div><span class="blob cyan"><span class="find"><b>why stacked on mobile</b><i>Card form, 04/03/2026</i></span></span><h2>You, months later</h2><p>Search, read the conversation, and share it with who asks.</p></div></div>
    <div class="facts"><p><b>Nothing to keep up.</b> No filing and no list to empty.</p><p><b>No server of ours.</b> The record is a folder on your computer.</p><p><b>No AI needed.</b> It shows what people wrote. It does not guess or summarise.</p></div>`],

  ['One decision, start to finish', `<p class="soft">A made-up example: the card form of a checkout.</p>
    <div class="story"><div><h2>v1</h2>${form(1)}</div><div class="why">${bubble('Amy', 'I cannot find the CVV field.', '', 'Agreed: Ben')}${arrow}</div>
    <div><h2>v2</h2>${form(2)}</div><div class="why">${bubble('Ben', 'On mobile this is too narrow. v1 was better there.', '', 'Agreed: Chloe')}${arrow}</div><div><h2>v3</h2>${form(3)}</div></div>
    <div class="answer"><p>Three months later, someone reads the conversation from top to bottom and knows:</p><p class="big">"v3 stacks the fields on mobile because Ben found v2 too narrow. v2 moved CVV up because Amy could not find it."</p></div>`],

  ['It sorts itself', `<p class="big">The names you already use in Figma are the functions of your product.</p>
    <div class="sort"><div><table class="names"><thead><tr><th>Section in Figma</th><th>Artboard in Figma</th><th>Comment</th></tr></thead><tbody>
    <tr><td>Checkout</td><td>Card form v2</td><td>I cannot find the CVV field.</td></tr><tr><td>Checkout</td><td>Card form, mobile</td><td>This row is too narrow.</td></tr><tr><td>Checkout</td><td>Promo code</td><td>Do we still need this?</td></tr></tbody></table>
    <p>"v2", "mobile" or "copy" at the end is left out, so all drawings of one thing stay together.</p></div>${arrow}
    <div><ul class="tree"><li><b>Checkout</b></li><li><span>Card form</span><small>2 threads</small></li><li><span>Promo code</span><small>1 thread</small></li></ul></div></div>
    <div class="facts"><p><b>Only "Frame 12"?</b> Then the biggest text on it is used. If that says nothing either, the thread is under Ungrouped. You find it by searching all the same.</p><p><b>Name it in Figma</b> and press Check Figma now in Settings: the thread moves by itself.</p><p><b>Want it different?</b> Open a function and press the pen to choose its threads. What you sorted by hand stays.</p></div>`],

  ['Find it, share it', `<div class="two even"><div class="os"><h2>Search design history</h2><p>In one conversation, one Figma file or all of them. Try:</p>
    <div class="tags"><span>cvv mobile</span><span>amy</span><span>v2</span><span>4 March</span><span>04/03/2026</span><span>resolved</span><span>promo code</span></div>
    <p class="soft">The words can be in different messages. A typo is fine, and if nothing fits you see the closest. Text that someone changed later is found too.</p></div>
    <div class="os"><h2>Share history</h2><p>One conversation, one function or the whole file becomes one small file. Email it, or put it in a shared folder.</p>
    <p>Look at it first, and hide the names of people if you want.</p><p class="soft">It opens in any browser, also on a phone. It holds no scripts and does not update. Anyone who has the file can read it.</p></div></div>
    <div class="facts"><p><b>Versions.</b> "Add a version" puts v1, v2, v3 between the messages. Click to rename, drag to move.</p><p><b>Decisions.</b> Start a reply in Figma with <code>Decision:</code> and it is listed under Decisions.</p><p><b>Back to Figma.</b> Every conversation links to its place in the design.</p></div>`],

  ['Set it up once', `<p class="big">Two steps, then you can forget about it.</p>
    <div class="four"><div>${n(1)}<h2>Connect Figma</h2><p>In Figma: your name, then Settings, Security, Generate new token. Tick only <code>file_comments:read</code>, <code>file_content:read</code> and <code>file_metadata:read</code>. Copy the token and paste it in DesignTrace.</p></div>
    <div>${n(2)}<h2>Add a Figma file</h2><p>Copy the link of your file and paste it, or many links at once. The conversations appear, already sorted. Press the file name at the top to change or add files.</p></div></div>
    <div class="facts"><p><b>It can only read.</b> With these three permissions nobody can change your design or your comments.</p><p><b>Tokens expire.</b> DesignTrace tells you. Make a new one and paste it under Settings. Comments made in between are read then.</p><p><b>Give artboards a name.</b> It is the one habit that makes the sorting better.</p></div>`],

  ['Which computer', `<div class="two even"><div class="os"><h2>Windows</h2><p class="big">Windows 10 or 11, 64-bit</p><p>Download the file that ends in <code>windows.zip</code>. Right-click it, choose Extract All, then open <b>DesignTrace.exe</b>.</p><p class="soft">Windows may say "Windows protected your PC", because the app has no paid certificate. Choose More info, then Run anyway. If your antivirus names a virus, stop and tell us.</p></div>
    <div class="os"><h2>Mac</h2><p class="big">macOS 12 Monterey or later</p><p>M1 or newer: <code>mac-apple-chip.dmg</code>. Older Macs: <code>mac-intel.dmg</code>. Apple menu, About This Mac tells you which. Open it and drag DesignTrace into Applications.</p><p class="soft">The first time, macOS asks you to confirm. Up to macOS 14: right-click, Open. From macOS 15: System Settings, Privacy &amp; Security, Open Anyway.</p></div></div>
    <div class="facts"><p><b>Nothing else to install.</b> Everything it needs is in the download.</p><p><b>Readers can use anything.</b> A shared file opens in the browser of any computer or phone.</p><p><b>Linux?</b> Run it from the source code with Node.js 20 or newer.</p></div>`],

  ['You are in control', `<div class="two"><div class="ledger"><div><h2>Stays on your computer</h2><p>The conversations, your Figma token and your settings. You can choose another folder for the conversations.</p></div><div><h2>Leaves only when you share it</h2><p>A shared file or an export. You decide who gets it.</p></div><div><h2>Comes to us</h2><p>Nothing. There is no DesignTrace server, account or tracking.</p></div></div>
    <div><div class="sw"><span class="switch"><input type="checkbox" role="switch" checked disabled aria-label="On"></span><span><b>On</b> records while the app is open.</span></div><div class="sw"><span class="switch"><input type="checkbox" role="switch" disabled aria-label="Off"></span><span><b>Off</b> asks Figma nothing.</span></div><div class="sw"><span class="pill">Quit</span><span>stops the whole app. Nothing keeps running.</span></div>
    <h2>Good to know</h2><ul class="plain"><li>After a break it catches up with everything Figma still has.</li><li>A comment that is edited or deleted between two checks cannot be recovered.</li><li>It starts with your computer only if you ask it to.</li><li>If you record what other people write, tell them.</li></ul></div></div>`],

  ['Start with your team', `<div class="two"><div><p class="big">One person runs it. Everyone can read it.</p>
    <ol class="steps"><li>${n(1)}<span>Pick one Figma file that changes a lot, and one person to run DesignTrace.</span></li><li>${n(2)}<span>In your next review, comment in Figma as usual.</span></li><li>${n(3)}<span>At the next "why?", search, and share that conversation.</span></li><li>${n(4)}<span>If more people want to run it, choose the same synced folder in Settings. Nobody overwrites anybody.</span></li></ol></div>
    <div class="pitch"><h2>For your manager</h2><p class="big">Every design decision, with the reason and the people behind it, without extra meetings or extra writing.</p><p>Free, open source, no AI costs, and the data stays with you.</p>
    <p><a href="${REPO}/releases">Download DesignTrace</a><br><a href="${REPO}">Source code and help</a></p></div></div>`]
];

const css = `${t.css}
  @page { size: A4 landscape; margin: 0; }
  html { background: var(--shell); } body { font-size: 17px; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { width: 297mm; height: 209.8mm; margin: 0 auto 24px; padding: 11mm 16mm 9mm; background: var(--base); position: relative; overflow: hidden; display: flex; flex-direction: column; break-after: page; }
  .page:last-child { break-after: auto; } .page > header, .page > footer { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: var(--soft); } .page > header span { display: flex; gap: 8px; align-items: center; }
  .page > footer { margin-top: auto; } .body { margin: auto 0; position: relative; } .party { transform: scale(.8); transform-origin: top right; opacity: .9; }
  h1 { font-size: 50px; margin: 7mm 0 0; position: relative; } h2 { font-size: 21px; margin: 0 0 6px; } p { margin: 0 0 14px; } .big { font-size: 23px; line-height: 1.4; max-width: 46ch; text-wrap: balance; } .soft { color: var(--soft); max-width: 95ch; } code { font-size: 14px; white-space: nowrap; }
  .two { display: grid; grid-template-columns: 1.1fr 1fr; gap: 16mm; align-items: center; } .two.even { grid-template-columns: 1fr 1fr; align-items: stretch; gap: 8mm; }
  .plain { padding-left: 20px; margin: 0 0 18px; } .plain li { margin: 8px 0; } .plain li::marker { color: var(--pink); }
  .bubble { background: var(--cream); color: var(--ink); border-radius: 20px 20px 20px 4px; padding: 12px 18px; max-width: 360px; display: grid; } .bubble b { font: 800 14px/1.5 var(--display); } .bubble small { font-size: 13px; opacity: .75; }
  .bubble.dim { opacity: .45; margin-left: 48px; } .bubble.ask { background: var(--pink); } .fade { display: grid; gap: 14px; justify-items: start; } time { font-size: 14px; color: var(--soft); } .fade time + .ask { margin-left: 24px; }
  table { border-collapse: collapse; width: 100%; } .who { margin: 4mm 0 8mm; } .who th { text-align: left; font-size: 14px; font-weight: 600; color: var(--soft); padding: 0 14px 8px 0; } .who td { border-top: 1px solid var(--faint); padding: 11px 14px 11px 0; } .who td:first-child { font: 800 18px/1.4 var(--display); } .who td:nth-child(2) { font-size: 19px; color: var(--yellow); }
  .arrow { color: var(--yellow); flex: none; } .flow { display: grid; grid-template-columns: 1fr auto 1fr auto 1fr; gap: 20px; align-items: start; margin: 8mm 0 10mm; } .flow .arrow { margin-top: 74px; } .flow p { margin: 0; }
  .blob { height: 172px; border-radius: 24px; border: 5px solid var(--ink); display: grid; place-items: center; margin-bottom: 16px; padding: 16px; }   .blob .bubble { border: 4px solid var(--ink); } .blob.pink { background: var(--pink); } .blob.violet { background: var(--violet); } .blob.cyan { background: var(--cyan); }
  .find { background: var(--ink); color: var(--cream); border-radius: 14px; padding: 12px 18px; display: grid; gap: 6px; } .find b { font: 800 16px/1.3 var(--display); } .find i { font-style: normal; font-size: 14px; opacity: .8; }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10mm; font-size: 16px; color: var(--soft); } .facts b { display: block; color: var(--text); font: 800 18px/1.4 var(--display); } .facts p { margin: 0; }
  .story { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr; gap: 14px; align-items: center; margin: 6mm 0 9mm; } .story .why { display: grid; gap: 12px; justify-items: center; } .story .bubble { font-size: 15px; line-height: 1.4; padding: 10px 14px; } .form { width: 100%; font: 11px sans-serif; } .story h2 { font-size: 26px; }
  .answer { background: var(--violet); border-radius: 20px; padding: 16px 26px; } .answer p { margin: 0; } .answer .big { max-width: none; font-weight: 600; }
  .steps { list-style: none; padding: 0; margin: 0; } .steps li { display: flex; gap: 14px; margin: 14px 0; } .steps .n { margin-top: -2px; }
  .names { font-size: 16px; } .names th { text-align: left; font-size: 14px; font-weight: 600; color: var(--soft); padding: 0 14px 8px 0; } .names td { border-top: 1px solid var(--faint); padding: 11px 14px 11px 0; } .names td:nth-child(-n+2) { color: var(--yellow); font-weight: 700; }
  .sort { display: grid; grid-template-columns: 1.7fr auto 1fr; gap: 24px; align-items: center; margin: 6mm 0 8mm; } .sort p { margin: 10px 0 0; font-size: 16px; }
  .tree { list-style: none; margin: 0; padding: 18px 22px; background: var(--violet); border-radius: 18px; } .tree li { display: flex; justify-content: space-between; align-items: baseline; padding: 4px 0; } .tree b { font: 800 20px/1.4 var(--display); } .tree li + li { padding-left: 22px; border-left: 3px solid var(--cream); margin-left: 6px; }
  .tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 16px; } .tags span { background: var(--violet); color: var(--cream); font-weight: 700; border-radius: 99px; padding: 4px 14px; }
  .four { display: grid; grid-template-columns: 1fr 1fr; gap: 14mm; margin: 9mm 0; } .four .n { width: 52px; height: 52px; font-size: 22px; margin-bottom: 14px; } .four p { font-size: 16px; }
  .os { background: var(--card); border-radius: 20px; padding: 24px 28px; } .os h2 { font-size: 30px; } .os .big { color: var(--yellow); } .os p:last-child { font-size: 15px; margin: 0; } .os ~ .os .big { color: var(--cyan); } .two.even { margin-bottom: 9mm; }
  .ledger > div { border-left: 6px solid var(--yellow); padding: 2px 0 2px 20px; margin: 0 0 26px; } .ledger > div:nth-child(2) { border-color: var(--cyan); } .ledger > div:nth-child(3) { border-color: var(--pink); } .ledger h2 { font-size: 24px; } .ledger p { margin: 0; }
  .sw { display: flex; gap: 14px; align-items: center; margin: 0 0 14px; } .sw > :first-child { flex: 0 0 52px; text-align: center; } .switch input:disabled { opacity: 1; cursor: default; } .two div > h2 { margin-top: 0; } .sw + h2 { margin-top: 30px !important; }
  .pitch { background: var(--pink); color: var(--ink); border-radius: 24px; padding: 28px 32px; } .pitch a { font-weight: 700; } .pitch .big { font-weight: 700; }
  .cover { display: grid; grid-template-columns: 300px 1fr; gap: 18mm; align-items: center; } .cover h1 { font-size: 68px; margin: 0 0 20px; } .first .party { transform: scale(1.25); opacity: 1; } .first { background: var(--shell); }
  @media screen and (max-width: 1130px) {
    .page { width: 100%; height: auto; min-height: 0; padding: 28px 22px 32px; margin-bottom: 14px; } .page > footer { margin-top: 28px; } .body { margin: 24px 0 0; } h1, .cover h1 { font-size: clamp(34px, 7vw, 50px); margin-top: 24px; } .party { display: none; }
    .two, .two.even, .facts, .four, .flow, .cover, .sort { grid-template-columns: minmax(0, 1fr); gap: 28px; } .flow .arrow, .sort .arrow { margin: 0 auto; transform: rotate(90deg); } .flow > div { max-width: 420px; } .cover > svg { width: 160px; height: 160px; }
    .story { grid-template-columns: minmax(0, 1fr); max-width: 340px; } .story .arrow { transform: rotate(90deg); margin: 12px; } .scroll, .two > div { min-width: 0; } .names, .who { display: block; overflow-x: auto; }
  }
  @media print { .page { margin: 0; } }`;

const page = ([title, body], i) => `<section class="page${i ? '' : ' first'}" id="p${i + 1}">${i ? '' : t.party()}
<header><span>${t.icon(24, { small: true })} DesignTrace guide</span>${i ? `<span>Page ${i + 1} of ${PAGES.length}</span>` : ''}</header>
${title ? `<h1>${title}</h1>` : ''}
<div class="body">${body}</div>
<footer><span>MIT licence. Not affiliated with Figma.</span><span>${REPO.replace('https://', '')}</span></footer></section>`;

module.exports = () => `<!doctype html>
<!-- Generated by scripts/guide.js. Change that file, then run: node scripts/build.js -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DesignTrace guide</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(t.icon(32, { small: true }))}">
<style>${css}</style></head><body>
${PAGES.map(page).join('\n')}
</body></html>
`;
module.exports.count = PAGES.length;
