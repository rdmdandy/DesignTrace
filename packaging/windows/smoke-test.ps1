# Starts a freshly built DesignTrace for Windows and checks that it really runs:
#
#   powershell -File packaging\windows\smoke-test.ps1 build\windows\DesignTrace
#
#   1. DesignTrace.exe starts the engine with the Node.js in the folder
#   2. its menu is built, and "Start when I log in" ticks and unticks (one file, then gone)
#   3. Quit stops the engine
#   4. when DesignTrace.exe is ended the hard way, the engine stops too
#
# Uses throwaway folders, so it never touches a real ~/.designtrace or your Startup folder.
param([Parameter(Mandatory = $true)][string]$App)
$ErrorActionPreference = 'Stop'
$exe = Join-Path (Resolve-Path $App).Path 'DesignTrace.exe'
$port = if ($env:DESIGNTRACE_PORT) { $env:DESIGNTRACE_PORT } else { '47615' }
$temp = Join-Path ([System.IO.Path]::GetTempPath()) ('designtrace-check-' + [guid]::NewGuid().ToString('N'))
$env:DESIGNTRACE_HOME = Join-Path $temp 'home'
$env:DESIGNTRACE_STARTUP_FOLDER = Join-Path $temp 'startup'
New-Item -ItemType Directory -Force -Path $env:DESIGNTRACE_HOME, $env:DESIGNTRACE_STARTUP_FOLDER | Out-Null

function Answers { try { Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/health" -TimeoutSec 2 | Out-Null; $true } catch { $false } }
if (Answers) { throw "Something is already running on port $port. Quit DesignTrace first, or set DESIGNTRACE_PORT." }

$report = Join-Path $temp 'report.txt'
$run = Start-Process $exe -ArgumentList '--check', "`"$report`"" -PassThru
if (-not $run.WaitForExit(90000)) { $run.Kill(); throw 'DesignTrace.exe did not finish its check.' }
if (-not (Test-Path $report)) { throw 'DesignTrace.exe wrote no report.' }
$said = Get-Content $report -Raw
Write-Output $said
foreach ($expected in 'menu: Set-up is not finished | -- | Finish set-up', 'Quit DesignTrace') {
  if (-not $said.Contains($expected)) { throw "Missing in the report: $expected" }
}
if ($said -match 'MISSING|FAILED') { throw 'The check found a problem.' }
if ($said -notmatch 'after ticking: .*Start when I log in \[x\]') { throw 'Start at login did not tick.' }
if ($said -match 'after unticking: .*Start when I log in \[x\]') { throw 'Start at login did not untick.' }
if (@(Get-ChildItem $env:DESIGNTRACE_STARTUP_FOLDER).Count -ne 0) { throw 'The start-at-login file was left behind.' }
if (Answers) { throw 'The engine is still running after Quit.' }

$run = Start-Process $exe -ArgumentList '--hidden' -PassThru
for ($i = 0; $i -lt 50 -and -not (Answers); $i++) { Start-Sleep -Milliseconds 300 }
if (-not (Answers)) { throw 'DesignTrace.exe did not start the second time.' }
$run.Kill()
Start-Sleep -Seconds 3
if (Answers) { throw 'The engine is still running after DesignTrace.exe was ended.' }

Remove-Item -Recurse -Force $temp
Write-Output 'DesignTrace.exe started the engine, its menu works, start at login ticks and unticks, and the engine always stops with it.'
