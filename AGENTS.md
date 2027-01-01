# Instructions for AI coding agents (Claude Code, Codex, and others)

DesignTrace keeps Figma comment threads as conversations, sorted by function, on
the user's own computer. It needs no LLM to run. Your job is set-up or code
changes, and to use as few tokens as you can.

## If the user asks you to set it up

1. Point them at the app on the Releases page (Windows, Mac). From the source
   code: `node -v` must be 20 or newer, and there is nothing to install.
2. **Never ask for the Figma token in chat, and never read, print or copy the
   files in `~/.designtrace`.** The user enters the token on the app screen.
3. From the source code, tell them to run `node cli/designtrace.js` in their own
   terminal window, so it keeps running after you stop. If you must start it
   yourself, set `DESIGNTRACE_NO_BROWSER=1` and give the user the printed link,
   without repeating the link's key anywhere else.
4. The screen has two steps: a Figma token with `file_comments:read`,
   `file_content:read` and `file_metadata:read`, and the link of a Figma file.
5. To check the result without touching secrets: `node cli/designtrace.js status`.
6. Stop. It records by itself from here. Do not poll it or stay in a loop.

## If the user asks you to change the code

- Read [CONTRIBUTING.md](CONTRIBUTING.md): where things are, the rules, and the
  promises the tests enforce. A change must not break a promise.
- `cli/figma.js` is the only file that uses the internet, and only `api.figma.com`.
- `core/core.js`, `cli/chat.js` and `cli/suggest.js` stay pure: no network, no files.
  The last two also run in the browser.
- The look lives in `cli/theme.js`. Read `design/README.md` before changing a
  screen; add nothing to a page that the theme already has.
- No dependencies. Do not add a `node_modules` folder.
- The user never has to tidy anything, and AI stays optional and off.
- After any change: `node scripts/build.js`, then `node --test`. Both must pass;
  the build output is committed.
- Never commit real Figma data, tokens, or anything under `data/`.
