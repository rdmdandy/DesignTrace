# Contributing

Thank you for helping. DesignTrace is small on purpose; please keep it that way.

## Get going

```bash
git clone https://github.com/rdmdandy/DesignTrace.git
cd DesignTrace
node --test                 # all tests, no network
node cli/designtrace.js     # the app itself
```

Node 20 or newer. No `npm install`: there are no dependencies, and pull requests
that add one will be asked to justify it. To see the screen with made-up
comments and without a Figma account, open `design/chat-prototype.html`.

## Where things are

| Path | What |
|---|---|
| `core/core.js` | Reads what Figma sends: links, comments, reactions, and what changed. Pure functions. |
| `cli/figma.js` | The only file that uses the internet. |
| `cli/record.js` | The record on disk: what was seen, how people sorted it, and joining the files of several computers. |
| `cli/suggest.js` | Names for functions, from the names in Figma. Also the question for people's own AI. |
| `cli/chat.js` | Everything about a conversation: order, votes, versions, search, bubbles, the shared file. Runs in the app and in the browser. |
| `cli/app.js` | The engine: a server on 127.0.0.1 for the screen, and the loop that checks Figma. |
| `cli/app-page.js`, `cli/screen.js` | The screen, and what it does in the browser. |
| `cli/export.js`, `cli/config.js`, `cli/autostart.js` | The table for Excel, `~/.designtrace`, start at login. |
| `cli/designtrace.js` | The command that starts it all. |
| `cli/theme.js`, `design/` | The design system in one file, shown on `design/system.html`. |
| `packaging/` | The Mac and Windows programs around the engine, built and started by GitHub Actions. |
| `scripts/` | `build.js` writes the guide and the design pages. `icons.js` draws the icons and `dead-ends.js` looks for pages without a next step (both need Chrome). |
| `sample/fake-figma.js` | A pretend Figma for the tests. |
| `test/` | `stories` (what a designer does over months), `stress`, `leak` (privacy and security), and one file per part. |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.

## Rules

1. After changing `cli/` or `scripts/`, run `node scripts/build.js` and commit
   what it writes. A test fails if you forget.
2. Add a test for what you change. A bug fix starts with a failing test.
3. Use made-up data only. Never commit real Figma comments, file keys or tokens.
4. Write for designers: plain words, short sentences.
5. No new work for the user. If a feature needs regular tidying by a person, it
   needs a different idea.
6. AI stays optional and off.

## Promises the tests enforce

- Nothing ever seen is dropped, also when Figma deletes it.
- The text of a comment is never changed by DesignTrace.
- What a person sorted by hand is never moved by the app.
- A file has one writer. Killing the app while it saves loses nothing that was saved.
- Checking Figma with nothing new writes nothing.
- Only `api.figma.com` is called, and the token is in one file only.

## Making a release

1. Raise the version in `package.json` and `core/core.js`, run
   `node scripts/build.js`, and add the changes to `CHANGELOG.md`.
2. Make a hidden draft first:
   `gh release create v1.2.3 --draft --prerelease --title "DesignTrace 1.2.3" --notes-file packaging/RELEASE-NOTES.md`
3. Let GitHub build and attach the files:
   `gh workflow run windows-app.yml --ref main -f attach_to=v1.2.3`, and the same for `mac-app.yml`.
4. Download each file as a visitor would and open it, with antivirus on. Only
   then publish the draft: `gh release edit v1.2.3 --draft=false`.

## Good first issues

- Share a date range, or single messages.
- FigJam support, after checking how its comments behave.
- Better names for artboards that are only called "Frame 12".
