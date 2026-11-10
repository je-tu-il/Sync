@echo off
title AirSync Windows Companion Bridge
cd /d "%~dp0"
echo ========================================================
echo   AirSync Windows Companion Bridge (Mode Hors-Ligne)
echo ========================================================
set "NODE_PATH=C:\Users\JulesR\node_lts\node.exe"
if not exist "%NODE_PATH%" set "NODE_PATH=node"
"%NODE_PATH%" server.js
pause
