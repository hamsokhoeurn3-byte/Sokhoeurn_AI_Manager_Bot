import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()

def parse_ids(raw: str) -> set[int]:
    ids = set()
    for item in raw.split(","):
        item = item.strip()
        if item:
            ids.add(int(item))
    return ids

@dataclass(frozen=True)
class Settings:
    token: str = os.getenv("BOT_TOKEN", "").strip()
    admin_ids: set[int] = None
    timezone: str = os.getenv("TIMEZONE", "Asia/Phnom_Penh")
    default_language: str = os.getenv("DEFAULT_LANGUAGE", "en").lower()
    db_path: str = os.getenv("DATABASE_PATH", "data/team_manager.db")
    gemini_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    log_level: str = os.getenv("LOG_LEVEL", "INFO")

settings = Settings(admin_ids=parse_ids(os.getenv("ADMIN_IDS", "")))
