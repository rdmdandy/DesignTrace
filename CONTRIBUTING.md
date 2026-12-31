# Contributing

Thank you for helping. DesignTrace is small on purpose; please keep it that way.

## Get going

```bash
git clone https://github.com/rdmdandy/DesignTrace.git
cd DesignTrace
node cli/demo.js   # see it work with made-up data
node --test        # all tests, no network, about 5 seconds
```

Node 20 or newer. No `npm install`: there are no dependencies, and pull
requests that add one will be asked to justify it.

## Where things are

| Path | What |
|---|---|
| `core/core.js` | All the logic. Pure functions. Start here. |
| `apps-script/glue.js` | Google Sheet adapter: menu, triggers, read tabs, apply writes. |
| `google-sheet/Code.gs` | Generated: core + glue. This is what users paste. Never edit by hand. |
| `cli/designtrace.js` | The app route: commands, one sync of one file into its Google Sheet, adding a file. |
| `cli/app.js` | The app engine: a server on 127.0.0.1 for the screen, plus the background sync loop. `cli/app-page.js` is the screen. `cli/autostart.js` is "start at login". |
| `packaging/mac/` | The Mac app: a small Swift menu-bar program that starts the engine with the Node.js inside the app. Built by `.github/workflows/mac-app.yml`. |
| `packaging/windows/` | The Windows download: `DesignTrace.cs` (the icon near the clock, C# + WinForms, compiled with the compiler that is part of Windows) starts the engine; `build.ps1` makes the zip with `node.exe` inside; `smoke-test.ps1` starts it and presses its menu. Built by `.github/workflows/windows-app.yml`. |
| `cli/google.js` | Google sign-in and the Sheets API adapter. `cli/config.js` is `~/.designtrace`. `sample/fake-world.js` is the pretend Google and Figma the tests use. |
| `cli/sync.js` | Files-only adapter. `cli/workbook.js` is its JSON-file workbook. |
| `cli/demo.js`, `sample/scenario.js` | Made-up review used by the demo and tests. |
| `cli/theme.js`, `design/` | The design system: colours, components and icon in one file, shown on `design/system.html`. `cli/setup-steps.js` holds the Google and Figma walkthrough. |
| `scripts/` | `build.js` writes the generated files (`Code.gs`, the guide, the design system page). `guide.js` is the 10-page guide. `icons.js` draws the icons (needs Chrome). |
| `test/` | `core`, `stress`, `apps-script` (simulated Sheet), `automatic` (simulated Google and Figma), `terminal`. |
| `docs/ARCHITECTURE.md` | How it fits together. |

## Rules

1. Logic goes in `core/core.js`. It must run unchanged in Google Apps Script:
   no `import` / `export`, no Node or Google APIs, no optional chaining, and
   every top-level name starts with `fh` or `FH`.
2. After changing `core/`, `apps-script/`, `cli/theme.js` or `scripts/`, run
   `node scripts/build.js` and commit what it writes. A test fails if you forget.
3. Add a test for what you change. A bug fix starts with a failing test.
4. Column positions are a contract with every existing sheet. Add columns at
   the end of a tab; never reorder or remove.
5. Use made-up data only. Never commit real Figma comments, file keys or tokens.
6. Write for designers: plain words in menus, alerts and docs.

## Promises the tests enforce

- One Inbox row per thread, never a duplicate.
- Nothing ever seen is dropped.
- The bot never writes a user column of an existing row.
- The Log only grows.
- A sync with nothing new writes nothing.

## Manual check on a real sheet

The automated tests use a simulated Google Sheet. Before a release, or after
touching `apps-script/glue.js`, please run this once on a real one:

1. New sheet, paste `google-sheet/Code.gs`, run **Set up** against a test Figma file.
2. In Figma, add comments with these texts: `=1+1`, `+1`, `'quoted'`, `1.0`, `00123`.
3. **Sync now** twice. Check: the texts appear exactly as typed, no cell holds a
   formula, and the Log has no "Edited" rows.
4. Reply, resolve, reopen, edit and delete a comment; sync after each. Check the
   Inbox status and the Log.
5. Sort the Inbox by another column, sync, and check no row is duplicated.
6. Type a function and versions, add a date in the Versions tab, sync, and read
   the Timeline.

7. Press **Refresh the look** twice, rename a tab, sync, and check that no tab
   was added. Insert a column in the Inbox and sync: nothing may be written, and
   the message must say which column to put back.

Say in your pull request that you did this, and on which kind of Google account.

## Making a release

1. Raise the version in `package.json` and `core/core.js`, run
   `node scripts/build.js`, and add the changes to `CHANGELOG.md`.
2. Make a hidden draft first:
   `gh release create v1.2.3 --draft --prerelease --title "DesignTrace 1.2.3 (preview)" --notes-file packaging/RELEASE-NOTES.md`
3. Push the tag. GitHub builds the Mac and Windows files and attaches them.
4. Download each file as a visitor would and open it, with antivirus on. Only
   then publish the draft: `gh release edit v1.2.3 --draft=false`.

## Good first issues

- A public template sheet and a "make a copy" link.
- Sheets conditional formatting: grey for resolved threads.
- FigJam support, after checking how its comments behave.
