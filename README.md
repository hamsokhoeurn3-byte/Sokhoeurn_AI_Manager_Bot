# Team Manager Bot (Telegram + Jarvis AI)

A Telegram group-management bot with a built-in **Jarvis** AI assistant, built with **Python 3.12**, **python-telegram-bot 22.8**, and **Google Gemini (`google-genai`)**. It runs directly in Telegram using BotFather credentials and stores data locally in SQLite.

## Features

- Register team members and view numeric Telegram IDs.
- English and Khmer command/help responses (`/language en` or `/language km`).
- Admin-only announcements, task assignment, event creation, and weekly reports.
- Members can view tasks, mark their own tasks complete, view events, and RSVP.
- SQLite database is created automatically on first launch (`data/team_manager.db`).
- Automatic task due reminders (within 24 hours and daily overdue reminder).
- Event reminder 1 hour before start; weekly group report on Sunday at 18:00 Cambodia time.
- **Jarvis AI assistant** powered by Gemini (`gemini-3.5-flash-lite`): responds when mentioned (`Jarvis` / `Javis`), replied to, `@mentioned`, via `/ask`, or in private DM, with live access to your team's tasks, events, RSVPs, and members. Core management features still work without a Gemini API key.

---

## 1. Create your Telegram bot & disable Group Privacy

1. Open Telegram and find the official **@BotFather**: https://t.me/BotFather
2. Send `/newbot`.
3. Choose a display name (e.g. `Team Manager Bot`) and a unique username ending in `bot`.
4. Copy the **Bot Token** BotFather gives you. Keep it private—never commit `.env` to GitHub.
5. **Enable Jarvis in groups (disable Group Privacy):**
   - In `@BotFather`, send `/setprivacy` → select your bot → choose **`Disable`**.
   - *(Alternatively, make the bot an Administrator in your Telegram group.)*
6. *(Optional)* Set a `/` command menu in `@BotFather` with `/setcommands`.

---

## 2. Get your Telegram numeric user ID (Admin ID)

1. Open your bot in private chat and send `/start`, then `/id`.
2. Copy the numeric ID shown (e.g. `123456789`). This goes into `ADMIN_IDS` in `.env`.

---

## 3. Get a Gemini API key (for Jarvis AI & `/ask`)

1. Go to **Google AI Studio**: https://aistudio.google.com/apikey
2. Create an API key and copy it.
3. Add it to `GEMINI_API_KEY` in `.env` (leave blank if you want to run without AI).

---

## 4. Configure `.env` (assigning keys & settings)

Copy `.env.example` to `.env` (or let `run.bat` create it on first launch), then open `.env` in Notepad or your editor and fill in your values (no quotes or extra spaces):

```env
# Required: Bot token from @BotFather
BOT_TOKEN=1234567890:YOUR_BOTFATHER_TOKEN_HERE

# Required for admin commands: comma-separated numeric Telegram user IDs
ADMIN_IDS=123456789

# Timezone & default language (en or km)
TIMEZONE=Asia/Phnom_Penh
DEFAULT_LANGUAGE=en

# Local SQLite database path
DATABASE_PATH=data/team_manager.db

# Optional: enables Jarvis & /ask (leave blank to run without AI)
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
GEMINI_MODEL=gemini-3.5-flash-lite

LOG_LEVEL=INFO
```

> **Security:** Never share `.env` or commit it to GitHub (it is excluded by `.gitignore`). If a token or API key is ever exposed, revoke and regenerate it immediately.

---

## 5. Install & run on Windows

Install **Python 3.12** (64-bit) with "Add Python to PATH" enabled.

### Quick way (`run.bat`)
1. Open the `Team_Manager_Bot` folder in File Explorer.
2. Double-click `run.bat` once to create `.venv`, install packages, and generate `.env`.
3. Open `.env`, paste your `BOT_TOKEN`, `ADMIN_IDS`, and optional `GEMINI_API_KEY`, then save.
4. Double-click `run.bat` again to start the bot.

### PowerShell way
```powershell
cd D:\PERSONAL\Team_Manager_Bot
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
.\.venv\Scripts\python.exe -m team_manager.bot
```

---

## 6. Add the bot to your Telegram group

1. Open your bot's profile in Telegram → **Add to Group** → select your team group.
2. If you disabled Group Privacy *after* adding the bot, either **make the bot a Group Admin** or remove and re-add it once so Telegram applies the new setting.
3. Ask each team member to open the bot in private chat and send `/start` so the bot can register their ID and DM them tasks and reminders.

---

## 7. Using Jarvis AI

- **In a group:**
  - Say `Jarvis` or `Javis` anywhere in your message (e.g. `Jarvis, what open tasks do we have?`).
  - Reply directly to any message Jarvis sent.
  - Mention `@YourBotUsername` or use `/ask <question>`.
- **In private DM:** Just send any message directly—no prefix needed.
- **Language:** Replies in Khmer if you write in Khmer, and English otherwise.
- **Live team context:** Jarvis reads your current members, open tasks, upcoming events, and RSVPs from SQLite so it gives grounded answers without inventing data. To create or update records, use the structured commands below.

---

## 8. Commands

### Everyone

| Command | Purpose |
|---|---|
| `/start` | Register yourself with the bot |
| `/help` | Show commands |
| `/id` | Show your Telegram numeric ID |
| `/language en` | Switch to English |
| `/language km` | Switch to Khmer |
| `/mytasks` | Your open tasks |
| `/tasks` | Open tasks in this group |
| `/done 3` | Mark task #3 complete (assignee or admin only) |
| `/events` | Upcoming group events |
| `/rsvp 2 yes` | RSVP `yes`, `no`, or `maybe` for event #2 |
| `/ask <question>` | Ask Jarvis a question |

### Admins (numeric IDs in `ADMIN_IDS`)

| Command | Example |
|---|---|
| `/members` | List registered members and IDs |
| `/announce` | `/announce Team meeting moved to 3 PM.` |
| `/assign` | `/assign 123456789 \| Prepare weekly report \| 2026-12-25` |
| `/assign` (no deadline) | `/assign 123456789 \| Check the inventory \| -` |
| `/event` | `/event 2026-12-25 15:00 \| Team meeting \| Office \| Weekly planning` |
| `/report` | Show the last 7 days' task and event summary |

**Assignment rule:** The assignee must send `/start` to the bot privately first so the bot can register their ID and DM them. Use `/members` to find their numeric ID.

**Event time:** Use Cambodia local time (`Asia/Phnom_Penh`) in `YYYY-MM-DD HH:MM` format (must be a future date/time).

---

## 9. Run 24/7 for free (when your PC is off)

Running via `run.bat` only works while your PC is powered on and connected to the internet. To keep the bot online 24/7 for free, host it on a **Google Cloud Always Free (`e2-micro`)** VM:

1. Create a VM in Google Cloud Console with these exact Always Free settings:
   - **Region:** `us-central1`, `us-west1`, or `us-east1`
   - **Machine type:** `e2-micro`
   - **OS:** Ubuntu 24.04 LTS
   - **Boot disk:** **Standard persistent disk** (`pd-standard`, 10–30 GB — not Balanced)
2. Upload the project folder (excluding `.venv`) to `~/Team_Manager_Bot` via SSH, including your `.env`.
3. Install dependencies and start as a `systemd` service:

```bash
sudo apt update && sudo apt install -y python3-venv
cd ~/Team_Manager_Bot
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

sudo tee /etc/systemd/system/team-manager-bot.service > /dev/null <<EOF
[Unit]
Description=Team Manager Telegram Bot (Jarvis)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$HOME/Team_Manager_Bot
ExecStart=$HOME/Team_Manager_Bot/.venv/bin/python -m team_manager.bot
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now team-manager-bot
sudo systemctl status team-manager-bot
```

> **Important:** Stop `run.bat` on your local PC once the cloud service is running—Telegram only allows one polling instance per bot token.

---

## 10. SQLite database

Created automatically on first startup at `data/team_manager.db` with tables: `members`, `assignments`, `events`, `attendance`, `announcements`, `reminder_log`, and `activity_logs`.

Back up the `data` folder periodically (stop the bot before copying the file).

---

## Troubleshooting

- **Unauthorized / invalid token:** Check `BOT_TOKEN` in `.env` (no quotes or spaces).
- **Jarvis replies in DM but not in group:** Disable Group Privacy in `@BotFather` (`/setprivacy` → `Disable`), then make the bot a Group Admin (or remove and re-add it to the group).
- **AI service could not answer:** Verify `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite` in `.env`, then restart the bot.
- **No admin permission:** Confirm your numeric ID is in `ADMIN_IDS` and restart the bot.
- **Member not found when assigning:** Ask them to open the bot privately and send `/start`.
- **Conflict error in logs:** Two instances of the bot are running with the same token; close the duplicate one.

---

## Project structure

```text
Team_Manager_Bot/
├── team_manager/
│   ├── __init__.py
│   ├── bot.py
│   ├── config.py
│   ├── db.py
│   ├── i18n.py
│   ├── jarvis.py
│   └── reminders.py
├── data/
├── .env.example
├── .gitignore
├── check_syntax.py
├── requirements.txt
├── run.bat
├── setup_windows.ps1
└── README.md
```
