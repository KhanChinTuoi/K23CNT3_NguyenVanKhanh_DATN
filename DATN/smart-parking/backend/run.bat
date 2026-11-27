@echo off
title Smart Parking Backend Server
cd /d "%~dp0"

echo   KHOI DONG BACKEND FASTAPI - HE THONG QUAN LY BAI DO XE
if not exist "venv\Scripts\python.exe" (
    echo [THONG BAO] Chua co moi truong ao venv. Dang tu dong tao venv...
    python -m venv venv
    if %ERRORLEVEL% NEQ 0 (
        echo [LOI] Khong the tao venv bang lenh python.
        echo Vui long kiem tra xem ban da cai dat Python va tick vao "Add python.exe to PATH" chua.
        pause
        exit /b 1
    )
    echo [THONG BAO] Dang tu dong cai dat cac thu vien tu requirements.txt...
    venv\Scripts\pip.exe install -r requirements.txt
    if %ERRORLEVEL% NEQ 0 (
        echo [LOI] Cai dat thu vien that bai.
        pause
        exit /b 1
    )
    echo [THANH CONG] Da cai dat xong cac thu vien!
)

echo Dang khoi dong Uvicorn tren port 8000...
echo API Swagger Docs se co tai: http://127.0.0.1:8000/api/v1/docs

venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000 --host 127.0.0.1

if %ERRORLEVEL% NEQ 0 (
    echo [CANH BAO] May chu bi dung hoac xay ra loi khi khoi dong.
    echo Hay kiem tra xem PostgreSQL da chay va dung mat khau trong .env chua.
)

pause
