@echo off
set /p EXT_ID=Incolla l'ID dell'estensione mostrato nel pannello e premi Invio: 
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0avvia-ia.ps1" -ExtensionId "%EXT_ID%"
pause
