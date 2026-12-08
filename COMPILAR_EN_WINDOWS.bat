@echo off
setlocal
where gradle >nul 2>nul
if errorlevel 1 (
  echo No se encontro Gradle en PATH. Abre el proyecto desde Android Studio o instala Gradle 8.9.
  pause
  exit /b 1
)
gradle assembleDebug
if errorlevel 1 (
  echo Error al compilar. Revisa el registro de Gradle.
) else (
  echo APK: app\build\outputs\apk\debug\app-debug.apk
)
pause