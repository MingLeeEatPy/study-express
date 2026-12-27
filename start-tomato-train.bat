@echo off
cd /d "%~dp0"
echo Starting Tomato Train v3.0...
start "" "http://localhost:3800"
node server/index.mjs
pause
