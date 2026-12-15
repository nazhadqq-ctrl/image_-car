Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = currentDir

nodeExe = "node"
localApp = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
prog86 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%")

If fso.FileExists(currentDir & "\bin\node.exe") Then
    nodeExe = """" & currentDir & "\bin\node.exe"""
ElseIf fso.FileExists(currentDir & "\node.exe") Then
    nodeExe = """" & currentDir & "\node.exe"""
ElseIf fso.FileExists("C:\Program Files\nodejs\node.exe") Then
    nodeExe = """C:\Program Files\nodejs\node.exe"""
ElseIf fso.FileExists(prog86 & "\nodejs\node.exe") Then
    nodeExe = """" & prog86 & "\nodejs\node.exe"""
ElseIf fso.FileExists(localApp & "\Programs\node\node.exe") Then
    nodeExe = """" & localApp & "\Programs\node\node.exe"""
End If

' 24/7 Watchdog loop: starts server.js silently and restarts it after 5s if it ever exits
Do
    WshShell.Run nodeExe & " """ & currentDir & "\server.js""", 0, True
    WScript.Sleep 5000
Loop
