import logging
from datetime import datetime, timedelta, time
from zoneinfo import ZoneInfo
from telegram import Update
from telegram.constants import ChatAction
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters
from .config import settings
from . import db
from .i18n import t
from .jarvis import ask_jarvis, should_trigger_jarvis
from .reminders import check_reminders, weekly_report

logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO),
                    format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("team_manager")

def lang_of(user_id):
    row=db.get_member(user_id)
    return row["language"] if row else settings.default_language

def is_admin(user_id):
    return user_id in settings.admin_ids

async def ensure_member(update):
    user=update.effective_user
    if user: db.register_member(user, settings.default_language)

async def admin_guard(update):
    if not is_admin(update.effective_user.id):
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"admin"))
        return False
    return True

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await ensure_member(update)
    uid=update.effective_user.id
    await update.effective_message.reply_text(t(lang_of(uid),"welcome",name=update.effective_user.first_name or "there"))
    await update.effective_message.reply_text(t(lang_of(uid),"registered",id=uid))

async def help_cmd(update, context):
    await ensure_member(update)
    await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"help"))

async def id_cmd(update, context):
    await ensure_member(update)
    await update.effective_message.reply_text(f"Your Telegram ID: {update.effective_user.id}")

async def language_cmd(update, context):
    await ensure_member(update)
    if not context.args or context.args[0].lower() not in ("en","km"):
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"bad_lang")); return
    db.set_language(update.effective_user.id,context.args[0].lower())
    await update.effective_message.reply_text(t(context.args[0].lower(),"lang"))

async def members_cmd(update, context):
    await ensure_member(update)
    if not await admin_guard(update): return
    rows=db.list_members()
    if not rows: await update.effective_message.reply_text(t("en","no_members")); return
    lines=[f"• {r['full_name']} | ID: {r['user_id']} | @{r['username'] or '-'} | {r['language']}" for r in rows]
    await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"members")+"\n"+"\n".join(lines))

async def announce_cmd(update, context):
    await ensure_member(update)
    if not await admin_guard(update): return
    msg=" ".join(context.args).strip()
    if not msg:
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"announce_usage")); return
    chat_id=update.effective_chat.id
    db.add_announcement(chat_id,msg,update.effective_user.id)
    await update.effective_message.reply_text(t("en","announcement",message=msg))
    db.log_action(update.effective_user.id,"announcement",msg[:300])

def split_pipe(text, expected):
    parts=[p.strip() for p in text.split("|")]
    return parts if len(parts)==expected else None

async def assign_cmd(update, context):
    await ensure_member(update)
    if not await admin_guard(update): return
    raw=update.effective_message.text.partition(" ")[2].strip()
    parts=split_pipe(raw,3)
    if not parts:
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"usage_assign")); return
    try:
        target=int(parts[0])
        deadline=None if parts[2]=="-" else datetime.strptime(parts[2],"%Y-%m-%d").strftime("%Y-%m-%d 23:59:00")
    except ValueError:
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"usage_assign")); return
    member=db.get_member(target)
    if not member:
        await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"member_missing")); return
    task_id=db.create_task(parts[1],"",target,update.effective_user.id,update.effective_chat.id,deadline)
    await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"task_created",id=task_id,name=member["full_name"]))
    try:
        await context.bot.send_message(target, f"📌 New team task #{task_id}: {parts[1]}\nDeadline: {deadline or 'Not set'}")
    except Exception: log.info("Could not DM task to member %s",target)
    db.log_action(update.effective_user.id,"assign",f"#{task_id} to {target}")

def format_tasks(rows):
    return "\n".join([f"#{r['id']} — {r['title']} | {r['full_name']} | Due: {r['deadline'] or 'Not set'}" for r in rows])

async def tasks_cmd(update, context):
    await ensure_member(update)
    rows=db.tasks_for(chat_id=update.effective_chat.id)
    lang=lang_of(update.effective_user.id)
    await update.effective_message.reply_text(t(lang,"task_list")+"\n"+format_tasks(rows) if rows else t(lang,"no_tasks"))

async def mytasks_cmd(update, context):
    await ensure_member(update)
    rows=db.tasks_for(user_id=update.effective_user.id)
    lang=lang_of(update.effective_user.id)
    await update.effective_message.reply_text(t(lang,"my_tasks")+"\n"+format_tasks(rows) if rows else t(lang,"no_tasks"))

async def done_cmd(update, context):
    await ensure_member(update)
    lang=lang_of(update.effective_user.id)
    if not context.args or not context.args[0].isdigit():
        await update.effective_message.reply_text(t(lang,"usage_done")); return
    ok=db.finish_task(int(context.args[0]),update.effective_user.id,is_admin(update.effective_user.id))
    await update.effective_message.reply_text(t(lang,"task_done") if ok else t(lang,"task_fail"))

async def event_cmd(update, context):
    await ensure_member(update)
    if not await admin_guard(update): return
    raw=update.effective_message.text.partition(" ")[2].strip()
    parts=split_pipe(raw,4)
    lang=lang_of(update.effective_user.id)
    if not parts:
        await update.effective_message.reply_text(t(lang,"usage_event")); return
    try:
        dt=datetime.strptime(parts[0],"%Y-%m-%d %H:%M")
        dt=dt.replace(tzinfo=ZoneInfo(settings.timezone))
        if dt <= datetime.now(ZoneInfo(settings.timezone)):
            raise ValueError()
    except ValueError:
        await update.effective_message.reply_text("Please enter a future date/time as YYYY-MM-DD HH:MM."); return
    event_id=db.create_event(parts[1],parts[3],dt.isoformat(),parts[2],update.effective_user.id,update.effective_chat.id)
    await update.effective_message.reply_text(t(lang,"event_created",id=event_id,title=parts[1],when=dt.strftime("%Y-%m-%d %H:%M")))
    db.log_action(update.effective_user.id,"create_event",f"#{event_id} {parts[1]}")

async def events_cmd(update, context):
    await ensure_member(update)
    rows=db.list_events(update.effective_chat.id)
    lang=lang_of(update.effective_user.id)
    if not rows: await update.effective_message.reply_text(t(lang,"no_events")); return
    lines=[f"#{r['id']} — {r['title']}\n  {r['event_at']}\n  Location: {r['location'] or '-'}\n  {r['description']}" for r in rows]
    await update.effective_message.reply_text(t(lang,"events")+"\n"+"\n".join(lines))

async def rsvp_cmd(update, context):
    await ensure_member(update)
    lang=lang_of(update.effective_user.id)
    if len(context.args)!=2 or not context.args[0].isdigit() or context.args[1].lower() not in ("yes","no","maybe"):
        await update.effective_message.reply_text(t(lang,"usage_rsvp")); return
    ok=db.set_rsvp(int(context.args[0]),update.effective_user.id,context.args[1].lower())
    await update.effective_message.reply_text(t(lang,"rsvp_ok",id=context.args[0],status=context.args[1]) if ok else t(lang,"rsvp_fail"))

async def report_cmd(update, context):
    await ensure_member(update)
    if not await admin_guard(update): return
    total,done,opened,events=db.weekly_stats(update.effective_chat.id)
    await update.effective_message.reply_text(t(lang_of(update.effective_user.id),"report",total=total,done=done,open=opened,events=events))

async def _reply_with_jarvis(update: Update, context: ContextTypes.DEFAULT_TYPE, question: str):
    lang = lang_of(update.effective_user.id)
    if not settings.gemini_key:
        await update.effective_message.reply_text(t(lang, "ai_off"))
        return
    try:
        await context.bot.send_chat_action(chat_id=update.effective_chat.id, action=ChatAction.TYPING)
        reply = await ask_jarvis(update.effective_user, update.effective_chat, question)
        await update.effective_message.reply_text(reply[:4000] if reply else t(lang, "ai_error"))
    except Exception:
        log.exception("Gemini request failed")
        await update.effective_message.reply_text(t(lang, "ai_error"))

async def ask_cmd(update, context):
    await ensure_member(update)
    lang=lang_of(update.effective_user.id)
    question=" ".join(context.args).strip()
    if not question: await update.effective_message.reply_text(t(lang,"ai_usage")); return
    await _reply_with_jarvis(update, context, question)

async def jarvis_message_handler(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.effective_user or update.effective_user.is_bot:
        return
    bot_id = context.bot.id
    bot_username = context.bot.username
    if not should_trigger_jarvis(update, bot_id, bot_username):
        return
    await ensure_member(update)
    await _reply_with_jarvis(update, context, update.effective_message.text.strip())

async def post_init(app):
    db.init_db()
    app.job_queue.run_repeating(check_reminders, interval=60, first=15, name="reminders")
    tz=ZoneInfo(settings.timezone)
    app.job_queue.run_daily(weekly_report, time=time(hour=18,minute=0,tzinfo=tz), days=(6,), name="weekly-report")
    log.info("SQLite ready; reminder and weekly report jobs scheduled.")

def main():
    if not settings.token or "PASTE_YOUR" in settings.token:
        raise SystemExit("BOT_TOKEN is missing. Copy .env.example to .env and add your BotFather token.")
    app=Application.builder().token(settings.token).post_init(post_init).build()
    handlers=[
        ("start",start),("help",help_cmd),("id",id_cmd),("language",language_cmd),
        ("members",members_cmd),("announce",announce_cmd),("assign",assign_cmd),
        ("tasks",tasks_cmd),("mytasks",mytasks_cmd),("done",done_cmd),
        ("event",event_cmd),("events",events_cmd),("rsvp",rsvp_cmd),("report",report_cmd),("ask",ask_cmd)
    ]
    for name,func in handlers: app.add_handler(CommandHandler(name,func))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, jarvis_message_handler))
    log.info("Team Manager Bot starting with Telegram long polling.")
    app.run_polling(allowed_updates=Update.ALL_TYPES)

if __name__=="__main__": main()
