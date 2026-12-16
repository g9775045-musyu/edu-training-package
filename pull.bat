@echo off
chcp 65001 > nul
echo ========================================================
echo   GitHub에서 최신 코드 내려받기 (pull)
echo ========================================================
echo.
cd /d "%~dp0"
git pull origin main
echo.
if %errorlevel% equ 0 (
  echo [완료] 최신 코드를 성공적으로 받아왔습니다!
) else (
  echo [안내] 오류가 발생했습니다. 인터넷 연결 또는 Git 로그인 상태를 확인해 주세요.
)
echo.
pause
