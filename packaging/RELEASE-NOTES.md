DesignTrace records Figma comment threads into Google Sheets. A small app with an icon near the clock: open it, turn it off and on, start at login, quit. Preview release.

**Which file?**

- `…-windows.zip`: Windows 10 and 11. Right-click > Extract All, then double-click `DesignTrace.exe`. Nothing is installed.
- `…-mac-apple-chip.dmg`: Macs with an Apple chip (M1 and later)
- `…-mac-intel.dmg`: Intel Macs

macOS 12 or later. Node.js is inside every download; nothing else to install.

**First open on Windows.** The app is not signed with a paid certificate, so Windows may show "Windows protected your PC, unknown publisher": choose **More info > Run anyway**. If your antivirus names a virus, do not override it; please open an issue. The icon may be behind the small arrow near the clock.

**First open on a Mac.** The app is not signed with a paid Apple developer account, so macOS asks you to confirm once: right-click DesignTrace in Applications and choose **Open** (macOS 12 to 14), or open it once and then choose **System Settings > Privacy & Security > Open Anyway** (macOS 15 and later).

**Then** follow the four steps on the screen. Step 1, your own Google client, takes about 10 minutes; the screen shows a picture and a link for each small step.

**Coming from an older version?** Quit it, open this one, and your files are still there. Press **⋯ > Refresh the look** next to a file to give its sheet the new look and the "Start here" tab. Your text is not changed.

**New to it?** Open `DesignTrace guide.html` in the download: 10 pages, who it is for and how it works.

Full instructions: `README.md`, `packaging/mac/README.md`, `packaging/windows/README.md`. What changed: `CHANGELOG.md`.

These builds were made and started on real Mac and Windows machines by GitHub Actions. It has not yet been used with real Figma and Google accounts by many people, so please open an issue if something behaves differently for you.
