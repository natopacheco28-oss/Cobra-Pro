@echo off
setlocal
cd /d "%~dp0"
echo Compilando Cobra Pro (debug APK)...
call gradlew.bat assembleDebug
if errorlevel 1 (
  echo.
  echo ERROR: la compilacion fallo. Revisa el registro de Gradle arriba.
  pause
  exit /b 1
)
echo.
echo APK generado en: app\build\outputs\apk\debug\app-debug.apk
pause
