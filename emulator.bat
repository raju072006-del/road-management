@echo off
rem ═══════════════════════════════════════════════════════
rem  EMULATOR TEST - test.bat jaisa, par mobile app ke liye:
rem   1. build (website + mobile app + naya APK agar app badla ho)
rem   2. Android emulator (vss34) start
rem   3. local server (http://localhost:8888) - alag window mein
rem   4. naya APK install karke app khol deta hai
rem  Local server se jodne ke liye: login screen par neeche version wali line 5 baar dabayein, phir likhein:  http://localhost:8888
rem  DHYAN: local server bhi ASLI Supabase data se juda hai.
rem ═══════════════════════════════════════════════════════
cd /d "%~dp0"
set "ANDROID_HOME=D:\android-tools\sdk"
set "ANDROID_AVD_HOME=D:\android-tools\avd"
set "ADB=D:\android-tools\sdk\platform-tools\adb.exe"

if not exist "%ADB%" (
  echo Android SDK nahin mila: D:\android-tools\sdk
  pause
  exit /b 1
)

echo [1/5] Build...
node "build\build-local.js"
if errorlevel 1 (
  echo.
  echo ERROR - upar ka message dekhen.
  pause
  exit /b 1
)

echo [2/5] Emulator...
tasklist /fi "imagename eq qemu-system-x86_64.exe" | find /i "qemu" >nul
if errorlevel 1 (
  start "" "%ANDROID_HOME%\emulator\emulator.exe" -avd vss34
) else (
  echo     pehle se chal raha hai
)

echo [3/5] Local server (port 8888)...
netstat -ano | find ":8888" | find "LISTENING" >nul
if errorlevel 1 (
  start "Local server - band karne ke liye yah window band karein" cmd /k node "build\local-server.js"
) else (
  echo     pehle se chal raha hai
)

echo     emulator boot ho raha hai, ruken...
"%ADB%" wait-for-device
"%ADB%" shell "while [ -z \"$(getprop sys.boot_completed)\" ]; do sleep 1; done"

echo [4/5] APK install...
"%ADB%" install -r "deploy\app\road-mgmt.apk"
if errorlevel 1 (
  echo     install nahin hua - purana app hata kar dobara koshish...
  "%ADB%" uninstall in.roadmgmt.app >nul
  "%ADB%" install "deploy\app\road-mgmt.apk"
)
"%ADB%" shell pm grant in.roadmgmt.app android.permission.CAMERA >nul 2>&1
"%ADB%" shell pm grant in.roadmgmt.app android.permission.ACCESS_FINE_LOCATION >nul 2>&1
"%ADB%" shell pm grant in.roadmgmt.app android.permission.ACCESS_COARSE_LOCATION >nul 2>&1
"%ADB%" shell pm grant in.roadmgmt.app android.permission.POST_NOTIFICATIONS >nul 2>&1
"%ADB%" reverse tcp:8888 tcp:8888 >nul

echo [5/5] App khol rahe hain...
"%ADB%" shell am force-stop in.roadmgmt.app
"%ADB%" shell am start -n in.roadmgmt.app/.MainActivity >nul

echo.
echo DONE - emulator mein app khul gaya.
echo Pehli baar login par "server" wali line dabakar likhein:  http://localhost:8888
echo (server window mein "server tayyar" aane tak 5 sec ruken)
pause
