const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve('.');
const distDir = path.join(rootDir, 'dist-package');

console.log('🚀 Building Standalone Windows Tablet Package (Optimized Fast Build)...');

// 1. Ensure dist folder
if (fs.existsSync(distDir)) {
  try {
    fs.rmSync(distDir, { recursive: true, force: true, maxRetries: 3 });
  } catch (e) {
    // If folder is open in explorer, continue and overwrite files
  }
}
fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(path.join(distDir, 'bin'), { recursive: true });

// 2. Copy embedded node.exe
const systemNodeExe = 'C:\\Program Files\\nodejs\\node.exe';
if (fs.existsSync(systemNodeExe)) {
  console.log('📦 Copying embedded Node.js binary (so other tablets don\'t need Node installed)...');
  fs.copyFileSync(systemNodeExe, path.join(distDir, 'bin', 'node.exe'));
} else {
  fs.copyFileSync(process.execPath, path.join(distDir, 'bin', 'node.exe'));
}

fs.copyFileSync(path.join(rootDir, 'server.js'), path.join(distDir, 'server.js'));
if (fs.existsSync(path.join(rootDir, 'central-sync.js'))) fs.copyFileSync(path.join(rootDir, 'central-sync.js'), path.join(distDir, 'central-sync.js'));
fs.copyFileSync(path.join(rootDir, 'auto-updater.js'), path.join(distDir, 'auto-updater.js'));
fs.copyFileSync(path.join(rootDir, 'version.json'), path.join(distDir, 'version.json'));
fs.copyFileSync(path.join(rootDir, 'github-sync.js'), path.join(distDir, 'github-sync.js'));
if (fs.existsSync(path.join(rootDir, 'README.md'))) fs.copyFileSync(path.join(rootDir, 'README.md'), path.join(distDir, 'README.md'));
if (fs.existsSync(path.join(rootDir, 'CONVERSATION_HISTORY.md'))) fs.copyFileSync(path.join(rootDir, 'CONVERSATION_HISTORY.md'), path.join(distDir, 'CONVERSATION_HISTORY.md'));
if (fs.existsSync(path.join(rootDir, 'config.json'))) fs.copyFileSync(path.join(rootDir, 'config.json'), path.join(distDir, 'config.json'));
if (fs.existsSync(path.join(rootDir, 'server-cert.pfx'))) fs.copyFileSync(path.join(rootDir, 'server-cert.pfx'), path.join(distDir, 'server-cert.pfx'));
if (fs.existsSync(path.join(rootDir, '.env'))) fs.copyFileSync(path.join(rootDir, '.env'), path.join(distDir, '.env'));
if (fs.existsSync(path.join(rootDir, '.env.example'))) fs.copyFileSync(path.join(rootDir, '.env.example'), path.join(distDir, '.env.example'));
fs.copyFileSync(path.join(rootDir, 'package.json'), path.join(distDir, 'package.json'));

// Compile native C# launchers first so dist-package gets fresh standalone binaries
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const iconFlag = fs.existsSync(path.join(rootDir, 'app.ico')) ? `/win32icon:"${path.join(rootDir, 'app.ico')}"` : '';
if (fs.existsSync(cscPath)) {
  if (fs.existsSync(path.join(rootDir, 'AppLauncher.cs'))) {
    console.log('🔨 Compiling CarManagement.exe & Start-App.exe (Native WebView2 Desktop App)...');
    const wvCore = path.join(rootDir, 'Microsoft.Web.WebView2.Core.dll');
    const wvForms = path.join(rootDir, 'Microsoft.Web.WebView2.WinForms.dll');
    execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${path.join(rootDir, 'CarManagement.exe')}" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Management.dll /r:"${wvCore}" /r:"${wvForms}" "${path.join(rootDir, 'AppLauncher.cs')}"`);
    fs.copyFileSync(path.join(rootDir, 'CarManagement.exe'), path.join(rootDir, 'Start-App.exe'));
  }
  if (fs.existsSync(path.join(rootDir, 'CreateAppShortcuts.cs'))) {
    execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${path.join(rootDir, 'CreateAppShortcuts.exe')}" "${path.join(rootDir, 'CreateAppShortcuts.cs')}"`);
  }
  if (fs.existsSync(path.join(rootDir, 'MakeShortcut.cs'))) {
    execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${path.join(rootDir, 'MakeShortcut.exe')}" "${path.join(rootDir, 'MakeShortcut.cs')}"`);
  }
}

['Start-App.exe', 'CarManagement.exe', 'CreateAppShortcuts.exe', 'MakeShortcut.exe', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'Start-App.bat', 'Start-Desktop-App.bat', 'Start-App-Silent.vbs', 'Start-Desktop-App-Silent.vbs'].forEach(f => {
  const p = path.join(rootDir, f);
  if (fs.existsSync(p)) {
    fs.copyFileSync(p, path.join(distDir, f));
  }
});

if (fs.existsSync(path.join(rootDir, 'runtimes'))) {
  execSync(`xcopy /E /I /Y /Q "${path.join(rootDir, 'runtimes')}\\*" "${path.join(distDir, 'runtimes')}\\"`);
}

fs.mkdirSync(path.join(distDir, 'public'), { recursive: true });
fs.mkdirSync(path.join(distDir, 'node_modules'), { recursive: true });

console.log('📦 Copying public web assets...');
execSync(`xcopy /E /I /Y /Q "${path.join(rootDir, 'public')}\\*" "${path.join(distDir, 'public')}\\"`);

console.log('📦 Copying node_modules with fast xcopy...');
const nodeModulesSrc = fs.existsSync(path.join(rootDir, 'node_modules'))
  ? path.join(rootDir, 'node_modules')
  : (fs.existsSync(path.join(rootDir, '..', 'node_modules')) ? path.join(rootDir, '..', 'node_modules') : null);

if (nodeModulesSrc) {
  execSync(`xcopy /E /I /Y /Q "${nodeModulesSrc}\\*" "${path.join(distDir, 'node_modules')}\\"`);
}

// Copy app.ico if present
if (fs.existsSync(path.join(rootDir, 'app.ico'))) {
  fs.copyFileSync(path.join(rootDir, 'app.ico'), path.join(distDir, 'app.ico'));
}

// 4. Create Standalone Launcher Scripts for the target tablet
console.log('⚙️ Creating standalone launcher scripts for Windows tablets...');

// Start-App.bat / Start-Desktop-App.bat
const startBat = fs.readFileSync(path.join(rootDir, 'Start-App.bat'), 'utf8');
fs.writeFileSync(path.join(distDir, 'Start-App.bat'), startBat, 'utf8');
fs.writeFileSync(path.join(distDir, 'Start-Desktop-App.bat'), startBat, 'utf8');

// Start-App-Silent.vbs / Start-Desktop-App-Silent.vbs (delegates to native CarManagement.exe with isolated AppProfile fallback)
const startVbs = `Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = currentDir

exePath = currentDir & "\\CarManagement.exe"
If fso.FileExists(exePath) Then
    WshShell.Run """" & exePath & """", 1, False
    WScript.Quit 0
End If

' 1. Check if server on port 3002 is already responding
Function IsServerActive()
    On Error Resume Next
    Dim http
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 500, 500, 500, 500
    http.open "GET", "http://127.0.0.1:3002/api/setup-status", False
    http.send
    If Err.Number = 0 And (http.Status = 200 Or http.Status = 304) Then
        IsServerActive = True
    Else
        IsServerActive = False
    End If
    Set http = Nothing
    On Error GoTo 0
End Function

' 2. Locate node.exe binary
Function GetNodeExe()
    Dim localApp, prog86
    localApp = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
    prog86 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%")

    If fso.FileExists(currentDir & "\\bin\\node.exe") Then
        GetNodeExe = """" & currentDir & "\\bin\\node.exe"""
    ElseIf fso.FileExists(currentDir & "\\node.exe") Then
        GetNodeExe = """" & currentDir & "\\node.exe"""
    ElseIf fso.FileExists("C:\\Program Files\\nodejs\\node.exe") Then
        GetNodeExe = """C:\\Program Files\\nodejs\\node.exe"""
    ElseIf fso.FileExists(prog86 & "\\nodejs\\node.exe") Then
        GetNodeExe = """" & prog86 & "\\nodejs\\node.exe"""
    ElseIf fso.FileExists(localApp & "\\Programs\\node\\node.exe") Then
        GetNodeExe = """" & localApp & "\\Programs\\node\\node.exe"""
    Else
        GetNodeExe = "node"
    End If
End Function

' 3. Start node server silently if not already running
If Not IsServerActive() Then
    nodeExe = GetNodeExe()
    WshShell.Run nodeExe & " """ & currentDir & "\\server.js""", 0, False
    For i = 1 To 35
        WScript.Sleep 200
        If IsServerActive() Then Exit For
    Next
End If

' 4. Launch dedicated isolated App window (never inside normal browser tabs, no sleeping tabs)
Dim localAppData, profileDir, edgeFlags
localAppData = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
profileDir = localAppData & "\\CarManagementSystem\\AppProfile"
If Not fso.FolderExists(localAppData & "\\CarManagementSystem") Then fso.CreateFolder(localAppData & "\\CarManagementSystem")
If Not fso.FolderExists(profileDir) Then fso.CreateFolder(profileDir)
edgeFlags = " --app=http://127.0.0.1:3002 --user-data-dir=""" & profileDir & """ --no-first-run --no-default-browser-check --disable-extensions --disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --start-maximized"

Dim edgePath1, edgePath2, edgePath3, chromePath1, chromePath2
edgePath1 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe")
edgePath2 = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe")
edgePath3 = localAppData & "\\Microsoft\\Edge\\Application\\msedge.exe"
chromePath1 = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe")
chromePath2 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe")

If fso.FileExists(edgePath1) Then
    WshShell.Run """" & edgePath1 & """" & edgeFlags, 1, False
ElseIf fso.FileExists(edgePath2) Then
    WshShell.Run """" & edgePath2 & """" & edgeFlags, 1, False
ElseIf fso.FileExists(edgePath3) Then
    WshShell.Run """" & edgePath3 & """" & edgeFlags, 1, False
ElseIf fso.FileExists(chromePath1) Then
    WshShell.Run """" & chromePath1 & """" & edgeFlags, 1, False
ElseIf fso.FileExists(chromePath2) Then
    WshShell.Run """" & chromePath2 & """" & edgeFlags, 1, False
Else
    WshShell.Run "http://127.0.0.1:3002", 1, False
End If
`;
fs.writeFileSync(path.join(distDir, 'Start-App-Silent.vbs'), startVbs, 'utf8');
fs.writeFileSync(path.join(distDir, 'Start-Desktop-App-Silent.vbs'), startVbs, 'utf8');
if (fs.existsSync(path.join(rootDir, 'start-background-silent.vbs'))) {
  fs.copyFileSync(path.join(rootDir, 'start-background-silent.vbs'), path.join(distDir, 'start-background-silent.vbs'));
}
if (fs.existsSync(path.join(rootDir, 'start-service.bat'))) {
  fs.copyFileSync(path.join(rootDir, 'start-service.bat'), path.join(distDir, 'start-service.bat'));
}

// Setup.vbs
const setupVbs = `' 🚗 تۆماری تاقیگەکان - Standalone Desktop Installer (VBS)
Option Explicit

Dim fso, wshShell, currentDir, localAppData, installDir, desktopPath, programsPath
Dim targetExe, targetVbs, iconPath, shortcut, menuShortcut, launchTarget, launchArgs

Set fso = CreateObject("Scripting.FileSystemObject")
Set wshShell = CreateObject("WScript.Shell")

currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
localAppData = wshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
installDir = localAppData & "\\CarManagementSystem"

If Not fso.FolderExists(installDir) Then
    fso.CreateFolder(installDir)
End If

wshShell.Run "powershell -NoProfile -NonInteractive -Command ""Get-Process -Name CarManagement,Start-App -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Get-CimInstance Win32_Process -Filter \""Name='msedgewebview2.exe'\"" | Where-Object { $_.CommandLine -like '*CarManagementSystem*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Get-CimInstance Win32_Process -Filter \""Name='node.exe'\"" | Where-Object { $_.CommandLine -like '*CarManagementSystem*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }""", 0, True

wshShell.Run "robocopy """ & currentDir & """ """ & installDir & """ /E /IS /IT /R:2 /W:1 /XD WebView2Data AppProfile .git /XF *.log /NFL /NDL /NJH /NJS /nc /ns /np", 0, True

targetExe = installDir & "\\CarManagement.exe"
targetVbs = installDir & "\\Start-App-Silent.vbs"
iconPath = installDir & "\\app.ico"
desktopPath = wshShell.SpecialFolders("Desktop")
programsPath = wshShell.SpecialFolders("Programs")

If fso.FileExists(targetExe) Then
    launchTarget = targetExe
    launchArgs = ""
Else
    launchTarget = "wscript.exe"
    launchArgs = """" & targetVbs & """"
End If

Set shortcut = wshShell.CreateShortcut(desktopPath & "\\تۆماری تاقیگەکان.lnk")
shortcut.TargetPath = launchTarget
shortcut.Arguments = launchArgs
shortcut.WorkingDirectory = installDir
shortcut.IconLocation = iconPath & ",0"
shortcut.Description = "تۆماری تاقیگەکان — دیزاین و پرۆگرامسازی: NAZHAD Q. MAHAMMED"
shortcut.Save

Set menuShortcut = wshShell.CreateShortcut(programsPath & "\\تۆماری تاقیگەکان.lnk")
menuShortcut.TargetPath = launchTarget
menuShortcut.Arguments = launchArgs
menuShortcut.WorkingDirectory = installDir
menuShortcut.IconLocation = iconPath & ",0"
menuShortcut.Description = "تۆماری تاقیگەکان — دیزاین و پرۆگرامسازی: NAZHAD Q. MAHAMMED"
menuShortcut.Save

wshShell.CurrentDirectory = installDir
If fso.FileExists(targetExe) Then
    wshShell.Run """" & targetExe & """", 1, False
Else
    wshShell.Run """" & targetVbs & """", 0, False
End If

MsgBox "✅ بە سەرکەوتوویی دامەزرا!" & vbCrLf & vbCrLf & _
       "ئایکۆنی پرۆگرامەکە بەناوی (تۆماری تاقیگەکان) خرایە سەر ڕووی شاشە (Desktop) و لیستی پرۆگرامەکان." & vbCrLf & _
       "دیزاین و پرۆگرامسازی: NAZHAD Q. MAHAMMED" & vbCrLf & _
       "پرۆگرامەکە ئێستا کرایەوە.", vbInformation, "تۆماری تاقیگەکان"
`;
fs.writeFileSync(path.join(distDir, 'Setup.vbs'), setupVbs, 'utf8');

// Compile Setup.exe with embedded icon
console.log('🔨 Compiling native Windows Setup.exe with embedded icon...');
if (fs.existsSync(cscPath) && fs.existsSync(path.join(rootDir, 'Setup.cs'))) {
  execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${path.join(distDir, 'Setup.exe')}" /r:System.Windows.Forms.dll "${path.join(rootDir, 'Setup.cs')}"`);
  fs.copyFileSync(path.join(distDir, 'Setup.exe'), path.join(rootDir, 'Setup.exe'));
}

// Readme for Tablet Users
const readmeTxt = `تۆماری تاقیگەکان — سیستەمی تۆمارکردن و پشکنینی ئۆتۆمبێل
=======================================================
دیزاین و پرۆگرامسازی: NAZHAD Q. MAHAMMED
هەموو مافەکانی پارێزراوە © 2026 NAZHAD Q. MAHAMMED
=======================================================
ڕێنمایی دامەزراندن لەسەر تابلێتی ویندۆز و کۆمپیوتەری تر:

١. ئەم فۆڵدەرە (یان فایلی ZIP) کۆپی بکە بۆ سەر تابلێتەکەت لە ڕێگەی فلاش (USB) یان هێڵی ناوخۆ.
٢. کلیک لەسەر فایلی (Setup.exe) یان (Setup.vbs) بکە.
٣. بە شێوەی خۆکار پرۆگرامەکە دادەمەزرێت و ئایکۆنی (تۆماری تاقیگەکان) لەسەر Desktop دروست دەکات.
٤. هیچ پێویست ناکات Node.js یان هیچ شتێکی تر لەسەر تابلێتەکە دابەزێنیت، چونکە هەموو پێداویستییەکان لەناو ئەم پاکێجەدا ئامادەکراون!
=======================================================
`;
fs.writeFileSync(path.join(distDir, 'README-TABLET.txt'), readmeTxt, 'utf8');

console.log('📦 Compressing into standalone ZIP package...');
let pkgVersion = '1.8.66';
try {
  const vJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'version.json'), 'utf8'));
  if (vJson && vJson.version) pkgVersion = String(vJson.version).trim();
} catch (_) {}
const zipFile = path.join(rootDir, `Car-Management-Desktop-Setup-v${pkgVersion}.zip`);
if (fs.existsSync(zipFile)) {
  try { fs.unlinkSync(zipFile); } catch(e) {}
}

try {
  // Use tar.exe from within distDir to ensure paths don't have leading './' (which breaks Windows Explorer)
  execSync(`powershell -NoProfile -Command "Push-Location '${distDir}'; tar.exe -a -c -f '${zipFile}' *; Pop-Location"`, { stdio: 'inherit' });
} catch(err) {
  console.error('Error creating ZIP with tar:', err.message);
  try {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipFile}' -Force"`, { stdio: 'inherit' });
  } catch(psErr) {
    console.log('⚠️ Note: Direct folder dist-package is ready and can be copied directly.');
  }
}

console.log('🎉 STANDALONE TABLET SETUP PACKAGE CREATED SUCCESSFULLY!');
console.log('📁 Output Folder:', distDir);
console.log('📦 Output ZIP File:', zipFile);

// Compile single-file self-extracting installer EXE (no manual ZIP extraction needed)
const singleExe = path.join(rootDir, `Car-Management-Desktop-Setup-v${pkgVersion}.exe`);
if (fs.existsSync(cscPath) && fs.existsSync(path.join(rootDir, 'SingleInstaller.cs')) && fs.existsSync(zipFile)) {
  console.log('🔨 Compiling single-file installer EXE:', path.basename(singleExe));
  execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${singleExe}" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /resource:"${zipFile}",payload.zip "${path.join(rootDir, 'SingleInstaller.cs')}"`);
  console.log('✅ Single-file EXE Installer created:', singleExe);
}

