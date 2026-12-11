@echo off
title تۆماری تاقیگەکان - دەستپێکردن
cd /d "%~dp0"

:: Launch native C# standalone Windows application (never open in external browser)
if exist "%~dp0CarManagement.exe" (
    start "" "%~dp0CarManagement.exe"
    exit /b 0
)

mshta "javascript:alert('فایلی CarManagement.exe نەدۆزرایەوە. تکایە بەرنامەکە بە تەواوی دابمەزرێنە.\n\nCarManagement.exe was not found.');close();"
exit /b 1
