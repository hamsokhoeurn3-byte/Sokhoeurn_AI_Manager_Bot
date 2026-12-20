from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from telegram.ext import ContextTypes
from . import db
from .config import settings
from .i18n import t

def _parse_dt(value):
    dt=datetime.fromisoformat(value)
    return dt if dt.tzinfo else dt.replace(tzinfo=ZoneInfo(settings.timezone))

async def check_reminders(context: ContextTypes.DEFAULT_TYPE):
    now=datetime.now(ZoneInfo(settings.timezone))
    # Task due reminders: once when within 24 hours and once when overdue.
    with db.connect() as con:
        tasks=con.execute("""SELECT a.*,m.language FROM assignments a JOIN members m ON m.user_id=a.assigned_to
          WHERE a.status!='completed' AND a.deadline IS NOT NULL""").fetchall()
        events=con.execute("SELECT * FROM events").fetchall()
    for row in tasks:
        try:
            due=_parse_dt(row["deadline"])
            if now <= due <= now+timedelta(hours=24):
                key=f"task:{row['id']}:24h"
                if db.mark_reminder(key):
                    await context.bot.send_message(row["assigned_to"],t(row["language"],"rem_task",id=row["id"],title=row["title"],deadline=row["deadline"]))
            elif due < now:
                key=f"task:{row['id']}:overdue:{now.date().isoformat()}"
                if db.mark_reminder(key):
                    await context.bot.send_message(row["assigned_to"],f"⚠️ Overdue task #{row['id']}: {row['title']}")
        except Exception:
            continue
    for row in events:
        try:
            start=_parse_dt(row["event_at"])
            if now <= start <= now+timedelta(hours=1):
                key=f"event:{row['id']}:1h"
                if db.mark_reminder(key):
                    members=db.list_members()
                    for member in members:
                        try:
                            await context.bot.send_message(member["user_id"],f"⏰ Event reminder: {row['title']} starts at {start.strftime('%Y-%m-%d %H:%M')} ({settings.timezone}).")
                        except Exception:
                            pass
        except Exception:
            continue

async def weekly_report(context: ContextTypes.DEFAULT_TYPE):
    for chat_id in db.known_group_chats():
        try:
            total,done,opened,events=db.weekly_stats(chat_id)
            await context.bot.send_message(chat_id,t("en","weekly",total=total,done=done,open=opened,events=events))
        except Exception:
            continue
