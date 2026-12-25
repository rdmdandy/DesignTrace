# Changelog

## 0.2.0 - 2026-12-25

- Automatic route: `node cli/designtrace.js` opens a guided set-up page
  (your Google client, Google sign-in, Figma token, Figma file), creates and
  formats the Google Sheet itself, and keeps it in sync.
- Google access uses your own OAuth client and the `drive.file` permission only.
- Several Figma files, one sheet each.
- Fixed: Figma's answer to a bad token (401) is now reported clearly.
- Fixed: the terminal runner no longer crashes on exit on Windows.

## 0.1.0 - 2026-12-25

First release.

- Records Figma comment threads: new, reply, edited, resolved, reopened, deleted, reactions.
- Six tabs: Inbox, Functions, Versions, Timeline, Log, Raw.
- Nested functions to any depth, Focus / Side labels, per-function versions,
  contents history for bigger functions, agreement from reactions and replies.
- Grouping by day, week, hour or a block of hours.
- Google Sheet mode (Apps Script, syncs every 5 to 60 minutes and on open).
- Terminal mode for macOS, Windows and Linux (JSON record plus CSV files).
- No dependencies, no AI.
