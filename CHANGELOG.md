# Changelog

## 0.5.1 - 2027-01-02, beta

You can trust what you find months later. An outside review of 0.5.0 led to most of this.

**The history**

- Every text of an edited comment is shown, found by search and in the shared file and the table,
  not only the first and the last.
- A version stays in the thread where you put it. In the table it counts for its function, by date.
- A damaged file in the record is named on the screen and kept. What was readable stays, and
  comments now have a backup.
- A computer whose clock is far ahead no longer wins over what Figma says. The screen says so.
- Undo takes back only what you did, not what a colleague changed in the meantime.

**What leaves your computer**

- Choosing another folder copies nothing before you chose which files. The others stay private.
  If the old folder is gone, you can still choose another one.
- "Hide names and Figma links" also removes links written inside comments.
- "Download started" appears when the file is really ready. An empty file cannot be shared.
- Entries in a shared folder that are not in order are skipped, and the rest is read.

**Every day**

- Search is faster in big files: a whole question over 8,000 comments held a desktop screen for
  0.3 seconds, now under 0.1. A long comment shows the part that was found.
- After pasting several links you see which were added. The others stay in the field to try again.
- Settings shows the last check that worked. Network trouble offers **Check again**; only a
  refused token asks for a new one.
- The first file is there to read while the others still load.
- Status pages are no longer narrowed by a filter from before.
- Keyboard and screen readers are not left on a button that is gone. Votes and **Add a version** are easier to press.
- Fixed: an error when a colleague removed a version you had open, and an empty page after Undo on a phone.

## 0.5.0 - 2027-01-02, first beta

DesignTrace is a different app now. **Remember why you designed it that way.**

- **Conversations instead of a spreadsheet.** Every Figma thread is shown as a
  conversation, with replies, votes, state, versions and a link to its place in Figma.
- **Two tabs, and pages instead of a tree.** Status (all, open, decisions, resolved)
  and Functions show the same comments. Every row opens one page. A thread opens at its first message, and is
  called by its first words.
- **New comments show up by themselves,** marked New until they were on your screen.
- **It sorts itself.** Threads go under a function by the names of the page,
  section and artboard in Figma. You can correct it, but you do not have to.
- **Many Figma files.** The title opens your files in their Figma folders, with a
  search. New comments in another file show there. Paste many links at once. For the
  folders the token needs `file_metadata:read`; without it everything else works.
- **Search design history:** words, people, versions, dates, functions and earlier
  texts, in one thread, one file or all files.
- **A function is never a dead end.** An empty one shows what to do, and the pen opens a
  sheet where you tick which threads belong in it, Ungrouped first.
- **Nobody remembers the exact words.** If no comment has all of them, search shows the
  closest and says so. Every result has its date.
- **When the Figma token expires,** the screen offers to fix it and the Windows icon says
  so once. Comments made in the meantime are read after that.
- **Share history** as one HTML file without scripts. Look at it first, and hide
  names if you want.
- **Set-up in two steps** instead of four: a Figma token and a link.
- **Google is gone.** No Google client, no sign-in, no sheets. The record is a
  folder on your computer, or a synced folder your team shares. Export makes a
  table for Excel or Sheets. Existing sheets stay as they are and are no longer updated.
- **Optional:** vote from DesignTrace, and sort with the AI your company allows by
  copy and paste. Both do nothing until you use them.
- Removed: the script for inside a sheet, the files-only command and the demo command.
  They are in the history of this repository, up to 0.4.0.

## 0.4.0 - 2026-12-31

- **New icon and look.** "Stacked D": a comment bubble with its earlier versions
  behind it, in colour when recording and grey when off. The screen keeps its
  calm dark layout with a little pop. Drop-downs have proper room beside the
  arrow. The design system is one file, `cli/theme.js`, shown on
  `design/system.html`.
- **Set-up in small steps,** each with a picture and a link. Adding yourself as
  a test user now comes first; publishing is optional and later. Finished steps
  open again, and what you filled in is locked until you unlock it.
- **The sheet explains itself.** A "Start here" tab says what each tab is for
  and shows how to sort comments by function. Fewer columns show, drop-downs
  appear only on rows that hold a comment, and big functions stand out from
  their parts. The Functions tab stays in tree order unless you made your own.
- **Refresh the look** gives a sheet from an older version all of this. It
  never changes your text.
- **You can rename tabs.** Before, a renamed tab was replaced by a new, empty
  one. And if a column is moved or added in between, DesignTrace now stops and
  says what to undo, instead of writing in the wrong column.
- **One Google Drive folder** for all sheets, made by DesignTrace, to share once
  with your team. Needs the Google Drive API switched on in your Google client.
- **Checks Figma every 5 minutes** instead of 10, and says when it looks next.
  If you had chosen another time than 10, it stays.
- **A 10-page visual guide,** `docs/guide.html`, also in every download.
- The Mac window is dark now too.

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
