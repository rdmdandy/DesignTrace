# Instructions for AI coding agents (Claude Code, Codex, and others)

DesignTrace records Figma comment threads into a spreadsheet. It needs no LLM
to run. Your job is set-up or code changes, and to use as few tokens as you can.

## If the user asks you to set it up

1. Check Node: `node -v` must be 20 or newer. There is nothing to install.
2. Run `node cli/demo.js` once to confirm the folder works. Do not paste its
   whole output back; one line is enough.
3. Default to route A (automatic). Offer route B (script inside the sheet) only
   if the sheet must keep syncing with every computer off, and route C (files
   only) if the user has no Google account. The README describes all three.
4. **Never ask for the Figma token, the Google client JSON or any sign-in in
   chat, and never read, print or copy the files in `~/.designtrace`.** The
   user enters them on the app screen in their own browser.
5. Route A: on a Mac, point the user at the app on the Releases page. Otherwise
   tell them to run `node cli/designtrace.js` in their own terminal window, so
   it keeps running after you stop. It opens the app screen. Point them at
   `docs/GOOGLE-SETUP.md` for step 1 of that screen, which is the only slow
   part. If you must start it yourself, set
   `DESIGNTRACE_NO_BROWSER=1` and give the user the printed link, without
   repeating the link's key anywhere else.
6. To check the result without touching secrets: `node cli/designtrace.js status`.
7. Stop. The sync runs by itself from here. Do not poll it or stay in a loop.

## If the user asks you to change the code

- `core/core.js` is the product. It must stay pure: no network, no files, no
  Node or Google APIs, no `import` / `export`, no optional chaining. Every
  top-level name starts with `fh` or `FH`. It runs unchanged in Apps Script.
- `apps-script/glue.js` and `cli/` only read tabs, call Figma and apply the
  writes the core returns. Keep logic out of them. `cli/google.js` is the
  Google Sheets adapter; it must keep asking for the `drive.file` scope only
  and keep writing values as RAW.
- The look lives in `cli/theme.js` (colours, components, icon). Read
  `design/README.md` before changing a screen; add nothing to a page that the
  theme already has. The guide is `scripts/guide.js`.
- No dependencies. Do not add a `node_modules` folder.
- After any change to `core/`, `apps-script/`, `cli/theme.js` or `scripts/`: `node scripts/build.js`, then
  `node --test`. Both must pass; the build output is committed.
- Column positions in `FH_SCHEMA` are a public contract. Add columns at the
  end of a tab; never reorder.
- Promises the tests enforce, which a change must not break: one Inbox row per
  thread; nothing ever seen is dropped; the bot never writes a user column of
  an existing row; the Log only grows; a sync with nothing new writes nothing.
- Never commit real Figma data, tokens, or anything under `data/`.
