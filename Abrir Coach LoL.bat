@echo off
rem Abre o Coach LoL. Na primeira vez, instala o que falta (o Electron tem uns 100 MB).
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao esta instalado. Baixe em https://nodejs.org e rode este arquivo de novo.
  pause
  exit /b 1
)
if exist node_modules goto abrir
echo Instalando o que falta, so na primeira vez...
call npm install
if errorlevel 1 (
  pause
  exit /b 1
)
:abrir
call npm run app
