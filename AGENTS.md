# Instructions for AI coding agents (Claude Code, Codex, and others)

DesignTrace records Figma comment threads into a spreadsheet. It needs no LLM
to run. Your job is set-up or code changes, and to use as few tokens as you can.

## If the user asks you to set it up

1. Check Node: `node -v` must be 20 or newer. There is nothing to install.
2. Run `node cli/demo.js` once to confirm the folder works. Do not paste its
   whole output back; one line is enough.
3. Ask one question: Google Sheet (keeps syncing when the laptop is off) or
   terminal (no Google account).
4. **Never ask for the Figma token in chat, and never read, print or store it.**
   The user types it into their own terminal or into the sheet's dialog.
5. Google Sheet: give the user the five steps from README section "A. Google
   Sheet". They do them in the browser; `google-sheet/Code.gs` is the file to paste.
6. Terminal: tell the user to run, in their own terminal,
   `node cli/sync.js "<figma link>" --watch 10` after setting `FIGMA_TOKEN`
   (README section B has the macOS and Windows forms).
7. Stop. The sync runs by itself from here. Do not poll it or stay in a loop.

## If the user asks you to change the code

- `core/core.js` is the product. It must stay pure: no network, no files, no
  Node or Google APIs, no `import` / `export`, no optional chaining. Every
  top-level name starts with `fh` or `FH`. It runs unchanged in Apps Script.
- `apps-script/glue.js` and `cli/` only read tabs, call Figma and apply the
  writes the core returns. Keep logic out of them.
- No dependencies. Do not add a `node_modules` folder.
- After any change to `core/` or `apps-script/`: `node scripts/build.js`, then
  `node --test`. Both must pass; the build output is committed.
- Column positions in `FH_SCHEMA` are a public contract. Add columns at the
  end of a tab; never reorder.
- Promises the tests enforce, which a change must not break: one Inbox row per
  thread; nothing ever seen is dropped; the bot never writes a user column of
  an existing row; the Log only grows; a sync with nothing new writes nothing.
- Never commit real Figma data, tokens, or anything under `data/`.
