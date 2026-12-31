<img src="design/icons/icon-128.png" width="96" alt="DesignTrace icon: a pink D shaped like a comment bubble, with its earlier versions behind it">

# DesignTrace

**Remember why a design changed.** DesignTrace records every Figma comment thread
in a spreadsheet, keeps it after the thread is resolved, edited or deleted, and
turns it into a timeline you can present from:

```
Checkout / Payment / Card form   [Focus]
  v1  2026-03-04 14:32  Version   First design                         [Figma: v1 for review]
  v1  2026-03-04 14:32  Comment   Amy: CVV field is hard to find        (Resolved | about v1 | led to v2 | agreed: Amy, Ben)
  v1  2026-03-04 16:20  Reply     Dee: ↳ Moved CVV beside the expiry date in v2
  v2  2026-03-04 16:35  Version   CVV moved beside expiry  ← because of Amy
  v2  2026-03-04 16:45  Comment   Ben: The v1 layout was better on mobile   (Open | about v1 | led to v3)
  v3  2026-03-04 17:00  Version   v1 layout on mobile, v2 on desktop  ← because of Ben
```

- **No AI needed.** It uses Figma's normal REST API. No LLM subscription, no AI tokens, no cost. The only key it needs is a free Figma access token.
- **Nothing to install for reviewers.** They keep commenting in Figma as usual.
- **A small app with an icon near the clock** (Mac menu bar, Windows notification area): open it, turn it off and on, start at login, quit. Or plain Node on Mac / Windows / Linux, or one script inside a Google Sheet. No dependencies.
- **Nothing passes through us.** No DesignTrace server, no shared app, no analytics.
- **Open source**, MIT licence. Not affiliated with Figma.

> Status: v0.4.0, an early release. The logic is covered by 66 automated tests,
> including stress runs, syncs cut short at every possible point, and simulated
> Google and Figma services, and the Mac
> and Windows apps are built and started on real machines by GitHub on every change. If something
> behaves differently with your real accounts, please open an issue.

**New here?** [`docs/guide.html`](docs/guide.html) is a 10-page visual guide: who
it is for, how it works, and which computer you need. Download it and open it in
a browser, or press **Guide** in the app.

## Try it in 10 seconds (made-up data, no accounts)

```bash
git clone https://github.com/rdmdandy/DesignTrace.git
cd DesignTrace
node cli/demo.js
```

You need [Node.js](https://nodejs.org) 20 or newer. There is no `npm install` step.

## Pick how to run it

| | A. The app (automatic) | B. Script inside the sheet | C. Files only |
|---|---|---|---|
| Set-up | One guided screen, four steps, once | Paste a script into each sheet | One command |
| Creates and fills the sheet for you | Yes | No, you make it | No sheet, CSV files |
| Keeps syncing when your computer is off | No | Yes, it runs on Google's servers | No |
| Needs | The Mac or Windows download (or Node.js), a Google account, your own Google client | A Google account | Node.js |

All three share the same logic and produce the same tabs.

### A. The app (recommended)

The hard part is done once, step by step, on one screen. After that every
comment is recorded by itself.

**On a Mac:** download the app from the
[Releases page](https://github.com/rdmdandy/DesignTrace/releases):
`…-mac-apple-chip.dmg` for M1 and later, `…-mac-intel.dmg` for Intel Macs
(Apple menu > About This Mac tells you which). Open the file and drag
DesignTrace into Applications. macOS 12 or later. Nothing else to install.

The app is not signed with a paid Apple developer account, so the first time
macOS asks you to confirm: right-click DesignTrace in Applications and choose
**Open**, or open it once and then allow it under **System Settings > Privacy &
Security > Open Anyway**. See [packaging/mac/README.md](packaging/mac/README.md).

![The DesignTrace screen: an on/off switch and a list of Figma files, each with an Open sheet button](docs/images/app.png)

**On Windows:** download `…-windows.zip` from the same
[Releases page](https://github.com/rdmdandy/DesignTrace/releases), unzip it
anywhere (right-click > Extract All) and double-click **DesignTrace.exe**. Nothing is installed and
Node.js is in the folder. A small pink D appears near the
clock (grey when recording is off) (click the small arrow there if it is hidden) and the screen opens in
your browser:

- **click** the icon to open DesignTrace: your files, their sheets, the Google
  sign-in and Figma token under Settings
- **right-click** for the menu: open a sheet, **Turn off / Turn on**, Sync now,
  **Start when I log in**, **Quit**

The app is not signed with a paid certificate, so Windows may show "Windows
protected your PC, unknown publisher": **More info > Run anyway** opens it. If
your antivirus names a **virus**, do not override it; please open an issue. See [packaging/windows/README.md](packaging/windows/README.md).

**Straight from this repo, on any system:** install
[Node.js](https://nodejs.org) once (the LTS version), download the repo
(**Code > Download ZIP**), unzip it, and double-click `DesignTrace.bat` on
Windows or `DesignTrace.command` on a Mac (the first time: right-click >
Open). A small window stays open while it runs; close it to stop. In a terminal the same thing is `node cli/designtrace.js`.

The screen walks you through four steps and ticks each one off:

1. **Your Google client.** You create your own in Google Cloud (about 10
   minutes, once; a whole company can share one). The screen takes you through
   it one small step at a time, with a picture and a link for each. See
   [docs/GOOGLE-SETUP.md](docs/GOOGLE-SETUP.md).
2. **Allow access to Google Sheets.** One "Sign in with Google" click. The only
   permission asked for covers the sheets and the folder DesignTrace creates itself. It cannot
   open anything else in your Drive.
3. **Your Figma token** (see below).
4. **The Figma file link.** A new Google Sheet is created, formatted and filled.

A finished step can be opened again at any time under **Set-up steps**, for
example to find a link. What you filled in is locked until you press **Unlock
to replace**, so looking around never breaks anything.

After set-up the screen lists your Figma files. Each has an **Open sheet**
button, so you never have to look for the sheet in Google Drive. Paste another
Figma link in the bar at the top to add a file; each file gets its own sheet.
**Settings**, in the menu on the left, holds the rest.

- **While the app is open it records**, checking Figma every 5 minutes (up
  to 60, your choice). The screen says when it looked last and when it looks next. It lives behind its icon (Mac menu bar, Windows
  notification area): closing the window or browser tab leaves it working,
  and the icon's menu opens any file's sheet directly.
- **You are in control of when it runs.** The screen says "DesignTrace is on"
  or "off", with a switch, and there is a **Quit** button at the top. Off means off: not one request goes to Figma or Google,
  and it stays off until you turn it on. Quit stops the whole app. Nothing is
  left running in the background and nothing is installed as a service.
- **Nothing is lost while it is off:** turn it on or open it again and it
  catches up, because Figma still has the comments.
- **Start at login** is a tick box in the app, off until you turn it on.
- **One folder for your team:** Settings > Google Drive folder > **Create
  folder**. New sheets go in there, and one button moves the ones you already
  have. Share the folder once in Google Drive and everyone in it can read every
  sheet. Readers do not need DesignTrace, a test-user entry or a Figma token.
- Figma has no way to list "all my files" for a personal token, so you add
  files by pasting their links.

Nothing passes through anyone else: the app runs on your computer, your
tokens stay in `~/.designtrace`, and the comments go from Figma straight to
your own sheet.

### B. Script inside the sheet

Use this when the sheet should keep syncing with every computer switched off,
or when you cannot run Node.

1. Make a new Google Sheet. Use one sheet per Figma file.
2. In the sheet: **Extensions > Apps Script**. Delete the sample code, paste the
   whole of [`google-sheet/Code.gs`](google-sheet/Code.gs), and press Save.
3. Reload the sheet. A **DesignTrace** menu appears. Choose **DesignTrace > Set up…**
4. Google asks for permission the first time. On a personal Gmail account you
   will see "Google hasn't verified this app": that is expected, because the
   script is your own copy. Choose Advanced, then continue.
5. Paste the Figma file link, then a Figma token (see below).

The sheet now checks Figma every 5 minutes and every time it is opened.

### C. Files only (no Google)

```bash
# macOS / Linux
export FIGMA_TOKEN="your token"
node cli/sync.js "https://www.figma.com/design/XXXX/Your-file" --watch 10
```

```powershell
# Windows PowerShell
$env:FIGMA_TOKEN="your token"
node cli/sync.js "https://www.figma.com/design/XXXX/Your-file" --watch 10
```

The record and one CSV per tab are written to `data/<file key>/`. Open
`Inbox.csv`, fill in the Function / version / note columns, save and close it.
The next sync merges your edits.

### With Claude Code or Codex (optional)

Open this folder in Claude Code or Codex and say "set up DesignTrace for me".
[`AGENTS.md`](AGENTS.md) tells the agent what to do. The agent starts the
app screen and you do the sign-ins in your browser, so your Figma token and
Google sign-in never pass through the chat. The sync itself never calls an LLM.

### Getting a Figma token

In Figma: **Settings > Security > Personal access tokens > Generate new token**.

| Scope | Needed? | Used for |
|---|---|---|
| `file_comments:read` | Yes | The comments |
| `file_versions:read` | Optional | The name of the Figma version at the time of a comment |
| `file_content:read` | Optional | The name of the frame a comment is pinned to |

DesignTrace only reads. It never changes or resolves anything in Figma. Figma
tokens expire, so when the app reports "Figma refused the token", make a new
one and choose **Change token** under Settings.

## How you use it

DesignTrace makes every tab for you, and you do not have to fill in anything:
comments arrive by themselves. When a comment matters, type in the yellow
columns of the **Inbox**. The rest builds itself.

| Tab | What it is |
|---|---|
| **Start here** | Help, in the sheet: what each tab is for, and how to sort comments by function. |
| **Inbox** | One row per comment thread: who, when, status, replies, who agreed, link. You fill in **Function**, **About version**, **Led to version** and **Decision / note**, and if you like the two labels at the far right, **Area** and **Action**. |
| **Functions** | Your feature tree. Paths such as `Checkout / Payment / Card form`, each marked Focus or Side. Created for you when you type a new path in the Inbox. |
| **Versions** | One row per version of a function: date and what changed. Created for you when you type a version in the Inbox. |
| **Timeline** | Built for you. This is what you present from. |
| **Log** | Every change DesignTrace has seen, in order. Only ever grows. |
| **Raw** | The stored copy of every comment. Do not edit. |

**Sorting comments by function.** A slash makes a level:

| Comment in the Inbox | You type under Function |
|---|---|
| I cannot find the CVV field | `Checkout / Card form` |
| Can we show the card logos? | `Checkout / Card form` |
| Do we still need promo codes? | `Checkout / Promo code` |

At the next sync the Functions tab holds the tree: `Checkout`, with
`Checkout / Card form` (2 comments) and `Checkout / Promo code` (1 comment)
under it, and the Timeline is grouped the same way. Next time you pick the name
from the list, and a new comment on the same frame gets its function by itself.

A typical day:

1. 2:00 pm, you present v1. Reviewers comment in Figma.
2. Open the sheet. The new comments are in the Inbox, grouped by day (or by
   week, hour or a block of hours: **DesignTrace > Grouping**).
3. For each comment that matters, type the function it belongs to, and `v1`
   under **About version**.
4. You fix things in Figma, reply and resolve. At 5:00 pm the sheet shows the
   replies, what is resolved, and what is still an open question.
5. Where a comment made you change the design, type `v2` under **Led to
   version**, and describe the change in the Versions tab.
6. The Timeline now reads: v1, the comment, who agreed, v2 and why.

### Can I edit the sheet?

Yes, in the yellow columns. The sheet is where you file comments, not a copy
to look at.

- **Figma is the only source of comments, and nothing ever goes back to
  Figma.** DesignTrace reads Figma and never writes to it. Editing the sheet
  cannot change, resolve or delete a comment in Figma.
- **Yellow headers are yours** (Function, About version, Led to version,
  Decision / note, Area, Action, and the Functions and Versions tabs).
  DesignTrace never overwrites what you type there.
- **Grey headers belong to DesignTrace.** If you change one of those cells in
  the Inbox, the next sync puts Figma's value back. The Timeline is rebuilt at
  every sync, so make your point in a yellow column and it will appear there.
- **Log and Raw are DesignTrace's own record.** Google asks "are you sure?"
  before you edit them (a warning, not a lock). Leave them alone.
- Sorting, filtering, colouring rows, adding your own tabs and adding columns
  to the right are all safe. So is moving, renaming, colouring or hiding
  DesignTrace's own tabs: a renamed tab is still recognised.
- **Leave the columns inside the tabs where they are.** If one is added in
  between, moved or deleted, DesignTrace stops, says which one, and writes
  nothing until you undo it.
- **A sheet from an older version** gets today's look with **⋯ > Refresh the
  look** next to the file (route B: in the DesignTrace menu). It sets widths,
  colours, hidden columns and drop-downs, and adds "Start here". It never
  changes what is written in your tabs.

### Answering "why is it designed like this?"

That question is what the sheet is for. Open the **Timeline**, click the
filter button on **Function** and pick, say, `Checkout / Payment / Card form`.
You get that one function's story in order: v1, each comment about it with
who said it and who agreed, the reply, the decision you noted, v2 and the
comment that caused it, with a link back to each thread in Figma.

It is only as good as the filing: a comment appears under a function once you
have typed the function (one pick from a list) and, where it changed the
design, the version it led to. Comments nobody filed stay in the Inbox and
are still searchable.

### The hierarchy

- A **function** can contain other functions, to any depth. A small tool uses
  one level; a big product uses three or four: `App / Checkout / Payment / Card form`.
- **Focus / Side** is a label on a function, not a level, so priorities can
  change without moving anything.
- Every function has **its own versions** (v1, v2, …).
- A bigger function also records **what it contains**. Give a child a
  **Removed** date in the Functions tab and the parent's timeline shows
  `Contents v2: + Split pay, − Promo code → now: Card form, Split pay, Wallet`.
- A comment is **linked** to a function and a version, never moved. Time order
  and version order are separate, so a comment made after v2 that says "v1 was
  better" is shown at its real time, marked *about v1*.
- **Agreement** costs reviewers nothing: a 👍 or ✅ reaction on the comment, or
  a reply starting with "Agreed", "+1", "LGTM" or "Approved", is recorded
  under **Agreed by**. Read it as a signal that someone agreed, not as a
  formal sign-off.

### When a project runs for months

After two to six months the Inbox holds hundreds of threads. Nothing needs
tidying or archiving; you narrow the view instead:

- **Filter buttons** sit on the header row of the Inbox and the Timeline
  (the app turns them on; in a sheet you made yourself use **Data > Create a
  filter**). Pick one function, or status "Open", or one week. Sorting and
  filtering are always safe: rows are found by Thread ID.
- **Group by week** instead of by day (Settings in the app, or **DesignTrace >
  Grouping** in the sheet), so the Bucket column reads `2026-W10`.
- **Area** and **Action**, the two optional columns at the far right of the
  Inbox, let you slice by kind of feedback. Area: UI, UX, Product, Business,
  Engineering. Action: Direct patch, Question, Proposed solution, Decision
  required, Follow-up, No action. Filter Action to "Decision required" and you
  have the list of open decisions for the next meeting. Type your own words if
  these do not fit.
- The **Functions** tab is the overview: threads, open threads and last
  activity per function. A function that is finished gets a **Removed** date
  and drops out of its parent's current contents.
- The **Timeline** is already grouped by function, so presenting one feature
  after five review rounds is one filter click.

## What it catches, and what it cannot

| Situation | What happens |
|---|---|
| New comment or reply | Added. One row per thread, never duplicated. |
| Thread resolved or reopened | Status changes; both are written to the Log. |
| Comment edited | The new text is shown; the old text is kept in the Log. |
| Comment deleted in Figma | Kept, marked "No longer in Figma". (Figma only stops listing it; it does not say why.) |
| A sync is cut short (sleep, network, time limit) | Nothing is lost and nothing is logged twice. The Log is written first and the stored copy of the comments last, so the next sync simply finishes the job. |
| Your computer is off / you are offline | Route B keeps running on Google's servers. Routes A and C catch up on the next run, because Figma still has the comments. |
| Figma is down, the token expired, a rate limit | The record is left untouched, the problem is shown, the next sync retries. |
| You sort or filter the sheet | Safe. Rows are found by Thread ID. |

Limits you should know:

- Figma does not keep a history of comment edits. DesignTrace can only keep
  what it has seen since its first sync. An edit or deletion that happened
  before that, or that came and went between two syncs, cannot be recovered.
- Figma does not say who resolved a thread, only when.
- The Figma version next to a comment is a guess from the dates, and is
  labelled "(inferred)".
- If you rename a function, rename it in the Inbox, Functions and Versions tabs.
- Do not delete Inbox rows. Use filters instead.

## Which Figma is supported

- **Files:** Figma Design files, including branches. FigJam, Slides and Make
  links are refused for now.
- **App version:** any. DesignTrace talks to Figma's cloud API, so it does not
  matter whether people use the browser or the desktop app, or which version.
- **Plans and seats:** all. Reading comments allows at least 5 requests a
  minute even on a View seat; DesignTrace makes about 2 per sync. Frame names
  use a call with a small monthly allowance on View and Collab seats, so
  DesignTrace asks once per frame and pauses for a day if Figma refuses.
- **Version history:** Figma's Starter plan keeps 30 days, which only limits
  the inferred version label.

## Privacy

- Your comments go from Figma to your own sheet or your own disk. There is no
  DesignTrace server, no analytics and no AI.
- Route A: the Figma token and Google sign-in are stored in `~/.designtrace`
  on your computer, readable only by your user account. Google is asked only
  for access to the sheets and the folder DesignTrace creates.
- Route B: the token is stored in your Google account's private script
  properties. Other editors of the sheet cannot read it.
- Route C: the token is read from an environment variable or typed at start.
  It is never written to disk.
- Comment text that looks like a spreadsheet formula is stored as plain text.

See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md).

## Disconnect or remove

- **The app:** **⋯ > Stop recording** next to a file takes it off the list and keeps the sheet.
  **Sign in again** and **Change token** under Settings replace your Google
  sign-in or Figma token. To remove everything, untick "Start at login",
  quit the app and delete the folder `~/.designtrace`; then drag the Mac app
  to the Bin, or delete the unzipped folder on Windows.
- **Google's side:** remove the app's access at
  [myaccount.google.com/permissions](https://myaccount.google.com/permissions).
- **Figma's side:** delete the token under Settings > Security.
- **Route B:** **DesignTrace > Disconnect** in the sheet deletes the stored
  token and stops the timer.

Your sheets are yours and are never deleted by DesignTrace.

## Why not Figma's MCP server?

MCP is how AI agents talk to Figma, so every sync through it would spend LLM
tokens. DesignTrace calls the REST API directly instead, which is free and
needs no AI. Figma's MCP server does offer `get_comments`, so an optional AI
summary on top of the recorded history is a possible later addition.

## Roadmap

- A window of its own on Windows (today the screen opens in your browser).
- A one-page "story" per function, ready to paste into a deck.
- A signed and notarised Mac app, so macOS opens it without the extra confirmation.
- Area and Action shown in the Timeline, and filled in by AI if you want (off by default).
- Optional AI summaries, off by default.
- A public template sheet, so set-up is "make a copy".

## Contributing

The whole product is one pure function, `fhPlanSync`, in
[`core/core.js`](core/core.js). See [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The look is one file too:
[`cli/theme.js`](cli/theme.js), explained in [design/README.md](design/README.md).

```bash
node --test            # 66 tests, about 5 seconds, no network
node scripts/build.js  # rebuild Code.gs, the guide and the design system page
```

## Thanks

[FigLog](https://github.com/ryansrofe/FigLog) showed that teams want a design
changelog inside Figma. FigLog is a widget you fill in by hand; DesignTrace
starts from the comments people already write.

MIT licence. Figma is a trademark of Figma, Inc. This project is independent.
