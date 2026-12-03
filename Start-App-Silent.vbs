Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = currentDir

exePath = currentDir & "\CarManagement.exe"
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

    If fso.FileExists(currentDir & "\bin\node.exe") Then
        GetNodeExe = """" & currentDir & "\bin\node.exe"""
    ElseIf fso.FileExists(currentDir & "\node.exe") Then
        GetNodeExe = """" & currentDir & "\node.exe"""
    ElseIf fso.FileExists("C:\Program Files\nodejs\node.exe") Then
        GetNodeExe = """C:\Program Files\nodejs\node.exe"""
    ElseIf fso.FileExists(prog86 & "\nodejs\node.exe") Then
        GetNodeExe = """" & prog86 & "\nodejs\node.exe"""
    ElseIf fso.FileExists(localApp & "\Programs\node\node.exe") Then
        GetNodeExe = """" & localApp & "\Programs\node\node.exe"""
    Else
        GetNodeExe = "node"
    End If
End Function

' 3. Start node server silently if not already running
If Not IsServerActive() Then
    nodeExe = GetNodeExe()
    WshShell.Run nodeExe & " """ & currentDir & "\server.js""", 0, False
    For i = 1 To 35
        WScript.Sleep 200
        If IsServerActive() Then Exit For
    Next
End If

' 4. Launch dedicated isolated App window (never inside normal browser tabs, no sleeping tabs)
Dim localAppData, profileDir, edgeFlags
localAppData = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
profileDir = localAppData & "\CarManagementSystem\AppProfile"
If Not fso.FolderExists(localAppData & "\CarManagementSystem") Then fso.CreateFolder(localAppData & "\CarManagementSystem")
If Not fso.FolderExists(profileDir) Then fso.CreateFolder(profileDir)
edgeFlags = " --app=http://127.0.0.1:3002 --user-data-dir=""" & profileDir & """ --no-first-run --no-default-browser-check --disable-extensions --disable-features=msEdgeSleepingTabs,msEdgeEfficiencyMode,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --start-maximized"

Dim edgePath1, edgePath2, edgePath3, chromePath1, chromePath2
edgePath1 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe")
edgePath2 = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe")
edgePath3 = localAppData & "\Microsoft\Edge\Application\msedge.exe"
chromePath1 = WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe")
chromePath2 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe")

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
