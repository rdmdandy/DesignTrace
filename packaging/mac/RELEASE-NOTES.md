The DesignTrace Mac app: a menu-bar app that records Figma comment threads into Google Sheets. Preview release.

**Which file?**

- `…-mac-apple-chip.dmg`: Macs with an Apple chip (M1 and later)
- `…-mac-intel.dmg`: Intel Macs

macOS 12 or later. Node.js is inside the app; nothing else to install.

**First open.** The app is not signed with a paid Apple developer account, so macOS asks you to confirm once: right-click DesignTrace in Applications and choose **Open** (macOS 12 to 14), or open it once and then choose **System Settings > Privacy & Security > Open Anyway** (macOS 15 and later).

**Then** follow the four steps on the screen. Step 1, your own Google client, takes about 10 minutes: see `docs/GOOGLE-SETUP.md`.

Full instructions: `packaging/mac/README.md`. What changed: `CHANGELOG.md`.

This build was made and opened on a Mac by GitHub Actions. It has not yet been used with real Figma and Google accounts by many people, so please open an issue if something behaves differently for you.
