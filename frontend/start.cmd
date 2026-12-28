@echo off
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" serve.mjs --open
) else (
  node serve.mjs --open
)
if errorlevel 1 pause
