# Starts a freshly built DesignTrace for Windows and checks that it really runs:
#
#   powershell -ExecutionPolicy Bypass -File packaging\windows\smoke-test.ps1 build\windows\DesignTrace
#
#   1. the tray icon starts the engine with the Node.js in the folder
#   2. its menu is built, and "Start when I log in" ticks and unticks (one file, then gone)
#   3. Quit stops the engine
#
# Uses throwaway folders, so it never touches a real ~/.designtrace or your Startup folder.
param([Parameter(Mandatory = $true)][string]$App)
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path $App).Path
$port = if ($env:DESIGNTRACE_PORT) { $env:DESIGNTRACE_PORT } else { '47615' }
$temp = Join-Path ([System.IO.Path]::GetTempPath()) ("designtrace-check-" + [guid]::NewGuid().ToString('N'))
$env:DESIGNTRACE_HOME = Join-Path $temp 'home'
$env:DESIGNTRACE_STARTUP_FOLDER = Join-Path $temp 'startup'
New-Item -ItemType Directory -Force -Path $env:DESIGNTRACE_HOME, $env:DESIGNTRACE_STARTUP_FOLDER | Out-Null
$env:DESIGNTRACE_QUIET = '1'
$env:DESIGNTRACE_SELFTEST = 'quit'

if (-not (Test-Path (Join-Path $app 'node.exe'))) { throw 'node.exe is not in the folder.' }
$said = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $app 'packaging\windows\tray.ps1') -NoScreen 2>&1 | Out-String
Write-Output $said
foreach ($expected in 'menu: Set-up is not finished', 'Finish set-up', 'after ticking start at login: Start when I log in [x]', 'Quit DesignTrace') {
  if (-not $said.Contains($expected)) { throw "Missing in the output: $expected" }
}
if ($said -match "after unticking: Start when I log in \[x\]") { throw 'Start at login did not untick.' }
if (@(Get-ChildItem $env:DESIGNTRACE_STARTUP_FOLDER).Count -ne 0) { throw 'The start-at-login file was left behind.' }
Start-Sleep -Seconds 2
$still = $true
try { Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/health" -TimeoutSec 2 | Out-Null } catch { $still = $false }
if ($still) { throw 'The engine is still running after Quit.' }
Write-Output 'Tray icon started the engine, its menu works, start at login ticks and unticks, Quit stopped everything.'
