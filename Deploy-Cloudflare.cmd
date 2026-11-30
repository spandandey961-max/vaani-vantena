@echo off
cd /d "%~dp0"
where npx >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS including npm from https://nodejs.org then retry.
  pause
  exit /b 1
)
node build.mjs
if errorlevel 1 exit /b 1
call npx --yes wrangler login
if errorlevel 1 exit /b 1
echo Follow CLOUDFLARE.md to create the required R2 bucket within your chosen plan.
echo This script does not enable billing, purchase a domain, or create storage.
pause
call npx --yes wrangler secret put STAFF_PIN
if errorlevel 1 exit /b 1
call npx --yes wrangler deploy
pause
