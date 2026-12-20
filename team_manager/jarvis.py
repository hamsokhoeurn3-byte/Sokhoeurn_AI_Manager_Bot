import asyncio
import re
from datetime import datetime
from zoneinfo import ZoneInfo
from google import genai
from .config import settings
from . import db

TRIGGER_PATTERN = re.compile(r"\b(jarvis|javis)\b", re.IGNORECASE)


def should_trigger_jarvis(update, bot_id: int | None, bot_username: str | None) -> bool:
    message = update.effective_message
    if not message or not message.text:
        return False

    chat = update.effective_chat
    text = message.text.strip()
    if not text:
        return False

    # In private DM with the bot, reply to any normal text message.
    if chat and chat.type == "private":
        return True

    # Trigger when replying directly to one of the bot's messages.
    reply = message.reply_to_message
    if reply and reply.from_user and bot_id and reply.from_user.id == bot_id:
        return True

    # Trigger when saying "Jarvis" or "Javis".
    if TRIGGER_PATTERN.search(text):
        return True

    # Trigger when @mentioning the bot username.
    if bot_username and f"@{bot_username.lower()}" in text.lower():
        return True

    return False


def build_team_context(user, chat) -> str:
    now = datetime.now(ZoneInfo(settings.timezone)).strftime("%Y-%m-%d %H:%M %Z")
    is_private = chat is not None and chat.type == "private"
    chat_id = None if is_private else (chat.id if chat else None)

    members = db.list_members()
    tasks = db.tasks_for(user_id=user.id if is_private else None, chat_id=chat_id)
    events = db.list_events(chat_id=chat_id)

    lines = [
        f"Current local time: {now}",
        f"Speaking user: {user.full_name} (ID: {user.id}, Admin: {'yes' if user.id in settings.admin_ids else 'no'})",
        f"Chat type: {'private DM' if is_private else 'Telegram group'}",
        "",
        "Registered team members:",
    ]
    if members:
        for m in members[:50]:
            uname = f"@{m['username']}" if m["username"] else "no username"
            lines.append(f"- {m['full_name']} (ID: {m['user_id']}, {uname})")
    else:
        lines.append("- None registered yet.")

    lines.append("")
    lines.append("Open tasks:" if not is_private else "This user's open tasks:")
    if tasks:
        for t_row in tasks[:30]:
            lines.append(
                f"- #{t_row['id']}: {t_row['title']} | Assigned to: {t_row['full_name']} | Due: {t_row['deadline'] or 'Not set'}"
            )
    else:
        lines.append("- No open tasks.")

    lines.append("")
    lines.append("Upcoming events:")
    if events:
        for ev in events[:20]:
            rsvps = db.event_rsvps(ev["id"])
            if rsvps:
                rsvp_summary = ", ".join(f"{r['full_name']} ({r['status']})" for r in rsvps)
            else:
                rsvp_summary = "no RSVPs yet"
            lines.append(
                f"- #{ev['id']}: {ev['title']} | At: {ev['event_at']} | Location: {ev['location'] or '-'} | RSVPs: {rsvp_summary}"
            )
    else:
        lines.append("- No upcoming events.")

    return "\n".join(lines)


def _call_gemini(prompt: str) -> str:
    client = genai.Client(api_key=settings.gemini_key)
    response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
    return (response.text or "").strip()


async def ask_jarvis(user, chat, question: str) -> str:
    context_text = build_team_context(user, chat)
    prompt = (
        "You are Jarvis, a helpful, concise AI assistant for a team on Telegram.\n"
        "Rules:\n"
        "- If the user writes in Khmer, reply in Khmer; otherwise reply in English.\n"
        "- Keep replies clear, friendly, and concise for Telegram chat.\n"
        "- Use ONLY the live team data below when answering questions about tasks, deadlines, events, RSVPs, or members. Never invent team data.\n"
        "- You cannot directly modify the database; if the user wants to create or update tasks/events/RSVPs/announcements, tell them the exact bot command to use "
        "(/assign, /done, /event, /rsvp, /announce, /members, /tasks, /mytasks, /events, /report).\n\n"
        f"=== LIVE TEAM DATA ===\n{context_text}\n=== END TEAM DATA ===\n\n"
        f"User message: {question}"
    )
    return await asyncio.to_thread(_call_gemini, prompt)
