@echo off
setlocal
cd /d "%~dp0"

if exist "%USERPROFILE%\.jdks\jbr-21.0.11" set "JAVA_HOME=%USERPROFILE%\.jdks\jbr-21.0.11"

echo Instalando dependencias...
call npm install
if errorlevel 1 goto error

echo Compilando aplicacion web...
call npm run build
if errorlevel 1 goto error

echo Sincronizando Capacitor Android...
call npx cap sync android
if errorlevel 1 goto error

echo Compilando APK debug...
cd android
call gradlew.bat assembleDebug
if errorlevel 1 goto error

echo.
echo APK generada en: android\app\build\outputs\apk\debug\ (archivo "Cobra Pro V<version>.apk")
pause
exit /b 0

:error
echo.
echo ERROR: la compilacion fallo. Revisa el mensaje de arriba.
pause
exit /b 1
