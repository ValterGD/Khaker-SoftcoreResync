@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "NODE_EXE="

if exist "%~dp0.tools\node-v20.19.4-win-x64\node.exe" (
  set "NODE_EXE=%~dp0.tools\node-v20.19.4-win-x64\node.exe"
)

if not defined NODE_EXE if exist "D:\Projetos\Tools\node-v20.19.4-win-x64\node.exe" (
  set "NODE_EXE=D:\Projetos\Tools\node-v20.19.4-win-x64\node.exe"
)

if not defined NODE_EXE (
  where node >nul 2>&1
  if not errorlevel 1 (
    for /f "delims=" %%i in ('where node') do (
      set "NODE_EXE=%%i"
      goto :have_node
    )
  )
)

:have_node
if not defined NODE_EXE (
  echo [ERRO] Node.js nao encontrado.
  echo Instale Node ou use o Node portatil em D:\Projetos\Tools\node-v20.19.4-win-x64
  pause
  exit /b 1
)

if not exist "%~dp0config\config.json5" (
  echo [ERRO] config\config.json5 nao encontrado nesta pasta.
  pause
  exit /b 1
)

if not exist "%~dp0node_modules\json5" (
  echo [AVISO] Dependencia json5 nao encontrada em node_modules.
  echo Rode "npm install --omit=dev" nesta pasta e tente de novo.
  pause
  exit /b 1
)

echo Abrindo Softcore Config Editor...
"%NODE_EXE%" "%~dp0config-editor\server.mjs"
if errorlevel 1 (
  echo.
  echo [ERRO] O editor falhou ao iniciar.
  pause
  exit /b 1
)

endlocal
