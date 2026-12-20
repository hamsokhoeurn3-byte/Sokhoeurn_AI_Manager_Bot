import sqlite3
from pathlib import Path
from .config import settings

def connect():
    path = Path(settings.db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con

def init_db():
    with connect() as con:
        con.executescript("""
        CREATE TABLE IF NOT EXISTS members(
            user_id INTEGER PRIMARY KEY, username TEXT, full_name TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'en', joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS assignments(
            id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT DEFAULT '',
            assigned_to INTEGER NOT NULL, created_by INTEGER NOT NULL, chat_id INTEGER NOT NULL,
            deadline TEXT, status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT,
            FOREIGN KEY(assigned_to) REFERENCES members(user_id)
        );
        CREATE TABLE IF NOT EXISTS events(
            id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT DEFAULT '',
            event_at TEXT NOT NULL, location TEXT DEFAULT '', created_by INTEGER NOT NULL,
            chat_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS attendance(
            event_id INTEGER NOT NULL, user_id INTEGER NOT NULL, status TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY(event_id,user_id),
            FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE,
            FOREIGN KEY(user_id) REFERENCES members(user_id)
        );
        CREATE TABLE IF NOT EXISTS announcements(
            id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL,
            message TEXT NOT NULL, created_by INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS reminder_log(
            reminder_key TEXT PRIMARY KEY, sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS activity_logs(
            id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER NOT NULL,
            action TEXT NOT NULL, details TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        """)
        con.commit()

def log_action(actor, action, details=""):
    with connect() as con:
        con.execute("INSERT INTO activity_logs(actor_id,action,details) VALUES(?,?,?)", (actor, action, details))
        con.commit()

def register_member(user, default_language="en"):
    name = " ".join(x for x in [user.first_name, user.last_name] if x) or "Telegram member"
    with connect() as con:
        old = con.execute("SELECT language FROM members WHERE user_id=?", (user.id,)).fetchone()
        lang = old["language"] if old else default_language
        con.execute("""INSERT INTO members(user_id,username,full_name,language) VALUES(?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET username=excluded.username,full_name=excluded.full_name,active=1""",
                    (user.id, user.username, name, lang))
        con.commit()

def get_member(user_id):
    with connect() as con:
        return con.execute("SELECT * FROM members WHERE user_id=? AND active=1", (user_id,)).fetchone()

def set_language(user_id, lang):
    with connect() as con:
        con.execute("UPDATE members SET language=? WHERE user_id=?", (lang, user_id))
        con.commit()

def list_members():
    with connect() as con:
        return con.execute("SELECT * FROM members WHERE active=1 ORDER BY full_name").fetchall()

def create_task(title, description, user_id, creator, chat_id, deadline):
    with connect() as con:
        cur = con.execute("""INSERT INTO assignments(title,description,assigned_to,created_by,chat_id,deadline)
        VALUES(?,?,?,?,?,?)""", (title, description, user_id, creator, chat_id, deadline))
        con.commit()
        return cur.lastrowid

def tasks_for(user_id=None, chat_id=None, include_completed=False):
    q = """SELECT a.*,m.full_name,m.username FROM assignments a
           JOIN members m ON m.user_id=a.assigned_to WHERE 1=1"""
    p=[]
    if user_id is not None: q += " AND a.assigned_to=?"; p.append(user_id)
    if chat_id is not None: q += " AND a.chat_id=?"; p.append(chat_id)
    if not include_completed: q += " AND a.status!='completed'"
    q += " ORDER BY a.deadline IS NULL,a.deadline,a.id"
    with connect() as con: return con.execute(q,p).fetchall()

def finish_task(task_id, user_id, is_admin=False):
    with connect() as con:
        row=con.execute("SELECT * FROM assignments WHERE id=?", (task_id,)).fetchone()
        if not row or (row["assigned_to"] != user_id and not is_admin): return False
        con.execute("UPDATE assignments SET status='completed',completed_at=CURRENT_TIMESTAMP WHERE id=?", (task_id,))
        con.commit()
        return True

def create_event(title, description, event_at, location, creator, chat_id):
    with connect() as con:
        cur=con.execute("""INSERT INTO events(title,description,event_at,location,created_by,chat_id)
        VALUES(?,?,?,?,?,?)""",(title,description,event_at,location,creator,chat_id))
        con.commit()
        return cur.lastrowid

def list_events(chat_id=None):
    q="SELECT * FROM events WHERE event_at >= datetime('now','-1 day')"
    p=[]
    if chat_id is not None: q += " AND chat_id=?"; p.append(chat_id)
    q += " ORDER BY event_at LIMIT 20"
    with connect() as con: return con.execute(q,p).fetchall()

def set_rsvp(event_id,user_id,status):
    with connect() as con:
        exists=con.execute("SELECT id FROM events WHERE id=?", (event_id,)).fetchone()
        member=con.execute("SELECT user_id FROM members WHERE user_id=?", (user_id,)).fetchone()
        if not exists or not member: return False
        con.execute("""INSERT INTO attendance(event_id,user_id,status) VALUES(?,?,?)
        ON CONFLICT(event_id,user_id) DO UPDATE SET status=excluded.status,updated_at=CURRENT_TIMESTAMP""",
                    (event_id,user_id,status))
        con.commit()
        return True

def add_announcement(chat_id,message,creator):
    with connect() as con:
        con.execute("INSERT INTO announcements(chat_id,message,created_by) VALUES(?,?,?)",(chat_id,message,creator))
        con.commit()

def mark_reminder(key):
    with connect() as con:
        cur=con.execute("INSERT OR IGNORE INTO reminder_log(reminder_key) VALUES(?)",(key,))
        con.commit()
        return cur.rowcount == 1

def weekly_stats(chat_id):
    with connect() as con:
        total=con.execute("SELECT COUNT(*) n FROM assignments WHERE chat_id=? AND created_at>=datetime('now','-7 days')",(chat_id,)).fetchone()["n"]
        done=con.execute("SELECT COUNT(*) n FROM assignments WHERE chat_id=? AND status='completed' AND completed_at>=datetime('now','-7 days')",(chat_id,)).fetchone()["n"]
        open_n=con.execute("SELECT COUNT(*) n FROM assignments WHERE chat_id=? AND status!='completed'",(chat_id,)).fetchone()["n"]
        ev=con.execute("SELECT COUNT(*) n FROM events WHERE chat_id=? AND created_at>=datetime('now','-7 days')",(chat_id,)).fetchone()["n"]
        return total,done,open_n,ev

def known_group_chats():
    with connect() as con:
        rows=con.execute("SELECT DISTINCT chat_id FROM assignments UNION SELECT DISTINCT chat_id FROM events UNION SELECT DISTINCT chat_id FROM announcements").fetchall()
        return [r[0] for r in rows]

def event_rsvps(event_id):
    with connect() as con:
        return con.execute("""SELECT a.status, m.full_name FROM attendance a
            JOIN members m ON m.user_id=a.user_id WHERE a.event_id=? ORDER BY a.status, m.full_name""",
            (event_id,)).fetchall()
