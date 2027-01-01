const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve('.');
const distDir = path.join(rootDir, 'dist-server');

console.log('🚀 Building Standalone Windows Server Setup Package...');

// 1. Ensure dist-server folder
if (fs.existsSync(distDir)) {
  try {
    fs.rmSync(distDir, { recursive: true, force: true, maxRetries: 3 });
  } catch (e) {
    // If folder is open in explorer, continue and overwrite files
  }
}
fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(path.join(distDir, 'bin'), { recursive: true });

// 2. Copy embedded node.exe so target server doesn't need Node.js installed
const systemNodeExe = 'C:\\Program Files\\nodejs\\node.exe';
if (fs.existsSync(systemNodeExe)) {
  console.log('📦 Copying embedded Node.js binary...');
  fs.copyFileSync(systemNodeExe, path.join(distDir, 'bin', 'node.exe'));
} else {
  fs.copyFileSync(process.execPath, path.join(distDir, 'bin', 'node.exe'));
}

// 3. Copy server runtime files
const filesToCopy = [
  'server.js',
  'central-sync.js',
  'local-backup.js',
  'auto-updater.js',
  'github-sync.js',
  'version.json',
  'package.json',
  'start-server-watchdog.vbs',
  'app.ico',
  'server-cert.pfx',
  'config.json',
  '.env',
  '.env.example',
  'README.md'
];

filesToCopy.forEach((f) => {
  const src = path.join(rootDir, f);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(distDir, f));
  }
});

// 4. Copy public/ and node_modules/
fs.mkdirSync(path.join(distDir, 'public'), { recursive: true });
fs.mkdirSync(path.join(distDir, 'node_modules'), { recursive: true });

console.log('📦 Copying public web assets...');
execSync(`xcopy /E /I /Y /Q "${path.join(rootDir, 'public')}\\*" "${path.join(distDir, 'public')}\\"`);

// 4b. Populate updates-repo/ so Central Server serves all app updates out of the box
const updatesRepoDir = path.join(distDir, 'updates-repo');
console.log('📦 Populating Central Update Hub folder (updates-repo/)...');
fs.mkdirSync(path.join(updatesRepoDir, 'public'), { recursive: true });
fs.mkdirSync(path.join(updatesRepoDir, 'android-system', 'www'), { recursive: true });
fs.mkdirSync(path.join(updatesRepoDir, 'android-system', 'android', 'app', 'src', 'main', 'assets', 'public'), { recursive: true });

['version.json', 'package.json', 'server.js', 'auto-updater.js', 'github-sync.js', 'central-sync.js', 'local-backup.js'].forEach((f) => {
  const src = path.join(rootDir, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(updatesRepoDir, f));
});
execSync(`xcopy /E /I /Y /Q "${path.join(rootDir, 'public')}\\*" "${path.join(updatesRepoDir, 'public')}\\"`);
if (fs.existsSync(path.join(rootDir, 'android-system', 'www'))) {
  execSync(`xcopy /E /I /Y /Q "${path.join(rootDir, 'android-system', 'www')}\\*" "${path.join(updatesRepoDir, 'android-system', 'www')}\\"`);
}
const androidAssetsPub = path.join(rootDir, 'android-system', 'android', 'app', 'src', 'main', 'assets', 'public');
if (fs.existsSync(androidAssetsPub)) {
  execSync(`xcopy /E /I /Y /Q "${androidAssetsPub}\\*" "${path.join(updatesRepoDir, 'android-system', 'android', 'app', 'src', 'main', 'assets', 'public')}\\"`);
}
const builtApk = path.join(rootDir, 'android-system', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (fs.existsSync(builtApk)) {
  fs.copyFileSync(builtApk, path.join(updatesRepoDir, 'app-release.apk'));
  console.log('📱 Included signed app-release.apk in updates-repo/');
}
if (fs.existsSync(path.join(rootDir, 'publish-to-central.ps1'))) {
  fs.copyFileSync(path.join(rootDir, 'publish-to-central.ps1'), path.join(distDir, 'publish-to-central.ps1'));
}

const nodeModulesSrc = fs.existsSync(path.join(rootDir, 'node_modules'))
  ? path.join(rootDir, 'node_modules')
  : (fs.existsSync(path.join(rootDir, '..', 'node_modules')) ? path.join(rootDir, '..', 'node_modules') : null);

if (nodeModulesSrc) {
  console.log('📦 Copying node_modules...');
  execSync(`xcopy /E /I /Y /Q "${nodeModulesSrc}\\*" "${path.join(distDir, 'node_modules')}\\"`);
}

// 5. Compile CarManagementService.exe and Server-Setup.exe with embedded icon
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const iconFlag = fs.existsSync(path.join(rootDir, 'app.ico')) ? `/win32icon:"${path.join(rootDir, 'app.ico')}"` : '';
if (fs.existsSync(cscPath) && fs.existsSync(path.join(rootDir, 'CarManagementService.cs'))) {
  console.log('🔨 Compiling native Windows Service (CarManagementService.exe)...');
  execSync(`"${cscPath}" /target:exe ${iconFlag} /out:"${path.join(distDir, 'CarManagementService.exe')}" /r:System.ServiceProcess.dll "${path.join(rootDir, 'CarManagementService.cs')}"`);
} else {
  throw new Error('csc.exe or CarManagementService.cs not found!');
}

if (fs.existsSync(cscPath) && fs.existsSync(path.join(rootDir, 'ServerSetup.cs'))) {
  console.log('🔨 Compiling native Windows Server-Setup.exe...');
  execSync(`"${cscPath}" /target:winexe ${iconFlag} /out:"${path.join(distDir, 'Server-Setup.exe')}" /r:System.Windows.Forms.dll /r:System.ServiceProcess.dll "${path.join(rootDir, 'ServerSetup.cs')}"`);
  fs.copyFileSync(path.join(distDir, 'Server-Setup.exe'), path.join(rootDir, 'Server-Setup.exe'));
} else {
  throw new Error('csc.exe or ServerSetup.cs not found!');
}

// 6. Create Uninstall-Server.bat helper
const uninstallBat = `@echo off
title Uninstall Car Management Server
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Please run as Administrator!
    pause
    exit /b 1
)
echo Stopping CarManagementServer Windows Service and processes...
sc stop "CarManagementServer" >nul 2>&1
timeout /t 2 /nobreak >nul
sc delete "CarManagementServer" >nul 2>&1
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'wscript.exe' -and $_.CommandLine -like '*start-server-watchdog.vbs*') -or ($_.Name -eq 'CarManagementService.exe') -or ($_.Name -eq 'node.exe' -and $_.CommandLine -like '*CarManagementServer*') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
echo Removing Legacy Scheduled Task...
schtasks /Delete /TN "CarManagementServerWatchdog" /F >nul 2>&1
echo Removing Firewall Rules (1433, 3002, 3443)...
netsh advfirewall firewall delete rule name="CarManagement-SQL-1433" >nul 2>&1
netsh advfirewall firewall delete rule name="CarManagement-App-3002" >nul 2>&1
netsh advfirewall firewall delete rule name="CarManagement-HTTPS-3443" >nul 2>&1
netsh advfirewall firewall delete rule name="CarManagement-NodeExe" >nul 2>&1
echo Done! Server service and firewall rules removed.
pause
`;
fs.writeFileSync(path.join(distDir, 'Uninstall-Server.bat'), uninstallBat, 'utf8');

// 7. Create README-SERVER.txt
const readmeTxt = `تۆماری تاقیگەکان — سێتەپی سەربەخۆی سێرڤەر (Server Setup)
=======================================================
دیزاین و پرۆگرامسازی: NAZHAD Q. MAHAMMED
=======================================================
ڕێنمایی دامەزراندن لەسەر سێرڤەر (تەنها یەک جار):

١. فایلی (Car-Management-Server-Setup.zip) کۆپی بکە بۆ سەر سێرڤەرەکە و Extract ی بکە.
٢. کلیک لەسەر (Server-Setup.exe) بکە و مۆڵەتی Administrator بدە.
٣. سێتەپەکە بە شێوەی خۆکار ئەمانە ئەنجام دەدات:
   - هەموو فایلەکان دادەمەزرێنێت لەناو C:\\CarManagementServer
   - پۆرتەکانی 1433 (SQL Server) و 3002 (App Server) لە Windows Firewall دەکاتەوە
   - فایلی start-server-watchdog.vbs تۆمار دەکات لە Task Scheduler بۆ ئەوەی ٢٤/٧ کاربکات و لەگەڵ هەڵبوونی سێرڤەر خۆکار دەستپێبکاتەوە.
٤. هیچ پێویست ناکات Node.js لەسەر سێرڤەر دابەزێنیت، چونکە Node.js لەناو پاکێجەکەدا هەیە!
=======================================================
`;
fs.writeFileSync(path.join(distDir, 'README-SERVER.txt'), readmeTxt, 'utf8');

// 8. Compress into Car-Management-Server-Setup.zip
console.log('📦 Compressing into Car-Management-Server-Setup.zip...');
const zipFile = path.join(rootDir, 'Car-Management-Server-Setup.zip');
if (fs.existsSync(zipFile)) {
  try { fs.unlinkSync(zipFile); } catch (e) {}
}

try {
  execSync(`powershell -NoProfile -Command "Push-Location '${distDir}'; tar.exe -a -c -f '${zipFile}' *; Pop-Location"`, { stdio: 'inherit' });
} catch (err) {
  console.error('Error creating ZIP with tar:', err.message);
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipFile}' -Force"`, { stdio: 'inherit' });
}

console.log('🎉 STANDALONE SERVER SETUP PACKAGE CREATED SUCCESSFULLY!');
console.log('📁 Output Folder:', distDir);
console.log('📦 Output ZIP File:', zipFile);
