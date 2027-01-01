# Security

## What DesignTrace can reach

- **The internet:** only `https://api.figma.com`, only for the files you add. All
  requests are in one file, `cli/figma.js`, and it refuses redirects, so your
  token cannot be sent to another address. Without voting it only sends GET
  requests: comments, and the names of pages, sections and artboards.
- **Voting,** off until you turn it on, adds and removes your own emoji reactions.
  Figma refuses this unless your token has `file_comments:write`.
- **Your disk:** its own folder `~/.designtrace`, and the record folder if you
  choose another one.

There is no DesignTrace server. No usage is reported and no AI is called.

## The app screen

The screen is served from your own computer at `127.0.0.1`, port 47615, for as
long as the app runs. Other computers cannot reach it.

- It answers only requests that carry a key made fresh at every start, and only
  on that exact address, so another web page cannot drive it. Without the key it
  says only that it is running and which version, and shows the public guide.
- The page may load nothing from outside, and runs only its own script (content
  security policy with a one-time value).
- Names and comments from Figma are untrusted and shown as text, never as HTML.
- Your token is never sent to the screen. It is typed in once and only replaced.

## Shared files

A shared file is one HTML file without scripts, and its own policy forbids
loading anything. It cannot call home. An exported table marks every cell that
could be a spreadsheet formula as text.

## The Mac app

- It contains this repo's `core/` and `cli/` folders, a small Swift program
  (`packaging/mac/main.swift`) and Node.js downloaded from nodejs.org during
  the build and checked against its published checksum. The build runs in the
  open on GitHub Actions (`.github/workflows/mac-app.yml`); you can also build
  it yourself with `bash packaging/mac/build.sh`.
- It is not signed with an Apple Developer ID and not notarised, because that
  needs a paid account. macOS therefore asks you to confirm the first time.
  Download it only from this repo's Releases page, and compare the file with
  the checksum published next to it (`SHA256SUMS.txt` or the `.sha256` file)
  if you want to be sure.
- "Start at login" writes one file,
  `~/Library/LaunchAgents/io.github.rdmdandy.designtrace.plist`, and unticking
  it deletes that file. Nothing else is installed outside the app.
- Its log, `~/Library/Logs/DesignTrace.log`, holds file names and counts
  ("Checkout: 2 new comments"), never comment text or tokens, and starts
  fresh every time the app opens.
- It does not update itself and does not check for updates.

## The Windows download

- The zip contains this repo's `core/` and `cli/` folders, `DesignTrace.exe`
  (a small program compiled from `packaging/windows/DesignTrace.cs`) and
  `node.exe` downloaded from nodejs.org during the build and checked against
  its published checksum. Built in the open by
  `.github/workflows/windows-app.yml`; build it yourself with
  `packaging\windows\build.ps1`.
- Nothing is installed: no service, no scheduled task, no registry entry, no
  administrator rights.
- It is not code-signed, so Windows may say "unknown publisher" before running
  it. Download it only from this repo's Releases page and compare the
  `.sha256` file if you want to be sure.
- Version 0.3.3 used a hidden PowerShell script for the icon, and Microsoft
  Defender blocked the download as `Trojan:Script/Wacatac.H!ml`, a
  machine-learning guess. No part of it was found to be harmful, but the way it
  started was one malware also uses, so 0.3.4 replaced it with an ordinary
  program. If an antivirus names a virus in a later version, do not override
  it: open an issue.
- "Start when I log in" writes one file, `DesignTrace.cmd`, in your Startup
  folder (`shell:startup`), and unticking it deletes that file.
- Its log, `%LOCALAPPDATA%\DesignTrace\DesignTrace.log`, holds file names and
  counts, never comment text or tokens.
- If DesignTrace.exe ends for any reason, the engine stops with it.

## Your Figma token

- It is in `~/.designtrace/credentials.json`, created so that only your user
  account can read it. It is not encrypted, the same as with other command-line
  tools. **Settings > Remove the token from this computer** deletes it.
- It is never written to the record, the log, a shared file or an export.
- Give it only `file_comments:read`, `file_content:read` and `file_metadata:read`, and set an expiry.
- A Figma token is not limited to one file: it can read every file your account
  can open. DesignTrace only asks for the files you add.

## Things to know before using it at work

- Whoever can open the record folder or a shared file can read the comments,
  including comments that were later edited or deleted in Figma.
- The record is not encrypted. Use disk encryption (BitLocker, FileVault).
- Someone who can write to a shared record folder could change what others see.
  Share it only with people you trust with the comments.
- Ask whoever is responsible for data protection before you record other
  people's comments for a long time. See [PRIVACY.md](PRIVACY.md).

## What the tests check

`test/leak.test.js` runs the whole app against a pretend Figma and fails if
anything but `api.figma.com` is called, if the token turns up in any file but
`credentials.json`, if the screen answers a stranger, if a hostile name or
comment becomes HTML, a script or a formula, or if this repository holds a
token, an email address or a real file link.

## Reporting a problem

Please open a private security advisory on the GitHub repository (Security >
Report a vulnerability) rather than a public issue. Do not include real Figma
data or tokens in a report.
