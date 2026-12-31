# Architecture

```
            Figma REST API                         a person
        (comments, versions, frame names)      (types in yellow columns)
                    |                                  |
                    v                                  v
   +-----------------------------+        +---------------------------+
   | adapter: fetch              |        | workbook: 6 tabs of rows  |
   |  apps-script/glue.js (Sheet)|        |  Google Sheet, or         |
   |  cli/sync.js (terminal)     |        |  data/<key>/workbook.json |
   +-----------------------------+        +---------------------------+
                    |      figma                 tabs |      ^
                    v                                 v      | ops
              +-----------------------------------------------------+
              |  core/core.js   fhPlanSync({tabs, figma, settings,  |
              |                 now}) -> {ops, events, summary}     |
              |  pure: no network, no files, no clock               |
              +-----------------------------------------------------+
```

## One function

`fhPlanSync` takes what the workbook looks like now and what Figma just
returned, and gives back the list of cell writes ("ops") that bring the
workbook up to date. Three kinds of op exist:

| Op | Meaning |
|---|---|
| `set` | Write a block of cells at a row and column |
| `append` | Add rows at the end of a tab |
| `replace` | Clear a tab's body and write these rows |
| `sort` | Put the rows of a tab in order by the first column (Functions only, and only if it was in order before) |

An adapter only has to read tabs, fetch from Figma, and apply ops. That is why
every route shares all behaviour, and why a new runtime (a local mini app,
Notion) is a small job. There are three adapters today:

| Route | Adapter | Workbook |
|---|---|---|
| A. The app | `cli/designtrace.js` + `cli/google.js`, run by `cli/app.js` | A Google Sheet, through the Sheets REST API (values written as RAW) |
| B. Script inside the sheet | `apps-script/glue.js` | The sheet the script is bound to |
| C. Files only | `cli/sync.js` + `cli/workbook.js` | `data/<key>/workbook.json` plus CSV files |

Route A reads the sheet with two requests (tab list and time zone, then all
six tabs in one `values:batchGet`) and writes nothing on a quiet heartbeat.
Dates a person typed arrive as Sheets day numbers in the sheet's own time
zone and are turned into local `YYYY-MM-DD HH:mm` text before the core sees them.

## The app around route A

`cli/app.js` is the whole app engine: one small HTTP server on `127.0.0.1:47615`
that serves the screen (`cli/app-page.js`), runs the set-up steps, and runs
the background loop that calls `syncFile` for every connected file. It holds
no state of its own beyond "last result per file" for display; settings live
in `~/.designtrace` and the record lives in the sheets.

```
  Mac app (packaging/mac/main.swift)    Windows (packaging/windows/DesignTrace.cs)  any system
  menu-bar icon + window (WKWebView)    icon near the clock + your browser          node cli/designtrace.js + your browser
            \                                   |                                  /
             +----------------- starts, and shows the screen of -------------------+
                              |
                      cli/app.js  (engine)
                 screen | set-up steps | sync loop
                              |
              cli/designtrace.js syncFile -> core fhPlanSync
```

The Mac program adds nothing to the logic. It starts the engine with the
Node.js inside the app, holds a pipe to it (when the app goes away for any
reason the engine sees the pipe close and exits), shows the screen in a
window, and reads `/api/state` for its menu. Google sign-in opens in the
normal browser, because Google does not allow sign-in inside an app's own
web view. A Windows app can be built the same way.

## The workbook is the database

There is no hidden state. Everything the next sync needs is in the tabs:

| Tab | Written by | Role |
|---|---|---|
| Raw | bot | Last known state of every comment. The diff compares Figma against this. |
| Log | bot, append-only | One row per observed change. |
| Inbox | bot + person | One row per thread. Bot columns are updated in place; the four user columns of an existing row are never written. |
| Functions | person + bot | Feature tree. Bot appends missing paths and fills the count columns. |
| Versions | person + bot | Function versions. Bot appends missing ones and fills "Caused by" / "Agreed by". |
| Timeline | bot | Derived from the other tabs, rebuilt every sync. |

Consequences:

- The record travels with the sheet. Copy the sheet and the history comes too.
- A crash between two writes cannot corrupt anything: the next sync compares
  again and writes only what still differs.
- A sync with nothing new produces zero ops, so a heartbeat is cheap.

## Steps inside `fhPlanSync`

1. **Diff** Raw against Figma: new comment, reply, edited, resolved, reopened,
   reaction added or removed, no longer in Figma, back in Figma. A comment that
   disappears is marked `missing` and kept.
2. **Log**: append the events. This is the first write of every sync.
3. **Inbox**: find each thread's row by Thread ID (so sorting is safe), update
   bot cells that differ, append rows for new threads. A new thread on a frame
   whose earlier threads were filed gets that function pre-filled.
4. **Versions**: create rows for versions mentioned in the Inbox.
5. **Functions**: create rows for paths mentioned anywhere, plus their parents.
6. **Timeline**: rebuild; write only if it differs.
7. **Raw**: last. A changed comment rewrites its own row; a new one is added
   at the end. Rows never move.

### If a sync is cut short

Writes are not one transaction in any adapter, so the order is the safety:
Log first, Raw last. Raw is the only place the previous state of a comment
lives. As long as Raw is untouched, the next sync sees the same differences
again and redoes them; everything in between (Inbox, Versions, Functions,
Timeline) is derived and is written the same way a second time. Events that
were already logged for a comment in its latest batch are recognised and not
logged twice. An adapter must apply ops in the order given, and must never
clear a tab before writing its new rows (`replace` writes first, then clears
what is left over below). `test/interrupted.test.js` stops a sync after every
single write and checks the result against an undisturbed run.

If Figma could not be reached, `figma` is `null`: steps 1 and 2 are skipped
(so nothing is wrongly marked deleted) and steps 3 to 6 still apply the
person's edits.

## Time

Stored instants are ISO UTC (Raw tab). Everything shown to people is a local
`YYYY-MM-DD HH:mm` string, produced by a `parts(date)` function the adapter
supplies (`Utilities.formatDate` in Apps Script, `Intl` in Node). The timeline
sorts these strings, so no time-zone maths happens in the core.

## Text safety

Comment text is untrusted. In Sheets, cells written by the bot are formatted as
plain text, and any value starting with `=`, `+` or `'` gets an invisible
zero-width prefix that is stripped again on read. The CSV export prefixes
formula-like cells with an apostrophe.

## Cost of a sync

| Call | Figma tier | When |
|---|---|---|
| `GET /v1/files/:key/comments` | 2 | Every sync |
| `GET /v1/files/:key/versions` | 2 | Every sync, first page only (five pages on first import) |
| `GET /v1/files/:key/nodes` | 1 | Only when a comment sits on a frame not seen before; paused 24 h after a refusal |

Measured on a laptop with 5,000 threads / 20,000 comments: first import about
0.5 s, quiet heartbeat about 0.6 s of planning. Apps Script allows 6 minutes
per run.

## Not built yet

- No webhooks: they need a public server, which a zero-install tool cannot assume.
- No write-back to Figma.
- No tracking of when a person changed a Function or version cell.
