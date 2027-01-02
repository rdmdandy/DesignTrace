# Privacy

DesignTrace is a program that runs on your own computer. The people who write
it receive nothing from it: there is no DesignTrace server, no account, no usage
reporting and no advertising.

## What it reads

From Figma, for the files you add: the comments, replies, reactions, resolved
status, the Figma names of the people who wrote them, and the names of the file,
its folder, pages, sections and artboards, with the biggest text on an artboard that has no name.

It writes to Figma only if you turn on **Vote from DesignTrace**: then it adds or
removes your emoji on a comment.

## Where it goes

- The record is a folder on your computer (`.designtrace/record` in your home
  folder), or a folder you choose. Nothing is copied there before you ticked which
  files. Files you add later are saved in the chosen folder. If you choose a synced or shared folder,
  everyone with access to it can read the comments, and the company that runs it
  stores them.
- Your settings and your Figma token stay in `.designtrace` in your home folder,
  also when the record is somewhere else.
- A small log holds file names and counts, never comment text or tokens.

It talks to `api.figma.com` and to nobody else.

## When something leaves your computer

Only when you do it yourself:

- **Share history** and **Export** save a file. Whoever gets it can read it. You
  can hide names and Figma links in a shared file, also links inside comments. That
  covers everyone who commented or voted. Other names inside a comment stay, so
  look at it first.
- **Sort with your own AI** gives you a text to copy. It holds comments, without
  the names of who wrote them. Paste it only into an AI your company allows.
  DesignTrace never calls an AI.

## Removing it

Quit DesignTrace and delete the `.designtrace` folder (and your own record
folder, if you chose one). Delete the token in Figma under Settings > Security.
"Stop recording" in the app keeps what was saved, and so does deleting a comment
in Figma: DesignTrace keeps comments that were deleted there, marked as gone.

## Who is responsible

You or your company decide what is recorded and who sees it. If you record
comments from other people, tell them. Data protection law may apply to you,
because the record holds names and what people wrote.

Technical details are in [SECURITY.md](SECURITY.md). For questions, open an
issue on the GitHub repository, without real Figma data or tokens.
