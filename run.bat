@echo off
cd /d "%~dp0"
if not exist .venv (
  py -3.12 -m venv .venv
)
call .venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
if not exist .env (
  copy .env.example .env
  echo.
  echo Created .env. Open it, add your BOT_TOKEN and ADMIN_IDS, then run run.bat again.
  pause
  exit /b 0
)
python -m team_manager.bot
pause
