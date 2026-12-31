/**
 * The slow part of set-up, in small steps: words, one link and one small
 * picture each. The pictures are drawn here, not screenshots: made-up names, no
 * loading from outside, and easy to change when Google moves a button.
 */
const REPO = 'https://github.com/rdmdandy/DesignTrace';
const cloud = (path, text) => `<a href="https://console.cloud.google.com/${path}" target="_blank" rel="noopener">${text}</a>`;
const copy = (label, value) => `<div class="copyline"><span>${label}</span><code>${value}</code><button type="button" class="copy" data-copy="${value}" aria-label="Copy: ${label}">Copy</button></div>`;
const pic = (label, inner) => `<div class="pic" role="img" aria-label="${label}">${inner}</div>`;
const hit = (text, kind) => `<span class="hit ${kind || ''}">${text}</span>`;
const row = (...parts) => `<div class="prow">${parts.join('')}</div>`;
const box = (text, on) => `<span class="box ${on ? 'on' : ''}">${on ? '✓' : ''}</span><span>${text}</span>`;

/* only: 'ext' = shown for "me, or people with different email addresses", 'int' = one company's Workspace */
const GOOGLE = [
  { title: 'Make a project', body: `<p>Open ${cloud('projectcreate', 'Google Cloud: new project')}, give it any name, such as DesignTrace, and press Create. Check that this project is selected at the top of the page in every next step.</p>`,
    pic: pic('The New project form with the name DesignTrace and the Create button', `<b>New project</b>${row('<span class="inp">DesignTrace</span>', hit('Create', 'blue'))}`) },
  { title: 'Switch on two APIs', body: `<p>Open the ${cloud('apis/library/sheets.googleapis.com', 'Google Sheets API')} and press Enable. Do the same for the ${cloud('apis/library/drive.googleapis.com', 'Google Drive API')}, which lets DesignTrace keep its sheets in one folder.</p>`,
    pic: pic('The Enable button on the page of an API', `${row('<b>Google Sheets API</b>', hit('Enable', 'blue'))}${row('<b>Google Drive API</b>', hit('Enable', 'blue'))}`) },
  { only: 'ext', title: 'Describe the app', body: `<p>Open ${cloud('auth/overview', 'Google Auth Platform')} and press Get started. Enter an app name and your email address, and choose <b>External</b>.</p>`,
    pic: pic('Audience: External is chosen, not Internal', `<b>Audience</b>${row('<span class="dot"></span><span>Internal</span>')}${row(hit('<span class="dot on"></span> External'))}`) },
  { only: 'int', title: 'Describe the app', body: `<p>Open ${cloud('auth/overview', 'Google Auth Platform')} and press Get started. Enter an app name and your email address, and choose <b>Internal</b>. Everyone with an account of your company can then sign in; a personal Gmail cannot.</p>`,
    pic: pic('Audience: Internal is chosen, not External', `<b>Audience</b>${row(hit('<span class="dot on"></span> Internal'))}${row('<span class="dot"></span><span>External</span>')}`) },
  { only: 'ext', title: 'Add yourself as a test user', body: `<p>Open ${cloud('auth/audience', 'Audience')}, go down to Test users and press <b>Add users</b>. Enter the Google address you will sign in with, and the address of each colleague who will also <b>run</b> DesignTrace. People who only read the sheet do not go here.</p>`,
    pic: pic('Test users: the Add users button, and one address in the list', `<b>Test users</b>${row(hit('+ Add users'))}${row('<span class="muted">you@gmail.com</span>')}`) },
  { title: 'Make the client and download it', body: `<p>Open ${cloud('auth/clients', 'Clients')} and press Create client. Choose the type <b>Desktop app</b>, press Create, and download the JSON file.</p>`,
    pic: pic('Application type: Desktop app, then Create, then Download JSON', `<b>Application type</b>${row(hit('Desktop app ▾'), '<span class="muted">then</span>', '<span class="btn blue">Create</span>')}${row(hit('↓ Download JSON'))}`) }
];

const PUBLISH = `<p>While your client is in "Testing", Google asks you to sign in again every 7 days. To end that, open ${cloud('auth/branding', 'Branding')}, paste these three, leave the logo empty and save. Then open ${cloud('auth/audience', 'Audience')}, press <b>Publish app</b>, and sign in once more in DesignTrace. It shares nothing and lists the app nowhere.</p>
${copy('Application home page', REPO)}${copy('Privacy policy link', REPO + '/blob/main/PRIVACY.md')}${copy('Authorised domain', 'github.com')}`;

const sub = (g, i, s) => `<details class="sub ${s.only || ''}" name="google" data-sub="${i}"><summary><span class="tick" aria-hidden="true"></span><span>${s.title}</span></summary>
<div class="subbody"><div>${s.body}<button type="button" class="next" onclick="nextSub(this)">Done, next</button></div>${s.pic}</div></details>`;

const googleSteps = GOOGLE.map((s, i) => sub('google', i, s)).join('\n');

const figmaPicture = pic('Figma: only file_comments:read, file_content:read and file_versions:read are ticked',
  `<b>Generate new token</b>${row(box('current_user:read'))}${row(hit(box('file_comments:read', 1)))}${row(box('file_comments:write'))}${row(hit(box('file_content:read', 1)))}${row(box('file_metadata:read'))}${row(hit(box('file_versions:read', 1)))}`);

const css = `
  .who { border: 0; padding: 0; margin: 0 0 14px; font-size: 14px; } .who legend { padding: 0; font-weight: 600; margin-bottom: 4px; } .who label { display: flex; gap: 10px; align-items: center; padding: 5px 0; cursor: pointer; } .who input { accent-color: var(--pink); width: 17px; height: 17px; margin: 0; }
  .walk.ext .int, .walk.int .ext { display: none; }
  .sub { border-top: 1px solid var(--faint); } .sub summary { display: flex; gap: 12px; align-items: center; padding: 11px 0; cursor: pointer; font-weight: 600; font-size: 14.5px; list-style: none; } .sub summary::-webkit-details-marker { display: none; }
  .tick { width: 20px; height: 20px; flex: none; border-radius: 50%; border: 2px solid var(--line); display: grid; place-items: center; font: 800 11px/1 var(--display); color: var(--ink); } .sub.did .tick { background: var(--yellow); border-color: var(--yellow); } .sub.did .tick::after { content: "✓"; }
  .sub summary::after { content: ""; margin-left: auto; width: 7px; height: 7px; border: solid var(--soft); border-width: 0 2px 2px 0; transform: rotate(45deg); margin-right: 4px; } .sub[open] summary::after { transform: rotate(225deg); }
  .subbody { display: grid; grid-template-columns: minmax(0, 1fr) 250px; gap: 20px; padding: 0 0 18px 32px; font-size: 14px; align-items: start; } .subbody p { margin: 0 0 12px; }
  .pic { background: #f7f7f8; color: #1f1f1f; border-radius: 10px; padding: 12px 14px; font: 13px/1.4 Arial, sans-serif; } .pic .muted { color: #5f6368; } .prow { display: flex; gap: 8px; align-items: center; margin-top: 9px; flex-wrap: wrap; } .prow b { flex: 1; }
  .pic .inp { flex: 1; border: 1px solid #9aa0a6; border-radius: 4px; padding: 4px 8px; background: #fff; } .pic .btn, .pic .hit { border-radius: 99px; padding: 4px 11px; border: 1px solid #9aa0a6; background: #fff; display: inline-flex; gap: 8px; align-items: center; } .pic .blue { background: #0b57d0; color: #fff; border-color: #0b57d0; }
  .pic .hit { box-shadow: 0 0 0 3px var(--pink); } .pic .dot { width: 13px; height: 13px; border-radius: 50%; border: 2px solid #5f6368; flex: none; } .pic .dot.on { border: 4px solid #0b57d0; } .pic .box { width: 15px; height: 15px; border: 1.5px solid #5f6368; border-radius: 3px; display: inline-grid; place-items: center; font-size: 11px; flex: none; } .pic .box.on { background: #0b57d0; border-color: #0b57d0; color: #fff; }
  .copyline { display: flex; gap: 8px 10px; align-items: center; margin: 8px 0; font-size: 14px; flex-wrap: wrap; } .copyline span { flex: 0 0 158px; color: var(--soft); } .copyline code { flex: 0 1 auto; } .copy { padding: 3px 12px; font-size: 13px; }
  @media (max-width: 820px) { .subbody { grid-template-columns: minmax(0, 1fr); padding-left: 0; } }
`;

module.exports = { googleSteps, PUBLISH, figmaPicture, copy, css };
