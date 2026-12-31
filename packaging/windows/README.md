# DesignTrace for Windows

A small icon near the clock. No installer: a folder you unzip, and a file you
double-click.

## Use it

1. Download `DesignTrace-…-windows.zip` from the
   [Releases page](https://github.com/rdmdandy/DesignTrace/releases) and unzip
   it anywhere (right-click > Extract All).
2. Double-click **DesignTrace.exe**. It is not signed with a paid certificate,
   so Windows may show "Windows protected your PC, unknown publisher": choose
   **More info > Run anyway**. If your antivirus names a **virus**, do not
   override it; open an issue. On a PC with Smart App Control turned on,
   Windows blocks every unsigned app: run DesignTrace from the source code there.
3. A blue speech-bubble icon appears near the clock; if you do not see it,
   click the small arrow there, and drag the icon out to keep it visible.
   The screen opens in your browser: follow the four steps, once.

| | |
|---|---|
| Click the icon | Opens DesignTrace: your Figma files, their sheets, settings (Google sign-in, Figma token, how often, grouping) |
| Right-click | Menu: open a sheet, **Turn off / Turn on**, Sync now, **Start when I log in**, **Quit** |
| Grey icon | Recording is off. Nothing is sent to Figma or Google until you turn it on |
| Quit | Stops everything. Nothing keeps running |

Closing the browser tab does not stop DesignTrace; the icon is the app.

## What is in the folder

| | |
|---|---|
| `DesignTrace.exe` | The icon and its menu, compiled from [DesignTrace.cs](DesignTrace.cs) |
| `core\`, `cli\` | DesignTrace itself, the same files as in this repo |
| `node.exe` | Node.js from nodejs.org (licence in `node-LICENSE.txt`) |

Nothing is written outside the folder except: your sign-ins in
`%USERPROFILE%\.designtrace`, a log in `%LOCALAPPDATA%\DesignTrace`, and, only
while "Start when I log in" is ticked, one file `DesignTrace.cmd` in your
Startup folder.

To remove it: untick "Start when I log in", Quit, delete the folder, and
delete `%USERPROFILE%\.designtrace` if you also want the sign-ins gone.

## Build it yourself

```
powershell -File packaging\windows\build.ps1
powershell -File packaging\windows\smoke-test.ps1 build\windows\DesignTrace
```

The first makes `build\windows\DesignTrace-<version>-windows.zip`. The second
starts it with throwaway folders, reads its menu, ticks and unticks "Start
when I log in" and presses Quit.

From a copy of this repo you do not need to build anything: with Node.js
installed, `DesignTrace.bat` in the repo folder runs the same DesignTrace in a
window, without the icon.
