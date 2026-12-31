# Privacy

DesignTrace is a program that runs on your own computer. The people who write
it receive nothing from it: there is no DesignTrace server, no DesignTrace
account, no usage reporting, no advertising and no AI model.

## What it reads

- **From Figma:** the comments, replies, resolved status, commenters' Figma
  names, version list and frame names of the files you add. It never writes to
  Figma.
- **From Google:** only the Google Sheets, and the one folder, it created itself (permission
  `drive.file`). It cannot see any other file in your Drive.

## Where it goes

- The comments are written to a Google Sheet in **your own** Google Drive, one
  sheet per Figma file. Whoever you share that sheet, or its folder, with can
  read them.
- Your settings, your Google sign-in and your Figma token stay in the folder
  `.designtrace` in your home folder on your computer.
- A small log on your computer holds file names and counts, never comment text
  or tokens.

It talks to Figma and Google and to nobody else. Data from Google is used only
to keep those sheets up to date. It is not sold, shared, or used for anything
else.

## Removing it

- Quit DesignTrace and delete the `.designtrace` folder: this removes the
  sign-ins and settings.
- Remove its access at <https://myaccount.google.com/permissions>, and delete
  the token in Figma under Settings > Security.
- The sheets are yours: keep or delete them in Google Drive.

## Who is responsible

You sign in through a Google client that you or your company created, so you or
your company decide what is recorded and who sees it. If you record comments
from other people, tell them. A company can link its own privacy policy in its
Google client instead of this page.

Technical details are in [SECURITY.md](SECURITY.md). For questions, open an
issue on the GitHub repository, without real Figma data or tokens.
