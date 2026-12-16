@echo off
chcp 65001 > nul
echo ========================================================
echo   수정한 코드를 GitHub에 저장하기 (commit & push)
echo ========================================================
echo.
cd /d "%~dp0"

set /p MSG="수정 내용을 간단히 입력하세요 (엔터 시 'update'): "
if "%MSG%"=="" set MSG=update

git add .
git commit -m "%MSG%"
git push origin main

echo.
if %errorlevel% equ 0 (
  echo [완료] GitHub에 성공적으로 업로드되었습니다!
) else (
  echo [안내] 변경된 내용이 없거나 GitHub 로그인/충돌 확인이 필요합니다.
)
echo.
pause
