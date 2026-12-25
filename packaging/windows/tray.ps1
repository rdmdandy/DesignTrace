# DesignTrace for Windows: a small icon near the clock.
#
# Started by DesignTrace.bat. It starts the DesignTrace engine (cli/designtrace.js)
# without a window and gives it an icon in the notification area with a menu:
# open the screen, open any file's Google Sheet, turn recording off and on,
# sync now, start when I log in, quit.
#
# Quit stops everything. If this script goes away for any reason, the engine
# stops too. Nothing here talks to the internet; only the engine does, and only
# to Google and Figma.
param([switch]$Hidden, [switch]$NoScreen)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Net.WebRequest]::DefaultWebProxy = New-Object System.Net.WebProxy   # this computer only: never through a proxy

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$port = if ($env:DESIGNTRACE_PORT) { [int]$env:DESIGNTRACE_PORT } else { 47615 }   # another port only for testing
$base = "http://127.0.0.1:$port"

function Tell([string]$text) {
  if ($env:DESIGNTRACE_QUIET) { Write-Output $text; return }                      # automated checks: no dialog
  [System.Windows.Forms.MessageBox]::Show($text, 'DesignTrace') | Out-Null
}

# one copy at a time
$isFirst = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\DesignTraceTray', [ref]$isFirst)
if (-not $isFirst) {
  Tell 'DesignTrace is already running. Its icon is near the clock; click the small arrow there to see hidden icons.'
  exit 0
}

# Node.js: the copy that came in the folder, or the installed one
$node = Join-Path $root 'node.exe'
if (-not (Test-Path $node)) {
  $found = Get-Command node -ErrorAction SilentlyContinue
  if (-not $found) {
    Tell 'DesignTrace needs Node.js. Install the LTS version from https://nodejs.org and start DesignTrace again.'
    exit 1
  }
  $node = $found.Source
}

$key = if ($env:DESIGNTRACE_KEY -match "^[A-Za-z0-9]{24,80}$") { $env:DESIGNTRACE_KEY } else { ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")).Substring(0, 40) }
$logFolder = Join-Path $env:LOCALAPPDATA 'DesignTrace'
New-Item -ItemType Directory -Force -Path $logFolder | Out-Null
$logFile = Join-Path $logFolder 'DesignTrace.log'

$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $node
$start.Arguments = '"' + (Join-Path $root 'cli\designtrace.js') + '"'
$start.WorkingDirectory = $root
$start.UseShellExecute = $false
$start.CreateNoWindow = $true
$start.RedirectStandardInput = $true     # the engine watches this: when we go away, it stops
$start.EnvironmentVariables['DESIGNTRACE_KEY'] = $key
$start.EnvironmentVariables['DESIGNTRACE_PORT'] = "$port"
$start.EnvironmentVariables['DESIGNTRACE_HELD'] = '1'
$start.EnvironmentVariables['DESIGNTRACE_LOG'] = $logFile
$start.EnvironmentVariables['DESIGNTRACE_TRAY'] = $PSCommandPath
$script:engine = [System.Diagnostics.Process]::Start($start)

function Ask([string]$path, $body) {
  $uri = "$base$path" + $(if ($path.Contains('?')) { '&' } else { '?' }) + "k=$key"
  try {
    if ($null -ne $body) {
      return Invoke-RestMethod -Uri $uri -Method Post -ContentType 'application/json' -Body ($body | ConvertTo-Json -Compress) -TimeoutSec 120
    }
    return Invoke-RestMethod -Uri $uri -TimeoutSec 4
  } catch { return $null }
}

# wait until the engine answers
$alive = $false
for ($i = 0; $i -lt 100 -and -not $script:engine.HasExited; $i++) {
  try {
    $health = Invoke-RestMethod -Uri "$base/api/health" -TimeoutSec 2
    if ($health.app -eq 'designtrace') { $alive = $true; break }
  } catch { }
  Start-Sleep -Milliseconds 200
}
if ($script:engine.HasExited -or -not $alive) {
  Tell "DesignTrace could not start. It may already be running in another window. Details: $logFile"
  if (-not $script:engine.HasExited) { $script:engine.Kill() }
  exit 1
}

function New-TrayIcon([bool]$on) {
  $bitmap = New-Object System.Drawing.Bitmap(32, 32)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $color = if ($on) { [System.Drawing.Color]::FromArgb(11, 87, 208) } else { [System.Drawing.Color]::FromArgb(140, 140, 140) }
  $brush = New-Object System.Drawing.SolidBrush($color)
  $g.FillEllipse($brush, 1, 2, 30, 23)
  $tail = [System.Drawing.Point[]]@((New-Object System.Drawing.Point(7, 20)), (New-Object System.Drawing.Point(5, 31)), (New-Object System.Drawing.Point(17, 23)))
  $g.FillPolygon($brush, $tail)
  $g.FillRectangle([System.Drawing.Brushes]::White, 8, 9, 16, 3)
  $g.FillRectangle([System.Drawing.Brushes]::White, 8, 15, 11, 3)
  $g.Dispose()
  return [System.Drawing.Icon]::FromHandle($bitmap.GetHicon())
}
$script:iconOn = New-TrayIcon $true
$script:iconOff = New-TrayIcon $false
$script:state = $null
$script:stopped = $false

$script:tray = New-Object System.Windows.Forms.NotifyIcon
$script:tray.Icon = $script:iconOn
$script:tray.Text = 'DesignTrace'
$script:tray.Visible = $true
$menu = New-Object System.Windows.Forms.ContextMenuStrip
$script:tray.ContextMenuStrip = $menu

function Show-Screen { Start-Process "$base/?k=$key" }

function Stop-All {
  $script:stopped = $true
  $script:timer.Stop()
  $script:tray.Visible = $false
  $script:tray.Dispose()
  try { $script:engine.StandardInput.Close() } catch { }
  try { if (-not $script:engine.HasExited -and -not $script:engine.WaitForExit(1500)) { $script:engine.Kill() } } catch { }
  [System.Windows.Forms.Application]::Exit()
}

function Update-State {
  if ($script:engine.HasExited) { Stop-All; return }     # "Quit" was pressed on the screen, or the engine stopped
  $fresh = Ask '/api/state?peek=1' $null
  if ($null -eq $fresh) { return }
  $script:state = $fresh
  $script:tray.Icon = if ($fresh.paused) { $script:iconOff } else { $script:iconOn }
  $script:tray.Text = if ($fresh.paused) { 'DesignTrace is off' } else { 'DesignTrace is on' }
}

function Add-Item([string]$text, [scriptblock]$action, [bool]$checked = $false) {
  $item = New-Object System.Windows.Forms.ToolStripMenuItem($text)
  $item.Checked = $checked
  if ($action) { $item.Add_Click($action) } else { $item.Enabled = $false }
  [void]$menu.Items.Add($item)
}

function Build-Menu {
  $menu.Items.Clear()
  $s = $script:state
  $files = @()
  if ($s -and $s.files) { $files = @($s.files) }
  $ready = $s -and $s.client -and $s.google -and $s.figma -and $files.Count -gt 0
  $problems = @($files | Where-Object { $_.problem }).Count
  $headline = "Recording $($files.Count) Figma file" + $(if ($files.Count -ne 1) { 's' })
  if (-not $ready) { $headline = 'Set-up is not finished' }
  elseif ($s.paused) { $headline = 'DesignTrace is off' }
  elseif ($problems -gt 0) { $headline = "Running, but $problems file" + $(if ($problems -ne 1) { 's need' } else { ' needs' }) + ' attention' }
  Add-Item $headline $null
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item $(if ($ready) { 'Open DesignTrace (settings)' } else { 'Finish set-up' }) { Show-Screen }
  foreach ($f in $files) {
    $sheet = [string]$f.sheetUrl
    if ($sheet.StartsWith('https://')) { Add-Item ("Open sheet: " + $f.name) ([scriptblock]::Create("Start-Process '$($sheet.Replace("'", "''"))'")) }
  }
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  if ($ready) {
    if ($s.paused) { Add-Item 'Turn on' { Ask '/api/settings' @{ paused = $false } | Out-Null; Update-State } }
    else {
      Add-Item 'Turn off (pause recording)' { Ask '/api/settings' @{ paused = $true } | Out-Null; Update-State }
      Add-Item 'Sync now' { Ask '/api/sync' @{} | Out-Null; Update-State }
    }
  }
  Add-Item 'Start when I log in' {
    $reply = Ask '/api/settings' @{ startAtLogin = (-not [bool]$script:state.startAtLogin) }
    if ($reply -and $reply.error) { Tell $reply.error }
    Update-State
  } ([bool]($s -and $s.startAtLogin))
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  Add-Item 'Quit DesignTrace (stops recording)' { Stop-All }
}
$menu.Add_Opening({ try { Build-Menu } catch { Add-Content -Path $logFile -Value ("tray menu: " + $_.Exception.Message + ' @ ' + $_.InvocationInfo.ScriptLineNumber) } })
$script:tray.Add_MouseClick({ param($sender, $e) if ($e.Button -eq [System.Windows.Forms.MouseButtons]::Left) { Show-Screen } })

$script:timer = New-Object System.Windows.Forms.Timer
$script:timer.Interval = 3000
$script:timer.Add_Tick({ try { Update-State } catch { Add-Content -Path $logFile -Value ("tray: " + $_.Exception.Message + ' @ ' + $_.InvocationInfo.ScriptLineNumber) } })
$script:timer.Start()
Update-State

if (-not $Hidden) {
  if (-not $NoScreen) { Show-Screen }
  if (-not $env:DESIGNTRACE_QUIET) { $script:tray.ShowBalloonTip(6000, 'DesignTrace is running', 'Its icon is here, near the clock. Click it to open DesignTrace; right-click for the menu and Quit.', [System.Windows.Forms.ToolTipIcon]::Info) }
}

# Automated check (packaging/windows/smoke-test.ps1): press the menu items ourselves and say what happened.
if ($env:DESIGNTRACE_SELFTEST) {
  $press = { param($text) $it = $menu.Items | Where-Object { $_.Text -like $text } | Select-Object -First 1; if ($it) { $it.PerformClick(); [System.Windows.Forms.Application]::DoEvents() } else { Write-Output "MISSING: $text" } }
  Build-Menu
  Write-Output ('menu: ' + (($menu.Items | ForEach-Object { if ($_ -is [System.Windows.Forms.ToolStripSeparator]) { '--' } else { $_.Text + $(if ($_.Checked) { ' [x]' }) } }) -join ' | '))
  & $press 'Start when I log in'
  Build-Menu
  Write-Output ('after ticking start at login: ' + (($menu.Items | Where-Object { $_.Text -like 'Start when*' } | ForEach-Object { $_.Text + $(if ($_.Checked) { ' [x]' }) }) -join ''))
  & $press 'Start when I log in'
  Build-Menu
  Write-Output ('after unticking: ' + (($menu.Items | Where-Object { $_.Text -like 'Start when*' } | ForEach-Object { $_.Text + $(if ($_.Checked) { ' [x]' }) }) -join ''))
  Write-Output ('icon tooltip: ' + $script:tray.Text)
  if ($env:DESIGNTRACE_SELFTEST -eq 'quit') { & $press 'Quit DesignTrace*' }
}

# Quit can come before the message loop starts (the automated check does that): then there is nothing to run.
if (-not $script:stopped) { [System.Windows.Forms.Application]::Run() }
$mutex.ReleaseMutex()
