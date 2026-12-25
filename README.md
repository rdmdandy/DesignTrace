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

- **No AI needed.** It uses Figma's normal REST API. No LLM, no tokens, no cost.
- **Nothing to install for reviewers.** They keep commenting in Figma as usual.
- **No dependencies.** Plain Node on Mac / Windows / Linux, or one script inside a Google Sheet.
- **Nothing passes through us.** No DesignTrace server, no shared app, no analytics.
- **Open source**, MIT licence. Not affiliated with Figma.

> Status: v0.2.0, an early release. The logic is covered by 41 automated tests,
> including stress runs and simulated Google and Figma services. If something
> behaves differently with your real accounts, please open an issue.

## Try it in 10 seconds (made-up data, no accounts)

```bash
git clone https://github.com/rdmdandy/DesignTrace.git
cd DesignTrace
node cli/demo.js
```

You need [Node.js](https://nodejs.org) 20 or newer. There is no `npm install` step.

## Pick how to run it

| | A. Automatic | B. Script inside the sheet | C. Files only |
|---|---|---|---|
| Set-up | One guided page, four steps, once | Paste a script into each sheet | One command |
| Creates and fills the sheet for you | Yes | No, you make it | No sheet, CSV files |
| Keeps syncing when your computer is off | No | Yes, it runs on Google's servers | No |
| Needs | Node.js, a Google account, your own Google client | A Google account | Node.js |

All three share the same logic and produce the same tabs.

### A. Automatic (recommended)

The hard part is done once, step by step, on a page that opens in your browser.
After that every comment is recorded by itself.

```bash
node cli/designtrace.js
```

The page walks you through four steps and ticks each one off:

1. **Your Google client.** You create your own in Google Cloud (about 10
   minutes, once; a whole company can share one). See
   [docs/GOOGLE-SETUP.md](docs/GOOGLE-SETUP.md).
2. **Allow access to Google Sheets.** One "Sign in with Google" click. The only
   permission asked for covers sheets DesignTrace creates itself. It cannot
   open anything else in your Drive.
3. **Your Figma token** (see below).
4. **The Figma file link.** A new Google Sheet is created, formatted and filled.

Then leave the terminal window open. It checks Figma every 10 minutes. If you
close it or go offline nothing is lost: start it again and it catches up. Run
`node cli/designtrace.js setup` to connect another Figma file; each file gets
its own sheet.

Nothing passes through anyone else: the page runs on your computer, your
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

The sheet now checks Figma every 10 minutes and every time it is opened.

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
set-up page and you do the sign-ins in your browser, so your Figma token and
Google sign-in never pass through the chat. The sync itself never calls an LLM.

### Getting a Figma token

In Figma: **Settings > Security > Personal access tokens > Generate new token**.

| Scope | Needed? | Used for |
|---|---|---|
| `file_comments:read` | Yes | The comments |
| `file_versions:read` | Optional | The name of the Figma version at the time of a comment |
| `file_content:read` | Optional | The name of the frame a comment is pinned to |

DesignTrace only reads. It never changes or resolves anything in Figma. Figma
tokens expire, so when the sync reports "Figma refused the token", make a new
one and run set-up again.

## How you use it

There are six tabs. You type in the yellow columns; DesignTrace owns the rest.

| Tab | What it is |
|---|---|
| **Inbox** | One row per comment thread: who, when, status, replies, who agreed, link. You fill in **Function**, **About version**, **Led to version** and **Decision / note**. |
| **Functions** | Your feature tree. Paths such as `Checkout / Payment / Card form`, each marked Focus or Side. Created for you when you type a new path in the Inbox. |
| **Versions** | One row per version of a function: date and what changed. Created for you when you type a version in the Inbox. |
| **Timeline** | Built for you. This is what you present from. |
| **Log** | Every change DesignTrace has seen, in order. Only ever grows. |
| **Raw** | The stored copy of every comment. Do not edit. |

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
  under **Agreed by**.

## What it catches, and what it cannot

| Situation | What happens |
|---|---|
| New comment or reply | Added. One row per thread, never duplicated. |
| Thread resolved or reopened | Status changes; both are written to the Log. |
| Comment edited | The new text is shown; the old text is kept in the Log. |
| Comment deleted in Figma | Kept, marked "Deleted in Figma". |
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
- If you rename a function, rename it in the Inbox too (find and replace).
- Do not delete Inbox rows or move columns. Use filters instead.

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
  for access to sheets DesignTrace creates.
- Route B: the token is stored in your Google account's private script
  properties. Other editors of the sheet cannot read it.
- Route C: the token is read from an environment variable or typed at start.
  It is never written to disk.
- Comment text that looks like a spreadsheet formula is stored as plain text.

See [SECURITY.md](SECURITY.md).

## Why not Figma's MCP server?

MCP is how AI agents talk to Figma, so every sync through it would spend LLM
tokens. DesignTrace calls the REST API directly instead, which is free and
needs no AI. Figma's MCP server does offer `get_comments`, so an optional AI
summary on top of the recorded history is a possible later addition.

## Roadmap

- Local mini app (React) on top of the same core, for people who want more
  than a spreadsheet.
- Start automatically when the computer starts.
- Optional AI summaries, off by default.
- A public template sheet, so set-up is "make a copy".

## Contributing

The whole product is one pure function, `fhPlanSync`, in
[`core/core.js`](core/core.js). See [CONTRIBUTING.md](CONTRIBUTING.md) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```bash
node --test            # 41 tests, about 10 seconds, no network
node scripts/build.js  # rebuild google-sheet/Code.gs after changing core or glue
```

## Thanks

[FigLog](https://github.com/ryansrofe/FigLog) showed that teams want a design
changelog inside Figma. FigLog is a widget you fill in by hand; DesignTrace
starts from the comments people already write.

MIT licence. Figma is a trademark of Figma, Inc. This project is independent.
