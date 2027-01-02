# Architecture

```
   api.figma.com                                        a person
        |  comments, names of pages and artboards          |  (sorts, adds versions: optional)
        v                                                  v
   cli/figma.js                                      cli/screen.js  (browser)
        |                                                  |
        +------------------> cli/app.js <------------------+   127.0.0.1 only
                                  |
                             cli/record.js  ---->  <folder>/<file key>/figma-<computer>.json
                                  |                                    sorted-<computer>.json
                                  v
              cli/suggest.js (names)  +  cli/chat.js (order, search, bubbles, shared file)
```

The Mac program (`packaging/mac/main.swift`) and `DesignTrace.exe`
(`packaging/windows/DesignTrace.cs`) hold no logic. They start the engine with
the Node.js inside the download, show its screen and an icon, and hold its input
open: when they go away for any reason, the engine stops too.

## The record

There is no database. Per Figma file and per computer there are two JSON files:

| File | Holds |
|---|---|
| `figma-<computer>.json` | Every comment this computer saw, with all earlier texts, and the names around it |
| `sorted-<computer>.json` | What people changed: names and parents of functions, where a thread belongs, versions and where they stand |

**A file never has two writers.** Each computer writes its own two files and
reads everyone's, so a team can share the folder with any sync service, which
would otherwise make "conflicted copies". `<computer>` is a random number.

Joining them:

- Comments: the copy that changed last wins, and all earlier texts are kept.
  A copy from a clock that is more than five minutes ahead is kept but never wins.
- Everything read from these files is checked first (`validate` in `cli/record.js`). Entries
  that do not fit are skipped and the screen names the file; links are built from ids.
- Sorting: every single fact (the name of a function, the place of a thread) has
  a time, and the latest wins. Two people can sort at the same time.

Saving is "whole or not at all": write a new file, flush it, rename it over the
old one, keep a `.bak`. A file that cannot be read is set aside, never
overwritten. A comment that disappears from Figma is marked as gone and stays.

## Functions make themselves

`cli/suggest.js` reads the way from the page to the artboard and drops names that
say nothing ("Page 1", "Frame 12", "v2", "iPhone 15"). What is left is the
function. If an artboard has no real name, its biggest text is used.

These functions are not stored. They are worked out each time from the names in
Figma, with an id made from the path. Only what a person changes is saved, and it
always wins. A name that says something is read once and then kept, so renaming
"Card form" in Figma later does not move its threads. One that says nothing
("Frame 12") is looked at again, and its threads move when it gets a real name.

Threads without any useful name are under "Ungrouped". For those a person can copy a
question to the AI their company allows and paste the answer. The app calls no AI.

## Checking Figma

| Call | When |
|---|---|
| `GET /v1/files/:key/comments` | Every check (5 minutes by default) |
| `GET /v1/files/:key/meta` | Once a day for each file: its name and its folder. After a refusal (no `file_metadata:read`) one file asks again after a day |
| `GET /v1/files/:key?ids=…&depth=6` | For artboards not seen before, all in one request. For ones without a name again after 2 days, or on "Check Figma now" |
| `POST` / `DELETE …/reactions` | Only when a person votes, and voting is on |

If Figma refuses names (a small monthly allowance on Viewer seats), comments are
still recorded and names are asked for later. If Figma cannot be reached, nothing
is changed and nothing is marked as deleted.

## Sharing

`chat.sharePage` draws the same bubbles as the app into one HTML file, without
scripts, with a policy that forbids loading anything. The voting state and
earlier texts are in the file as text and links.

## Not built, on purpose

- No server, so no webhooks and no live link to share.
- No editing or resolving of Figma comments.
- No queue of unsorted things.
