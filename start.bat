@echo off
chcp 65001 > nul
echo 교직원 연수 패키지 빌더를 시작합니다...

where python > nul 2>&1
if %errorlevel% equ 0 (
  echo 로컬 웹 서버(http://127.0.0.1:8765)를 실행하고 브라우저를 엽니다.
  start "" http://127.0.0.1:8765/index.html
  python -m http.server 8765
) else (
  echo Python이 없어 기본 브라우저로 index.html을 직접 엽니다.
  start "" "%~dp0index.html"
)
