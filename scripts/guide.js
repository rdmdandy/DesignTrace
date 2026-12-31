/**
 * Writes docs/guide.html: the 10-page guide (cover and nine pages) that also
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
  ['', `<div class="cover">${t.icon(300)}<div><h1>Why do we have<br>this design?</h1>
    <p class="big">DesignTrace keeps the answer. It turns the comments your team already writes in Figma into a decision log, version by version.</p>
    <p class="soft">The guide, in 9 short pages. DesignTrace ${VERSION}, for Windows and Mac. Free and open source.</p></div></div>`],

  ['The reason gets lost', `<div class="two"><div>
    <p class="big">A design changes because of a conversation. The new version stays. The conversation does not.</p>
    <ul class="plain"><li>Someone resolves the comment, and Figma puts it out of sight.</li><li>By version 7, nobody remembers what was wrong with version 2.</li><li>A new person asks "why is it like this?" and the team has the same discussion again.</li></ul>
    <p>DesignTrace writes the conversation down while it happens, and keeps it after it is resolved.</p></div>
    <div class="fade"><time>4 March</time>${bubble('Amy', 'I cannot find the CVV field.')}${bubble('Dee', 'Moved it beside the expiry date in v2.', 'dim', 'Resolved')}<time>3 months later</time>${bubble('New manager', 'Why is CVV beside the expiry date? Can we move it?', 'ask')}</div></div>`],

  ['Who it is for', `<p class="big">For everyone who has to explain a design, now or in six months.</p>
    <table class="who"><thead><tr><th>You are</th><th>You get asked, or you ask</th><th>You look in</th></tr></thead><tbody>
    <tr><td>Product designer</td><td>"Which feedback led to v3?"</td><td>Timeline, filtered by function</td></tr>
    <tr><td>Product manager</td><td>"What is still open before we build?"</td><td>Inbox, filtered by Open</td></tr>
    <tr><td>Design lead or manager</td><td>"Why do we have this design?"</td><td>Timeline: version, comment, next version</td></tr>
    <tr><td>Engineer</td><td>"Was this agreed, and by whom?"</td><td>Inbox, the Agreed by column</td></tr>
    <tr><td>New team member</td><td>"What was tried before?"</td><td>Functions and Versions</td></tr></tbody></table>
    <p class="soft">Only the person who runs DesignTrace installs anything. Reviewers keep commenting in Figma, and readers only need the Google Sheet. It works with Figma Design files, not with FigJam, Slides or Make.</p>`],

  ['How it works', `<p class="big">You talk in Figma. The record keeps itself.</p>
    <div class="flow"><div><span class="blob pink">${bubble('Ben', 'v1 was better on mobile.')}</span><h2>Figma</h2><p>Comments, replies, resolves and version names.</p></div>${arrow}
    <div><span class="blob violet">${t.icon(92)}</span><h2>DesignTrace</h2><p>A small app on your computer. It looks every 5 minutes while it is open.</p></div>${arrow}
    <div><span class="blob cyan"><span class="mini"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></span><h2>Google Sheet</h2><p>One sheet per Figma file, in your own Google Drive.</p></div></div>
    <div class="facts"><p><b>No AI.</b> It copies what people wrote. It does not guess or summarise.</p><p><b>No server of ours.</b> Comments go from Figma to your sheet, and nowhere else.</p><p><b>Read only in Figma.</b> It cannot change your design or your comments.</p></div>`],

  ['One decision, start to finish', `<p class="soft">A made-up example: the card form of a checkout.</p>
    <div class="story"><div><h2>v1</h2>${form(1)}</div><div class="why">${bubble('Amy', 'I cannot find the CVV field.', '', 'Agreed: Ben')}${arrow}</div>
    <div><h2>v2</h2>${form(2)}</div><div class="why">${bubble('Ben', 'On mobile this is too narrow. v1 was better there.', '', 'Agreed: Chloe')}${arrow}</div><div><h2>v3</h2>${form(3)}</div></div>
    <div class="answer"><p>Three months later, in the Timeline tab:</p><p class="big">"v3 stacks the fields on mobile because Ben found v2 too narrow. v2 moved CVV up because Amy could not find it."</p></div>`],

  ['Your sheet', `<p class="big">Type in one place, and only when a comment matters. The rest builds itself.</p>
    <div class="sort"><div><table class="sheet"><thead><tr><th>From</th><th>Comment</th><th class="y">Function</th></tr></thead><tbody>
    <tr><td>Amy</td><td>I cannot find the CVV field.</td><td class="y">Checkout / Card form</td></tr><tr><td>Ben</td><td>Can we show the card logos?</td><td class="y">Checkout / Card form</td></tr><tr><td>Chloe</td><td>Do we still need promo codes?</td><td class="y">Checkout / Promo code</td></tr></tbody></table>
    <p><b>Inbox:</b> you type a Function. A slash makes a level.</p></div>${arrow}
    <div><ul class="tree"><li><b>Checkout</b></li><li><span>Card form</span><small>2 comments</small></li><li><span>Promo code</span><small>1 comment</small></li></ul><p><b>Functions:</b> the tree of your product appears at the next sync.</p></div></div>
    <div class="alltabs"><p><b>Start here</b>This help, in the sheet</p><p class="you"><b>Inbox</b>Every comment. Yellow columns are yours</p><p><b>Functions</b>The tree, with counts</p><p><b>Versions</b>v1, v2 and what caused them</p><p><b>Timeline</b>The story. Open it at "why?"</p><p><b>Log, Raw</b>Full history. Leave alone</p></div>
    <p class="soft">DesignTrace makes all these tabs for you. Move, rename, colour or hide them as you like, and add your own. Only leave the columns inside them where they are.</p>`],

  ['Set it up once', `<p class="big">Four steps on one screen. The app shows a picture and a link for each.</p>
    <div class="four"><div>${n(1)}<h2>Your own Google client</h2><p>The long one: about 10 minutes in Google Cloud. If you do not use a company account, add yourself as a <b>test user</b>, or Google will block the sign-in.</p></div>
    <div>${n(2)}<h2>Sign in with Google</h2><p>You allow DesignTrace to use only the sheets and the folder it makes itself.</p></div>
    <div>${n(3)}<h2>Your Figma token</h2><p>In Figma, tick only three read permissions: comments, versions and file content.</p></div>
    <div>${n(4)}<h2>A Figma link</h2><p>Paste the link of your file. Its sheet is made and filled.</p></div></div>
    <p>Lost a link, or want to change something? Open <b>Set-up steps</b>: every finished step opens again. What you filled in stays locked until you press Unlock, so looking never breaks anything.</p>`],

  ['Which computer', `<div class="two even"><div class="os"><h2>Windows</h2><p class="big">Windows 10 or 11, 64-bit</p><p>Download the file that ends in <code>windows.zip</code>. Right-click it, choose Extract All, then open <b>DesignTrace.exe</b>.</p><p class="soft">Windows may say "Windows protected your PC", because the app has no paid certificate. Choose More info, then Run anyway. If your antivirus names a virus, stop and tell us.</p></div>
    <div class="os"><h2>Mac</h2><p class="big">macOS 12 Monterey or later</p><p>M1 or newer: <code>mac-apple-chip.dmg</code>. Older Macs: <code>mac-intel.dmg</code>. Apple menu, About This Mac tells you which. Open it and drag DesignTrace into Applications.</p><p class="soft">The first time, macOS asks you to confirm. Up to macOS 14: right-click, Open. From macOS 15: System Settings, Privacy &amp; Security, Open Anyway.</p></div></div>
    <div class="facts"><p><b>Nothing else to install.</b> Everything it needs is in the download.</p><p><b>Readers can use anything.</b> A Google Sheet opens on any computer or phone.</p><p><b>Linux?</b> Run it from the source code with Node.js 20 or newer.</p></div>`],

  ['You are in control', `<div class="two"><div class="ledger"><div><h2>Stays on your computer</h2><p>Your Google client, Google sign-in and Figma token.</p></div><div><h2>Goes to your Google Drive</h2><p>The comments, with names and dates, in sheets you own.</p></div><div><h2>Comes to us</h2><p>Nothing. There is no DesignTrace server, account or tracking.</p></div></div>
    <div><div class="sw"><span class="switch"><input type="checkbox" role="switch" checked disabled aria-label="On"></span><span><b>On</b> records while the app is open.</span></div><div class="sw"><span class="switch"><input type="checkbox" role="switch" disabled aria-label="Off"></span><span><b>Off</b> asks Figma and Google nothing.</span></div><div class="sw"><span class="pill">Quit</span><span>stops the whole app. Nothing keeps running.</span></div>
    <h2>Good to know</h2><ul class="plain"><li>After a break it catches up with everything Figma still has.</li><li>A comment that is edited or deleted between two checks cannot be recovered. That is why it checks every 5 minutes.</li><li>It starts with your computer only if you ask it to.</li></ul></div></div>`],

  ['Start with your team', `<div class="two"><div><p class="big">One person runs it. Everyone can read it.</p>
    <ol class="steps"><li>${n(1)}<span>Pick one Figma file that changes a lot, and one person to run DesignTrace.</span></li><li>${n(2)}<span>In Settings, press Create folder. Share that folder in Google Drive with the people who should read along.</span></li><li>${n(3)}<span>In your next review, comment in Figma as usual. Give the comments that matter a Function.</span></li><li>${n(4)}<span>At the next "why?", open Timeline and answer from the record.</span></li></ol></div>
    <div class="pitch"><h2>For your manager</h2><p class="big">Every design decision, with the reason and the people behind it, without extra meetings or extra writing.</p><p>Free, open source, no AI costs, and the data stays in your own Figma and Google accounts.</p>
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
  .mini { display: grid; grid-template-columns: repeat(3, 46px); gap: 4px; background: var(--ink); padding: 4px; border-radius: 8px; } .mini i { height: 26px; background: #fff; border-radius: 3px; } .mini i:nth-child(-n+3) { background: #d9dbe0; } .mini i:nth-child(3n) { background: #ffe58a; }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10mm; font-size: 16px; color: var(--soft); } .facts b { display: block; color: var(--text); font: 800 18px/1.4 var(--display); } .facts p { margin: 0; }
  .story { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr 1fr; gap: 14px; align-items: center; margin: 6mm 0 9mm; } .story .why { display: grid; gap: 12px; justify-items: center; } .story .bubble { font-size: 15px; line-height: 1.4; padding: 10px 14px; } .form { width: 100%; font: 11px sans-serif; } .story h2 { font-size: 26px; }
  .answer { background: var(--violet); border-radius: 20px; padding: 16px 26px; } .answer p { margin: 0; } .answer .big { max-width: none; font-weight: 600; }
  .steps { list-style: none; padding: 0; margin: 0; } .steps li { display: flex; gap: 14px; margin: 14px 0; } .steps .n { margin-top: -2px; }
  .sheet { background: #fff; color: #222; font: 13px/1.4 Arial, sans-serif; border-radius: 10px 10px 0 0; overflow: hidden; } .sheet th, .sheet td { border: 1px solid #ddd; padding: 8px; text-align: left; vertical-align: top; } .sheet th { background: #e8eaed; } .sheet td.y { background: #fffdf5; } .sheet th.y { background: #fff2cc; }
  .sort { display: grid; grid-template-columns: 1.7fr auto 1fr; gap: 24px; align-items: center; margin: 6mm 0 8mm; } .sort p { margin: 10px 0 0; font-size: 16px; } .sort .sheet { border-radius: 10px; font-size: 15px; } .sort .sheet td.y { background: #fff2cc; font-weight: 700; }
  .tree { list-style: none; margin: 0; padding: 18px 22px; background: var(--violet); border-radius: 18px; } .tree li { display: flex; justify-content: space-between; align-items: baseline; padding: 4px 0; } .tree b { font: 800 20px/1.4 var(--display); } .tree li + li { padding-left: 22px; border-left: 3px solid var(--cream); margin-left: 6px; }
  .alltabs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin: 0 0 6mm; } .alltabs p { margin: 0; background: var(--card); padding: 12px 14px; font-size: 14px; line-height: 1.4; color: var(--soft); border-radius: 0 0 12px 12px; } .alltabs b { display: block; color: var(--text); font: 800 16px/1.5 var(--display); } .alltabs .you { background: #fff2cc; color: var(--ink); } .alltabs .you b { color: var(--ink); }
  .four { display: grid; grid-template-columns: 1.45fr 1fr 1fr 1fr; gap: 9mm; margin: 9mm 0; } .four .n { width: 52px; height: 52px; font-size: 22px; margin-bottom: 14px; } .four p { font-size: 16px; }
  .os { background: var(--card); border-radius: 20px; padding: 24px 28px; } .os h2 { font-size: 30px; } .os .big { color: var(--yellow); } .os p:last-child { font-size: 15px; margin: 0; } .os ~ .os .big { color: var(--cyan); } .two.even { margin-bottom: 9mm; }
  .ledger > div { border-left: 6px solid var(--yellow); padding: 2px 0 2px 20px; margin: 0 0 26px; } .ledger > div:nth-child(2) { border-color: var(--cyan); } .ledger > div:nth-child(3) { border-color: var(--pink); } .ledger h2 { font-size: 24px; } .ledger p { margin: 0; }
  .sw { display: flex; gap: 14px; align-items: center; margin: 0 0 14px; } .sw > :first-child { flex: 0 0 52px; text-align: center; } .switch input:disabled { opacity: 1; cursor: default; } .two div > h2 { margin-top: 0; } .sw + h2 { margin-top: 30px !important; }
  .pitch { background: var(--pink); color: var(--ink); border-radius: 24px; padding: 28px 32px; } .pitch a { font-weight: 700; } .pitch .big { font-weight: 700; }
  .cover { display: grid; grid-template-columns: 300px 1fr; gap: 18mm; align-items: center; } .cover h1 { font-size: 68px; margin: 0 0 20px; } .first .party { transform: scale(1.25); opacity: 1; } .first { background: var(--shell); }
  @media screen and (max-width: 1130px) {
    .page { width: 100%; height: auto; min-height: 0; padding: 28px 22px 32px; margin-bottom: 14px; } .page > footer { margin-top: 28px; } .body { margin: 24px 0 0; } h1, .cover h1 { font-size: clamp(34px, 7vw, 50px); margin-top: 24px; } .party { display: none; }
    .two, .two.even, .facts, .four, .flow, .cover, .sort { grid-template-columns: minmax(0, 1fr); gap: 28px; } .alltabs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .flow .arrow, .sort .arrow { margin: 0 auto; transform: rotate(90deg); } .flow > div { max-width: 420px; } .cover > svg { width: 160px; height: 160px; }
    .story { grid-template-columns: minmax(0, 1fr); max-width: 340px; } .story .arrow { transform: rotate(90deg); margin: 12px; } .scroll, .two > div { min-width: 0; } .sheet, .who { display: block; overflow-x: auto; }
  }
  @media print { .page { margin: 0; } }`;

const page = ([title, body], i) => `<section class="page${i ? '' : ' first'}" id="p${i + 1}">${i ? '' : t.party()}
<header><span>${t.icon(24, { small: true })} DesignTrace guide</span>${i ? `<span>Page ${i + 1} of ${PAGES.length}</span>` : ''}</header>
${title ? `<h1>${title}</h1>` : ''}
<div class="body">${body}</div>
<footer><span>MIT licence. Not affiliated with Figma or Google.</span><span>${REPO.replace('https://', '')}</span></footer></section>`;

module.exports = () => `<!doctype html>
<!-- Generated by scripts/guide.js. Change that file, then run: node scripts/build.js -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DesignTrace guide</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(t.icon(32, { small: true }))}">
<style>${css}</style></head><body>
${PAGES.map(page).join('\n')}
</body></html>
`;
module.exports.count = PAGES.length;
