# DesignTrace for Mac

A menu-bar app around the same engine as `node cli/designtrace.js`. macOS 12 or
later, Apple chip or Intel. Node.js is inside the app, so there is nothing
else to install.

## Install

1. Download the `.dmg` from the
   [Releases page](https://github.com/rdmdandy/DesignTrace/releases):
   `…-mac-apple-chip.dmg` for M1 and later, `…-mac-intel.dmg` for Intel.
   (Apple menu > About This Mac shows "Chip: Apple …" or "Processor: Intel …".)
2. Open the `.dmg` and drag **DesignTrace** onto **Applications**.
3. Open DesignTrace from Applications. The first time, macOS stops it because
   the app is not signed with a paid Apple developer account:
   - macOS 12 to 14: right-click (or Control-click) DesignTrace, choose
     **Open**, then **Open** again.
   - macOS 15 and later: open it once and dismiss the message, then go to
     **System Settings > Privacy & Security**, scroll down and choose
     **Open Anyway**.
   - Or, in Terminal: `xattr -dr com.apple.quarantine /Applications/DesignTrace.app`
4. Follow the four steps on the screen. Step 1 (your own Google client) is the
   slow one: [docs/GOOGLE-SETUP.md](../../docs/GOOGLE-SETUP.md).

## Using it

- A speech-bubble icon appears in the menu bar. Its menu opens the DesignTrace
  window, opens the Google Sheet of any connected Figma file, syncs now, and
  quits.
- **While the app is open it records.** Closing the window keeps it working in
  the background.
- **Turn off** (on the screen or in the menu) pauses recording and keeps the
  app open; it stays off until you turn it on.
- **Quit stops everything.** Open it again and it catches up on what Figma
  still has.
- **Start at login** is off until you tick it (in the menu or under Settings).
  Move the app into Applications before turning it on.
- Only one copy runs at a time. If you also run `node cli/designtrace.js` in
  Terminal, stop that first.

## Remove it

1. Untick **Start at login**, then quit DesignTrace.
2. Drag DesignTrace from Applications to the Bin.
3. To remove your saved sign-ins and settings too, delete the folder
   `~/.designtrace`. Your Google Sheets are not touched.

## If something is wrong

- The log is `~/Library/Logs/DesignTrace.log` (file names and counts only).
- "It may already be running": look for the icon in the menu bar, or stop the
  copy running in Terminal.
- "Your Google sign-in has expired": choose **sign in again** under Settings.
  If it happens every week, your Google client is still in "Testing"; see
  docs/GOOGLE-SETUP.md.

## Build it yourself

On a Mac with the Xcode command line tools (`xcode-select --install`):

```bash
bash packaging/mac/build.sh arm64      # or x86_64 for Intel
bash packaging/mac/smoke-test.sh build/mac-arm64/DesignTrace.app
```

| File | What it is |
|---|---|
| `main.swift` | The menu-bar program: starts the engine, shows its screen in a window, builds the menu. No logic of its own. |
| `Info.plist` | The app's description for macOS. |
| `make-icon.swift` | Draws the app icon. |
| `build.sh` | Puts Node.js, `core/`, `cli/` and the program into `DesignTrace.app` and makes the `.dmg`. |
| `smoke-test.sh` | Opens the built app and checks it starts, refuses strangers, and stops its engine when it closes. |

GitHub Actions runs both scripts for both kinds of Mac on every change
(`.github/workflows/mac-app.yml`).
