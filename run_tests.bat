@echo off
chcp 65001 > nul
cd /d "%~dp0"
node --test airsync-ios\tests\*.test.mjs
if errorlevel 1 exit /b 1
echo [OK] Tests statiques et iOS workflow valides.
