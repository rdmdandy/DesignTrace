<img src="design/icons/icon-128.png" width="96" alt="DesignTrace icon: a pink D shaped like a comment bubble, with its earlier versions behind it">

# DesignTrace

**Remember why you designed it that way.**

You design in Figma, people comment, you change things, someone resolves the
thread. Months later the design is still there, but the reason is gone.
DesignTrace keeps the conversations and sorts them by itself, so you can find
the reason again and show it to someone else.

**Keep designing. We'll remember why.**

![DesignTrace: functions on the left, the threads of one function in the middle, and one conversation with its version, votes and decision on the right](docs/images/app.png)

- **Nothing to keep up.** No filing, no list to empty. Threads are sorted by the page, section and artboard names you already use in Figma.
- **Search design history.** Words, people, versions, dates and functions, in one file or all of them.
- **Share history.** One small file that opens in any browser, for the person who asks "why is it like this?"
- **Yours to keep.** Open source and local-first. The record is a folder on your computer. No account, no server, no AI needed, no cost.

> **Status: 0.5.1, beta.** It is tested with made-up data and has read one
> real Figma file, but few people have used it yet. If something behaves
> differently for you, please open an issue, without real comments or tokens.

**Try it first.** Download the [demo](https://github.com/rdmdandy/DesignTrace/releases/download/v0.5.1/DesignTrace-0.5.1-demo.html)
and open it in a browser on a computer. It is the real screen with made-up comments; nothing is installed or saved.

**New here?** [`docs/guide.html`](docs/guide.html) is a short visual guide. Download
it and open it in a browser, or open it in the app under Settings.

## Install

Get the file for your computer from the
[Releases page](https://github.com/rdmdandy/DesignTrace/releases). Node.js is
inside; there is nothing else to install.

| Computer | File | Open it |
|---|---|---|
| Windows 10 or 11 | `…-windows.zip` | Right-click > Extract All, then double-click **DesignTrace.exe** |
| Mac, M1 or later | `…-mac-apple-chip.dmg` | Drag DesignTrace into Applications |
| Mac, Intel | `…-mac-intel.dmg` | Drag DesignTrace into Applications |

The app has no paid certificate, so the first time your computer asks you to confirm:

- **Windows:** "Windows protected your PC, unknown publisher" > **More info > Run anyway**. If your antivirus names a **virus**, do not override it; open an issue.
- **Mac:** macOS 12 to 14: right-click > **Open**. From macOS 15: open it once, then **System Settings > Privacy & Security > Open Anyway**.

More: [Windows](packaging/windows/README.md), [Mac](packaging/mac/README.md).

**From the source code,** on any system: install [Node.js](https://nodejs.org) 20
or newer, download this repository, and double-click `DesignTrace.bat` (Windows)
or `DesignTrace.command` (Mac), or run `node cli/designtrace.js`. There is no
`npm install`.

## Set it up, once

1. **Connect Figma.** In Figma: **Settings > Security > Generate new token**. Tick `file_comments:read`, `file_content:read` and `file_metadata:read`, nothing else, and paste the token in the app. With these three ticks it can read and cannot change anything.
2. **Add a Figma file.** Paste its link.

That is all. To be able to forget about it, switch on **Settings > Start when I log in**:
DesignTrace records only while it is open. It looks at Figma about 5 minutes after the last look, and
after a break it catches up with everything Figma still has. Figma tokens expire after
some months. DesignTrace then says so, and you paste a new one under Settings.

## Come back months later

Type what you remember, even a whole question. You get the closest comments with
their date, and the conversation around them: who said what, which version, and
what was decided.

![Search for "why did we move the cvv": three results on the left, the conversation with the decision on the right](docs/images/search.png)

- **Try** `cvv mobile`, `amy`, `v2`, `04/03/2026`, `4 March` or `resolved`, in one thread, one file or all files. One typo is forgiven.
- **No word left in memory?** Open **Status > Decisions** and look through them.
- **Someone needs to see it?** Press the share icon. One thread, one function or the whole file becomes one HTML file. Look at it first. You can hide names and Figma links, but a name written inside a comment can remain. It holds no scripts and does not update. Anyone who has the file can read it.

## How it works

**Two ways to look.** **Status** lists all comments, and those that are open, hold a
decision or are resolved. **Functions** lists the same comments by what they are about.

**It sorts by itself.** A comment on the artboard "Card form" in the section
"Checkout" lands under Checkout > Card form. Endings such as "v2", "mobile" or
"copy" are left out, so all drawings of one thing stay together. If an artboard
has no real name ("Frame 12"), the biggest text on it is used. If that says
nothing either, the thread is under **Ungrouped**, and search finds it all the same.

**Correct the sorting, if you want.** What you sorted by hand stays that way.

| To | Do this |
|---|---|
| Choose the threads of a function | Open it, press the pen, and tick or untick threads. Ungrouped is listed first |
| Move one thread | Open it and press the folder icon at its top |
| Rename a function | Point at its row and press the pen. On a touch screen, slide the row to the left |
| Let Figma do it | Name the artboard in Figma, then **Settings > Check Figma now** |

**Read it top down.** Each thread shows the conversation with its replies, votes
and state, and links back to its place in Figma. The text always comes from
Figma and cannot be edited here. If someone edited a comment, every text DesignTrace saw is kept.

**Versions.** **Add a version** puts v1, v2, v3 between the messages. Click it to
rename it, drag it to move it.

**Decisions.** A reply in Figma that starts with `Decision:` is shown under
Decisions. A reply that starts with `AI update:` is marked as written by an AI.

**Many files.** Press the name of the file at the top. Your files are there in their
Figma folders, the latest on top, with a search above them. A pink dot says that
another file has new comments. You can add many links at once.

**With a team.** One person can run DesignTrace and share files. Or everyone runs
it, and chooses the same synced folder (OneDrive, Dropbox, a network drive) under
**Settings > Where it is saved**, then ticks which files to copy there. Files that are
not ticked stay private; files you add later are saved in the chosen folder. Each computer writes only its own files there,
so nobody overwrites anybody.

**You are in control.** The icon near the clock (menu bar on a Mac) turns
recording off and on. Quit stops everything. It starts with your computer only
if you ask it to.

### Optional, and off until you turn it on

- **Vote from DesignTrace:** ✅ Agree, ❌ Disagree, 🤔 Needs thinking. The emoji goes on the comment in Figma, under your name. Your token then also needs `file_comments:write`. Not yet tried on many real files.
- **Sort with your own AI:** when names in Figma say too little, copy a question into the AI your company allows and paste its answer back. DesignTrace itself sends nothing to any AI. The question holds the comments, without the names of who wrote them.
- **Export** to a table for Excel or Google Sheets.

## What it cannot do

- Figma keeps no history of edits. A comment that was edited or deleted before DesignTrace saw it, or between two checks, cannot be recovered.
- It records while it is open. What is edited or deleted while your computer is off is not seen.
- Figma does not say who resolved a thread, only when.
- Only Figma Design files and their branches. FigJam, Slides and Make are refused for now.
- Figma cannot list "all my files" for a token, so you add each file by its link.
- On a Viewer seat, Figma allows few requests for artboard names per month. DesignTrace asks for many at once, asks again only when needed, and goes on recording comments when Figma refuses.

## Privacy

There is no DesignTrace server, no account, no tracking. The app talks to
`api.figma.com` and to nobody else. The record and your token stay on your
computer; the token is not encrypted. If you record other people's comments,
tell them. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## Remove it

Turn off "Start when I log in", quit, and delete the app. Delete the folder
`.designtrace` in your home folder too if you want the record and the token
gone. If you chose another folder for the record, such as a synced one, a copy is in
there too. Delete the token in Figma under Settings > Security.

**Coming from 0.4 or older?** Those versions wrote to Google Sheets. Your sheets
stay as they are, but are no longer updated. Your files and Figma token are kept.
You can remove the old access at
[myaccount.google.com/permissions](https://myaccount.google.com/permissions).

## Next

- Ask your company's own AI service directly, if you connect it. Off by default.
- Share a date range, or single messages.
- Comments from Claude Design.
- Signed apps, so Windows and macOS open them without asking.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
No dependencies, plain JavaScript.

```bash
node --test            # all tests, no network
node scripts/build.js  # rebuild the guide and the design pages
```

## Thanks

[FigLog](https://github.com/ryansrofe/FigLog) showed that teams want a design
changelog inside Figma. FigLog is a widget you fill in by hand; DesignTrace
starts from the comments people already write.

MIT licence. Figma is a trademark of Figma, Inc. This project is independent.
