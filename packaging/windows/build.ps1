# Builds the Windows download: one zip with DesignTrace.exe, the engine and Node.js.
#
#   powershell -File packaging\windows\build.ps1
#
# Output: build\windows\DesignTrace-<version>-windows.zip
# Unzip it anywhere and double-click DesignTrace.exe. Nothing is installed.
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

Write-Output "== DesignTrace.exe $version"
# the icon file: every size from design/icons, so Windows never has to scale one (scripts/icons.js draws them)
$icons = Join-Path $root 'design\icons'
$pictures = @(16, 20, 24, 32, 40, 48, 64, 128, 256 | ForEach-Object { @{ size = $_; bytes = [System.IO.File]::ReadAllBytes((Join-Path $icons "icon-$_.png")) } })
$ico = Join-Path $out 'DesignTrace.ico'
$w = New-Object System.IO.BinaryWriter([System.IO.File]::Create($ico))
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$pictures.Count)
$offset = 6 + 16 * $pictures.Count
foreach ($p in $pictures) {
  $w.Write([byte]($p.size % 256)); $w.Write([byte]($p.size % 256)); $w.Write([byte]0); $w.Write([byte]0)     # 0 means 256
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$p.bytes.Length); $w.Write([uint32]$offset)
  $offset += $p.bytes.Length
}
foreach ($p in $pictures) { $w.Write([byte[]]$p.bytes) }
$w.Close()
# the icon near the clock, in colour (on) and grey (off)
$tray = foreach ($size in 16, 20, 24, 32, 40, 48) { foreach ($kind in 'icon', 'off') { "/resource:$(Join-Path $icons "$kind-$size.png"),$kind-$size.png" } }

# what Windows shows under Properties > Details
$info = Join-Path $out 'AssemblyInfo.cs'
@"
using System.Reflection;
[assembly: AssemblyTitle("DesignTrace")]
[assembly: AssemblyProduct("DesignTrace")]
[assembly: AssemblyDescription("Records Figma comment threads into a Google Sheet. https://github.com/rdmdandy/DesignTrace")]
[assembly: AssemblyCopyright("MIT licence")]
[assembly: AssemblyVersion("$version.0")]
[assembly: AssemblyFileVersion("$version.0")]
"@ | Set-Content -Encoding UTF8 $info
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /platform:anycpu /optimize+ /warn:4 /warnaserror+ "/out:$app\DesignTrace.exe" "/win32icon:$ico" "/win32manifest:$PSScriptRoot\app.manifest" $tray `
  /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll "$PSScriptRoot\DesignTrace.cs" $info
if ($LASTEXITCODE -ne 0) { throw 'DesignTrace.exe did not compile.' }

Copy-Item -Recurse (Join-Path $root 'core') (Join-Path $app 'core')
Copy-Item -Recurse (Join-Path $root 'cli') (Join-Path $app 'cli')
New-Item -ItemType Directory -Path (Join-Path $app 'docs') | Out-Null
Copy-Item (Join-Path $root 'docs\guide.html') (Join-Path $app 'docs\guide.html')
Copy-Item (Join-Path $root 'docs\guide.html') (Join-Path $app 'DesignTrace guide.html')
Copy-Item (Join-Path $root 'LICENSE'), (Join-Path $root 'package.json'), (Join-Path $PSScriptRoot 'READ ME FIRST.txt') $app

Remove-Item -Recurse -Force $nodeDir, $nodeZip, $ico, $info
$zip = Join-Path $out "DesignTrace-$version-windows.zip"
Compress-Archive -Path $app -DestinationPath $zip
Write-Output ("Built $zip ({0:N0} MB)" -f ((Get-Item $zip).Length / 1MB))
