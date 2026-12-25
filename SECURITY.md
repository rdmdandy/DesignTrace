# Security

## What DesignTrace can reach

- **Figma:** read-only calls to `api.figma.com` for the one file you connect:
  comments, version list, and frame names. It never writes to Figma.
- **Google Sheet mode:** the script is limited to the sheet it is pasted into
  (`@OnlyCurrentDoc`). It asks for permission to edit that sheet, to call an
  external service (Figma), and to create its own timed triggers.
- **Terminal mode:** it reads and writes only inside its `data/` folder (or the
  folder you pass with `--out`).

There is no DesignTrace server. No data is sent anywhere else, and no AI model
is called.

## Your Figma token

- Sheet mode: stored in the Apps Script *user* properties of the person who
  ran Set up. Other editors of the sheet cannot read it. The timed trigger runs
  as that person. "Disconnect" deletes it.
- Terminal mode: taken from the `FIGMA_TOKEN` environment variable or typed at
  start. It is never written to disk.
- Give the token only the read scopes listed in the README, and set an expiry.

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
