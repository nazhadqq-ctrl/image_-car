@echo off
title تۆماری تاقیگەکان - دەستپێکردن
cd /d "%~dp0"

:: Prefer native C# standalone launcher (zero cmd/powershell loops, isolated AppProfile)
if exist "%~dp0CarManagement.exe" (
    start "" "%~dp0CarManagement.exe"
    exit /b 0
)

:: Fallback if CarManagement.exe is not present
set "NODE_EXE="
if exist "%~dp0bin\node.exe" (
    set "NODE_EXE=%~dp0bin\node.exe"
) else if exist "%~dp0node.exe" (
    set "NODE_EXE=%~dp0node.exe"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
) else if exist "%ProgramFiles(x86)%\nodejs\node.exe" (
    set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
) else if exist "%LOCALAPPDATA%\Programs\node\node.exe" (
    set "NODE_EXE=%LOCALAPPDATA%\Programs\node\node.exe"
) else (
    where node >nul 2>&1
    if %errorlevel% equ 0 set "NODE_EXE=node"
)

if "%NODE_EXE%"=="" (
    echo [ERROR] Node.js was not found!
    mshta "javascript:alert('تکایە سەرەتا Node.js دابمەزرێنە یان فایلی Setup.exe بەکاربهێنە.\n\nPlease install Node.js or run Setup.exe.');close();"
    exit /b 1
)

:: Check health once before starting or cleaning up (NEVER kill Edge/Chrome!)
powershell -NoProfile -NonInteractive -Command "try { $r = [System.Net.WebRequest]::Create('http://127.0.0.1:3002/api/setup-status'); $r.Timeout = 800; $resp = $r.GetResponse(); if ($resp.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto LAUNCH_APP

:: Only terminate stuck node.exe running server.js
powershell -NoProfile -NonInteractive -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*server.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
start /b "" "%NODE_EXE%" "%~dp0server.js" >nul 2>&1

powershell -NoProfile -NonInteractive -Command "for($i=0;$i -lt 30;$i++){ Start-Sleep -Milliseconds 250; try { $r = [System.Net.WebRequest]::Create('http://127.0.0.1:3002/api/setup-status'); $r.Timeout = 500; if($r.GetResponse().StatusCode -eq 200){ exit 0 } } catch {} }" >nul 2>&1

:LAUNCH_APP
set "APP_PROFILE=%LOCALAPPDATA%\CarManagementSystem\AppProfile"
if not exist "%APP_PROFILE%" mkdir "%APP_PROFILE%" >nul 2>&1
set "EDGE_FLAGS=--app=http://127.0.0.1:3002 --no-first-run --no-default-browser-check --disable-extensions --disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --start-maximized"

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%APP_PROFILE%" %EDGE_FLAGS%
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%APP_PROFILE%" %EDGE_FLAGS%
) else if exist "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" --user-data-dir="%APP_PROFILE%" %EDGE_FLAGS%
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%APP_PROFILE%" %EDGE_FLAGS%
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --user-data-dir="%APP_PROFILE%" %EDGE_FLAGS%
) else (
    start http://127.0.0.1:3002
)
exit /b 0
