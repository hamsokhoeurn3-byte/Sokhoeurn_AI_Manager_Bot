# Run from the extracted Team_Manager_Bot folder in PowerShell.
py -3.12 --version
if ($LASTEXITCODE -ne 0) { throw "Python 3.12 was not found. Install Python 3.12 and enable Add Python to PATH." }
if (-not (Test-Path ".venv")) { py -3.12 -m venv .venv }
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
Write-Host "Setup complete. Edit .env, then run: python -m team_manager.bot"
