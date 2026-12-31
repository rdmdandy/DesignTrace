# Security

## What DesignTrace can reach

- **Figma:** read-only calls to `api.figma.com` for the one file you connect:
  comments, version list, and frame names. It never writes to Figma.
- **Route A (automatic):** it signs in to Google with a client you created
  yourself and asks for one permission, `drive.file`: it can create sheets and
  one folder for them, edit what it created, and cannot see any other file. It stores its
  settings in `~/.designtrace`.
- **Route B (script inside the sheet):** the script is limited to the sheet it
  is pasted into (`@OnlyCurrentDoc`). It asks for permission to edit that
  sheet, to call an external service (Figma), and to create its own timed
  triggers.
- **Route C (files only):** it reads and writes only inside its `data/` folder
  (or the folder you pass with `--out`).

There is no DesignTrace server and no shared DesignTrace app at Google or
Figma. No data is sent anywhere else, no usage is reported, and no AI model is
called.

## The app screen

Route A shows a screen served from your own computer at `127.0.0.1`, port
47615, for as long as the app runs. It answers only requests that carry a key
made fresh at every start (known to the Mac app's own window or the Windows
icon, or printed in your terminal), only on that exact address, and only JSON requests, so another
web page cannot drive it. Without the key it says only that it is running and
which version. Google's answer to the sign-in is checked against a one-time
value (state) and a code challenge (PKCE). The guide (`/guide`) needs no key: it is
the same public page as in this repository.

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

## Your Figma token and Google sign-in

- Route A: stored in `~/.designtrace/credentials.json`, created so that only
  your user account can read it. They are not encrypted on disk, the same as
  other command-line tools. Delete the folder to remove them.
- Route B: stored in the Apps Script *user* properties of the person who
  ran Set up. Other editors of the sheet cannot read it. The timed trigger runs
  as that person. "Disconnect" deletes it.
- Route C: taken from the `FIGMA_TOKEN` environment variable or typed at
  start. It is never written to disk.
- Give the token only the read scopes listed in the README, and set an expiry.
- A Figma token is not limited to one file: it can read comments on every file
  your account can open. DesignTrace only requests the files you connect.

## Things to know before using it at work

- Anyone who can open the sheet can read the recorded comments, including
  comments that were later deleted in Figma. Share the sheet accordingly.
- An editor of the sheet can also edit the script. Give edit access only to
  people you would trust with the comments.
- Comment text is treated as untrusted: it is written as plain text and cannot
  become a spreadsheet formula.

## Reporting a problem

Please open a private security advisory on the GitHub repository (Security >
Report a vulnerability) rather than a public issue. Do not include real Figma
data or tokens in a report.
