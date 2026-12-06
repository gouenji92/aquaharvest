@echo off
setlocal
cd /d "%~dp0"
title AquaHarvest AIoT SCADA + Roboflow AI Launcher

echo ============================================================================
echo   AQUA-HARVEST AIoT SCADA + ROBOFLOW AI - 1-CLICK LAUNCHER
echo ============================================================================

where node >nul 2>&1
if errorlevel 1 (
  echo [LOI] Khong tim thay Node.js! Hay cai Node.js v20+ roi chay lai.
  pause
  exit /b 1
)

if not exist ".env" if exist ".env.example" copy ".env.example" ".env" >nul

rem 1. Kiem tra MQTT Broker - port 1883
powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 1883 -InformationLevel Quiet) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 goto :mqtt_ok
if exist "C:\Program Files\mosquitto\mosquitto.exe" (
  if exist "mosquitto.local.conf" (
    echo [1/3] Dang khoi dong Mosquitto MQTT Broker...
    start "AquaHarvest MQTT Broker" /min "C:\Program Files\mosquitto\mosquitto.exe" -c "%~dp0mosquitto.local.conf"
  ) else (
    echo [1/3] Dang khoi dong Mosquitto MQTT Broker...
    start "AquaHarvest MQTT Broker" /min "C:\Program Files\mosquitto\mosquitto.exe" -c "%~dp0mosquitto.conf"
  )
  ping -n 2 127.0.0.1 >nul
  goto :check_server
)
echo [1/3] Bo qua Mosquitto local - dung broker LAN theo .env.
goto :check_server

:mqtt_ok
echo [1/3] MQTT Broker 1883: DA SAN SANG.

:check_server
rem 2. Khoi dong SCADA Server + Roboflow AI API - port 3000
powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 3000 -InformationLevel Quiet) { exit 0 } else { exit 1 }" >nul 2>&1
if not errorlevel 1 (
  echo [2/3] SCADA Server 3000: DANG CHAY SAN.
  goto :ready
)

echo [2/3] Dang khoi dong SCADA Server + Roboflow AI API...
start "AquaHarvest SCADA Server" cmd /k "cd /d "%~dp0" && node server.js"
for /L %%i in (1,1,10) do (
  ping -n 2 127.0.0.1 >nul
  powershell -NoProfile -Command "if (Test-NetConnection 127.0.0.1 -Port 3000 -InformationLevel Quiet) { exit 0 } else { exit 1 }" >nul 2>&1
  if not errorlevel 1 goto :ready
)

:ready
rem 3. Tuy chon --pilot de mo them cua so Python OpenCV
if /I "%~1"=="--pilot" (
  echo [3/3] Dang khoi dong Python Roboflow Pilot...
  start "AquaHarvest Roboflow Pilot" cmd /k "cd /d "%~dp0" && python ai\roboflow_yolo11_pilot.py --source 0 --pilot"
) else (
  echo [3/3] Roboflow AI obj-detection-a8pdx/2 da san sang tren Web - Tab Camera tau.
)

echo.
echo [OK] Dang mo trinh duyet: http://localhost:3000
start "" "http://localhost:3000"
echo ============================================================================
echo   He thong da chay! Dong cua so "AquaHarvest SCADA Server" de tat server.
echo   Meo: Chay "run.bat --pilot" neu muon mo them cua so Python OpenCV roi.
echo ============================================================================
ping -n 3 127.0.0.1 >nul
endlocal