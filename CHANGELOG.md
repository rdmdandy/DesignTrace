# Changelog

## 0.3.0 - 2026-12-25

- **The app.** One screen for everything: the four set-up steps, then a list of
  your Figma files, each with an "Open sheet" button, plus add / remove a
  file, how often to check, how to group, sync now, sign in again.
- **Mac app** (Apple chip and Intel, macOS 12 or later): a menu-bar icon with
  the same screen in a window, Node.js included, nothing else to install.
  While it is open it records; Quit stops everything; opening it again
  catches up. Optional "Start at login". Built and opened on a Mac by GitHub
  Actions on every change. Not signed with a paid Apple account, so macOS asks
  for one extra confirmation the first time.
- `node cli/designtrace.js` now starts the same app in your browser on any
  system. `setup` is no longer a separate command.
- Only one copy runs at a time on a computer.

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
