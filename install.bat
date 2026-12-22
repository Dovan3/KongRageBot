@echo off
cd /d "%~dp0"
node -e "if (+process.versions.node.split('.')[0] < 24) process.exit(1)"
if errorlevel 1 (
 echo Install Node.js 24 LTS from https://nodejs.org/
 pause
 exit /b 1
)
if not exist ".env" copy ".env.example" ".env" >nul
where pnpm.cmd >nul 2>nul
if errorlevel 1 (
 call npm.cmd install --omit=dev --ignore-scripts --no-audit --no-fund
) else (
 call pnpm.cmd install --frozen-lockfile --ignore-scripts
)
if errorlevel 1 (
 echo Installation failed. See README.md.
 pause
 exit /b 1
)
node --test
if errorlevel 1 (
 echo Tests failed.
 pause
 exit /b 1
)
echo Ready. Configure .env locally and double-click start.bat.
pause
