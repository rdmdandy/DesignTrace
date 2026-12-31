# Changelog

## Not released yet

- Set-up explains better when to choose External or Internal for the Google
  client, and step 2 says what to do when Google answers "Access blocked".
- Google now wants a home page and a privacy policy link before it lets you
  publish your client. Set-up gives the values to paste, and the new
  `PRIVACY.md` is the page to link to.

## 0.3.5 - 2026-12-31

- **New screen, dark:** a top bar to paste a Figma link, a menu on the left
  (Figma files, Settings), an on/off switch, and set-up steps that open one at
  a time. The layout is modelled on the React Aria documentation site; it is
  plain HTML and CSS, still without any dependency. In the Mac app's window it
  follows the Mac's light or dark setting for now.
- The screen says so clearly when DesignTrace has been closed, and keeps your
  place when you move through it with the keyboard.

## 0.3.4 - 2026-12-31

- **Windows: a real app, `DesignTrace.exe`,** instead of a hidden PowerShell
  script. Microsoft Defender blocked the 0.3.3 download as a suspected virus
  because of how the script started itself. Same icon and menu. Double-clicking
  it again while it runs opens its screen, the menu no longer freezes during a
  sync, and opening it from inside the zip explains what to do.
- `DesignTrace.bat` is now only for running from the source code, in a window.
- Releases are built as hidden drafts and published after a download test.

## 0.3.3 - 2026-12-25

- **Windows: an icon near the clock** instead of a black window.
  `DesignTrace.bat` now starts DesignTrace hidden behind a small icon in the
  notification area. Click it to open the screen; right-click for the menu:
  open a sheet, Turn off / Turn on, Sync now, Start when I log in, Quit.
  `DesignTrace.bat console` is the old window.
- **Windows download** (`…-windows.zip`) with Node.js inside: unzip and
  double-click, nothing to install. Built and started on a Windows machine by
  GitHub Actions on every change.
- **Start when I log in on Windows**: one file in your Startup folder, removed
  when you untick it.
- Raw and Log now carry an "are you sure?" warning in Google Sheets, so the
  record is not edited by accident (new sheets, app route).
- README: "Can I edit the sheet?" and "Answering why is it designed like this".

## 0.3.2 - 2026-12-25

- **On / Off switch and a Quit button** at the top of the screen (and in the
  Mac menu). Off sends nothing to Figma or Google and stays off until turned
  on; Quit stops the whole app.
- `DesignTrace.bat` and `DesignTrace.command`: double-click starters, so one
  download works on Windows and Mac (needs Node.js).
- Mac build: the two kinds of Mac are published independently.

## 0.3.1 - 2026-12-25

- **Safer when a sync is cut short.** The Log is now written first and the
  stored copy of the comments (Raw) last, Raw rows are updated in place instead
  of the whole tab being rewritten, and no tab is ever cleared before its new
  content is written. A sync stopped at any point is finished by the next one
  with nothing lost and nothing logged twice. New tests stop a sync after
  every single write.
- A big file with a few changes now writes a few rows instead of the whole Raw tab.
- Two optional columns at the far right of the Inbox, **Area** and **Action**,
  with pick lists, for slicing a long project. Sheets made with an earlier
  version do not get them; make a new sheet, or add the two headers yourself.
- Filter buttons on the Inbox and Timeline header rows (app route).
- Wording: a comment Figma no longer lists is "No longer in Figma" (Figma
  does not say it was deleted); "No AI tokens" instead of "no tokens".
- README: "When a project runs for months" and "Disconnect or remove".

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
