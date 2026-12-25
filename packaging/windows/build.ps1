# Builds the Windows download: one zip with DesignTrace and Node.js inside.
#
#   powershell -ExecutionPolicy Bypass -File packaging\windows\build.ps1
#
# Output: build\windows\DesignTrace-<version>-windows.zip
# Unzip it anywhere and double-click DesignTrace.bat. Nothing is installed.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$out = Join-Path $root 'build\windows'
$app = Join-Path $out 'DesignTrace'
if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Force -Path $app | Out-Null

Write-Output '== Node.js for Windows, straight from nodejs.org, checked against its published checksum'
$line = if ($env:DESIGNTRACE_NODE_LINE) { $env:DESIGNTRACE_NODE_LINE } else { 'latest-v22.x' }
$base = "https://nodejs.org/dist/$line"
$sums = (Invoke-WebRequest "$base/SHASUMS256.txt" -UseBasicParsing).Content
$found = [regex]::Match($sums, '([0-9a-f]{64})\s+(node-v[0-9.]+-win-x64\.zip)')
if (-not $found.Success) { throw "No Node.js build for Windows in $base" }
$zipName = $found.Groups[2].Value
$nodeZip = Join-Path $out $zipName
Invoke-WebRequest "$base/$zipName" -OutFile $nodeZip -UseBasicParsing
if ((Get-FileHash $nodeZip -Algorithm SHA256).Hash.ToLower() -ne $found.Groups[1].Value) { throw 'The Node.js download does not match its checksum.' }
Expand-Archive -Path $nodeZip -DestinationPath $out
$nodeDir = Join-Path $out ($zipName -replace '\.zip$', '')
Copy-Item (Join-Path $nodeDir 'node.exe') (Join-Path $app 'node.exe')
Copy-Item (Join-Path $nodeDir 'LICENSE') (Join-Path $app 'node-LICENSE.txt')
Write-Output "   $zipName"

Write-Output "== DesignTrace $version"
Copy-Item -Recurse (Join-Path $root 'core') (Join-Path $app 'core')
Copy-Item -Recurse (Join-Path $root 'cli') (Join-Path $app 'cli')
New-Item -ItemType Directory -Force -Path (Join-Path $app 'packaging\windows') | Out-Null
Copy-Item (Join-Path $root 'packaging\windows\tray.ps1') (Join-Path $app 'packaging\windows\tray.ps1')
Copy-Item (Join-Path $root 'DesignTrace.bat'), (Join-Path $root 'LICENSE'), (Join-Path $root 'package.json') $app
Copy-Item (Join-Path $root 'packaging\windows\READ ME FIRST.txt') $app

Remove-Item -Recurse -Force $nodeDir, $nodeZip
$zip = Join-Path $out "DesignTrace-$version-windows.zip"
Compress-Archive -Path $app -DestinationPath $zip
Write-Output ("Built $zip ({0:N0} MB)" -f ((Get-Item $zip).Length / 1MB))
