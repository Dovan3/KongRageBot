@echo off
cd /d "%~dp0"
title KongRage Discord Bot
if not exist ".env" copy ".env.example" ".env" >nul
node index.js
pause
