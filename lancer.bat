@echo off
rem Lance le jeu pour l'exposition : compile le front, démarre le serveur, puis ouvre le
rem navigateur en plein écran verrouillé (mode kiosque) sur le jeu.
rem À utiliser après installer.bat.
rem Pour quitter : Alt + F4 dans le jeu, puis fermer la fenêtre « Serveur du jeu ».
rem Si le serveur s'arrête en pleine partie, relancer ce script : la partie reprend.
chcp 65001 >nul
cd /d "%~dp0"
set "NG_CLI_ANALYTICS=false"
set "ESCAPE_DEV="
set "ADRESSE=http://localhost:8000"
set "PROFIL=%LOCALAPPDATA%\EscapeGame\navigateur"

if not exist front\node_modules (
    echo Le front n'est pas installé : lance d'abord installer.bat.
    goto fin
)
if not exist back\.venv\Scripts\python.exe (
    echo Le back n'est pas installé : lance d'abord installer.bat.
    goto fin
)
curl -s -o nul %ADRESSE%
if not errorlevel 1 (
    echo Le port 8000 est déjà utilisé : ferme dev.bat ou le faux back, puis relance.
    goto fin
)

echo === 1/3 Compilation du front
cd front
call npm run build
if errorlevel 1 (
    cd ..
    echo La compilation du front a échoué.
    goto fin
)
cd ..

echo.
echo === 2/3 Démarrage du serveur
start "Serveur du jeu" /min /d back cmd /k .venv\Scripts\python.exe -m uvicorn app.main:creer_app --factory --port 8000
set /a ESSAIS=0
:attendre
curl -s -o nul %ADRESSE%/api/sante
if not errorlevel 1 goto pret
set /a ESSAIS+=1
if %ESSAIS% geq 30 (
    echo Le serveur ne répond pas : regarde la fenêtre « Serveur du jeu ».
    goto fin
)
rem Pause d'une seconde
ping -n 2 127.0.0.1 >nul
goto attendre

:pret
echo.
echo === 3/3 Ouverture du jeu en plein écran
rem Chrome de préférence, sinon Edge (toujours présent sur Windows 11).
rem Profil dédié au jeu : pas de pages restaurées, pas de barres, pas de zoom au pavé tactile.
set "CHROME="
for /f "delims=" %%c in ('powershell -NoProfile -Command "$cles = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe', 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe'; foreach ($c in $cles) { $v = (Get-ItemProperty $c -ErrorAction SilentlyContinue).'(default)'; if ($v -and (Test-Path $v)) { $v; break } }"') do set "CHROME=%%c"
if defined CHROME (
    start "" "%CHROME%" --kiosk --user-data-dir="%PROFIL%" --no-first-run --disable-pinch --overscroll-history-navigation=0 %ADRESSE%
) else (
    start "" msedge --kiosk %ADRESSE% --edge-kiosk-type=fullscreen --user-data-dir="%PROFIL%" --no-first-run
)
echo Le jeu est lancé.
echo Pour quitter : Alt + F4 dans le jeu, puis ferme la fenêtre « Serveur du jeu ».
echo Boîtier en panne ? Ctrl + Maj + S dans le jeu affiche le boîtier virtuel de secours.

:fin
echo.
pause
