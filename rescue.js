// The failsafe. The working version starts this small Windows script just before it installs a new one. If the new one has not shown its boards in time, the script puts the working version back.
// It lives outside the app, so it still works when the new version cannot start at all. Every version must call opened() once its boards are on screen, or it will be rolled back.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$exe = $env:FB_EXE; $dir = $env:FB_DIR; $new = $env:FB_NEW; $old = $env:FB_OLD; $setup = Join-Path $dir 'setup.exe'
function Log($t) { Add-Content (Join-Path $dir 'log.txt') "$(Get-Date -Format s) $t" }
# The dot at the end keeps 1.4.2 apart from 1.4.20, and works for 1.4.2 as well as 1.4.2.0.
function Version($f) { $v = [string](Get-Item $f).VersionInfo.ProductVersion; if ($v) { $v.Trim() + '.' } }
function Opened { (Get-Content (Join-Path $dir 'opened.txt') -Raw).Trim() -eq $new }
Log "Installing $new over $old"
for ($i = 0; $i -lt 180 -and !(Opened) -and !(Version $exe).StartsWith("$new."); $i++) { Start-Sleep 1 }
for ($i = 0; $i -lt 45 -and !(Opened); $i++) { Start-Sleep 1 }
if (Opened) { Log "$new opened"; Remove-Item $setup; exit }
$now = Version $exe
if ($now -and !$now.StartsWith("$new.") -and !$now.StartsWith("$old.")) { Log "Now on $now, nothing to do"; exit }
if ($now.StartsWith("$old.") -and (Get-Process Forgeboard | Where-Object Path -eq $exe)) { Log "$new was not installed, $old is running"; exit }
Log "$new did not open. Putting $old back"
Set-Content (Join-Path $dir 'bad.txt') $new
Get-Process Forgeboard | Where-Object Path -eq $exe | Stop-Process -Force
if (!(Version $setup).StartsWith("$old.")) { Log 'Getting the old version from GitHub'; [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -UseBasicParsing "$env:FB_URL/v$old/Forgeboard-Setup-$old.exe" -OutFile $setup }
if (!(Version $setup).StartsWith("$old.")) { Log 'Could not get the old version'; exit }
Start-Process $setup '--updated /S --force-run' -Wait
Log "Back on $(Version $exe)"
`;
const box = root => path.join(root, 'rescue'), get = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch (e) { return ''; } };
module.exports = {
  // Called right before an update. cached is the installer this copy came from, which Windows setup keeps.
  arm({ root, exe, old, next, cached, url }) {
    const d = box(root); fs.mkdirSync(d, { recursive: true }); fs.rmSync(path.join(d, 'opened.txt'), { force: true });
    try { fs.copyFileSync(cached, path.join(d, 'setup.exe')); } catch (e) {}
    fs.writeFileSync(path.join(d, 'rescue.ps1'), SCRIPT);
    if (process.platform !== 'win32') return null;
    // Started through cmd so it keeps running after the app closes. PowerShell started detached exits at once without a word.
    const sys = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32'), p = spawn(path.join(sys, 'cmd.exe'), ['/d', '/c', 'start', '/b', '', path.join(sys, 'WindowsPowerShell\\v1.0\\powershell.exe'), '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', 'rescue.ps1'], { windowsHide: true, stdio: 'ignore', cwd: d, env: { ...process.env, FB_EXE: exe, FB_DIR: d, FB_NEW: next, FB_OLD: old, FB_URL: url } });
    p.on('error', () => {}); p.unref(); return p;
  },
  opened(root, v) { const d = box(root); if (fs.existsSync(d)) fs.writeFileSync(path.join(d, 'opened.txt'), v); },
  bad: root => get(path.join(box(root), 'bad.txt')), SCRIPT
};
