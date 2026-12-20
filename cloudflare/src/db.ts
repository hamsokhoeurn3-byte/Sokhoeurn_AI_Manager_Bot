import type { EventRow, MemberRow, RsvpRow, TaskRow, TelegramUser } from "./types.ts";

export function fullNameOf(user: TelegramUser): string {
  const parts = [user.first_name, user.last_name].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : "Telegram member";
}

export async function logAction(
  db: D1Database,
  actorId: number,
  action: string,
  details = ""
): Promise<void> {
  await db
    .prepare("INSERT INTO activity_logs(actor_id, action, details) VALUES(?, ?, ?)")
    .bind(actorId, action, details)
    .run();
}

export async function registerMember(
  db: D1Database,
  user: TelegramUser,
  defaultLanguage = "en"
): Promise<void> {
  const name = fullNameOf(user);
  const existing = await db
    .prepare("SELECT language FROM members WHERE user_id = ?")
    .bind(user.id)
    .first<{ language: string }>();
  const lang = existing?.language ?? defaultLanguage;
  await db
    .prepare(
      `INSERT INTO members(user_id, username, full_name, language)
       VALUES(?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         username = excluded.username,
         full_name = excluded.full_name,
         active = 1`
    )
    .bind(user.id, user.username ?? null, name, lang)
    .run();
}

export async function getMember(
  db: D1Database,
  userId: number
): Promise<MemberRow | null> {
  return db
    .prepare("SELECT * FROM members WHERE user_id = ? AND active = 1")
    .bind(userId)
    .first<MemberRow>();
}

export async function setLanguage(
  db: D1Database,
  userId: number,
  lang: string
): Promise<void> {
  await db
    .prepare("UPDATE members SET language = ? WHERE user_id = ?")
    .bind(lang, userId)
    .run();
}

export async function listMembers(db: D1Database): Promise<MemberRow[]> {
  const res = await db
    .prepare("SELECT * FROM members WHERE active = 1 ORDER BY full_name")
    .all<MemberRow>();
  return res.results ?? [];
}

export async function createTask(
  db: D1Database,
  title: string,
  description: string,
  userId: number,
  creatorId: number,
  chatId: number,
  deadline: string | null
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO assignments(title, description, assigned_to, created_by, chat_id, deadline)
       VALUES(?, ?, ?, ?, ?, ?)`
    )
    .bind(title, description, userId, creatorId, chatId, deadline)
    .run();
  return Number(res.meta.last_row_id);
}

export async function tasksFor(
  db: D1Database,
  opts: { userId?: number | null; chatId?: number | null; includeCompleted?: boolean } = {}
): Promise<TaskRow[]> {
  let q = `SELECT a.*, m.full_name, m.username FROM assignments a
           JOIN members m ON m.user_id = a.assigned_to WHERE 1 = 1`;
  const params: unknown[] = [];
  if (opts.userId !== undefined && opts.userId !== null) {
    q += " AND a.assigned_to = ?";
    params.push(opts.userId);
  }
  if (opts.chatId !== undefined && opts.chatId !== null) {
    q += " AND a.chat_id = ?";
    params.push(opts.chatId);
  }
  if (!opts.includeCompleted) {
    q += " AND a.status != 'completed'";
  }
  q += " ORDER BY a.deadline IS NULL, a.deadline, a.id";
  const res = await db.prepare(q).bind(...params).all<TaskRow>();
  return res.results ?? [];
}

export async function finishTask(
  db: D1Database,
  taskId: number,
  userId: number,
  isAdmin: boolean
): Promise<boolean> {
  const row = await db
    .prepare("SELECT * FROM assignments WHERE id = ?")
    .bind(taskId)
    .first<TaskRow>();
  if (!row || (row.assigned_to !== userId && !isAdmin)) {
    return false;
  }
  await db
    .prepare(
      "UPDATE assignments SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?"
    )
    .bind(taskId)
    .run();
  return true;
}

export async function createEvent(
  db: D1Database,
  title: string,
  description: string,
  eventAt: string,
  location: string,
  creatorId: number,
  chatId: number
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO events(title, description, event_at, location, created_by, chat_id)
       VALUES(?, ?, ?, ?, ?, ?)`
    )
    .bind(title, description, eventAt, location, creatorId, chatId)
    .run();
  return Number(res.meta.last_row_id);
}

export async function listEvents(
  db: D1Database,
  chatId?: number | null
): Promise<EventRow[]> {
  let q = "SELECT * FROM events WHERE event_at >= datetime('now', '-1 day')";
  const params: unknown[] = [];
  if (chatId !== undefined && chatId !== null) {
    q += " AND chat_id = ?";
    params.push(chatId);
  }
  q += " ORDER BY event_at LIMIT 20";
  const res = await db.prepare(q).bind(...params).all<EventRow>();
  return res.results ?? [];
}

export async function setRsvp(
  db: D1Database,
  eventId: number,
  userId: number,
  status: string
): Promise<boolean> {
  const ev = await db
    .prepare("SELECT id FROM events WHERE id = ?")
    .bind(eventId)
    .first<{ id: number }>();
  const member = await db
    .prepare("SELECT user_id FROM members WHERE user_id = ?")
    .bind(userId)
    .first<{ user_id: number }>();
  if (!ev || !member) return false;
  await db
    .prepare(
      `INSERT INTO attendance(event_id, user_id, status)
       VALUES(?, ?, ?)
       ON CONFLICT(event_id, user_id) DO UPDATE SET
         status = excluded.status,
         updated_at = CURRENT_TIMESTAMP`
    )
    .bind(eventId, userId, status)
    .run();
  return true;
}

export async function eventRsvps(
  db: D1Database,
  eventId: number
): Promise<RsvpRow[]> {
  const res = await db
    .prepare(
      `SELECT a.status, m.full_name FROM attendance a
       JOIN members m ON m.user_id = a.user_id
       WHERE a.event_id = ?
       ORDER BY a.status, m.full_name`
    )
    .bind(eventId)
    .all<RsvpRow>();
  return res.results ?? [];
}

export async function addAnnouncement(
  db: D1Database,
  chatId: number,
  message: string,
  creatorId: number
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO announcements(chat_id, message, created_by) VALUES(?, ?, ?)"
    )
    .bind(chatId, message, creatorId)
    .run();
}

export async function markReminder(
  db: D1Database,
  key: string
): Promise<boolean> {
  const res = await db
    .prepare("INSERT OR IGNORE INTO reminder_log(reminder_key) VALUES(?)")
    .bind(key)
    .run();
  return (res.meta.changes ?? 0) === 1;
}

export async function weeklyStats(
  db: D1Database,
  chatId: number
): Promise<{ total: number; done: number; open: number; events: number }> {
  const total =
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM assignments WHERE chat_id = ? AND created_at >= datetime('now', '-7 days')"
        )
        .bind(chatId)
        .first<{ n: number }>()
    )?.n ?? 0;
  const done =
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM assignments WHERE chat_id = ? AND status = 'completed' AND completed_at >= datetime('now', '-7 days')"
        )
        .bind(chatId)
        .first<{ n: number }>()
    )?.n ?? 0;
  const open =
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM assignments WHERE chat_id = ? AND status != 'completed'"
        )
        .bind(chatId)
        .first<{ n: number }>()
    )?.n ?? 0;
  const events =
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM events WHERE chat_id = ? AND created_at >= datetime('now', '-7 days')"
        )
        .bind(chatId)
        .first<{ n: number }>()
    )?.n ?? 0;
  return { total, done, open, events };
}

export async function knownGroupChats(db: D1Database): Promise<number[]> {
  const res = await db
    .prepare(
      `SELECT DISTINCT chat_id FROM assignments
       UNION SELECT DISTINCT chat_id FROM events
       UNION SELECT DISTINCT chat_id FROM announcements`
    )
    .all<{ chat_id: number }>();
  return (res.results ?? []).map((r) => r.chat_id);
}

export async function openTasksWithDeadlines(db: D1Database): Promise<TaskRow[]> {
  const res = await db
    .prepare(
      `SELECT a.*, m.language FROM assignments a
       JOIN members m ON m.user_id = a.assigned_to
       WHERE a.status != 'completed' AND a.deadline IS NOT NULL`
    )
    .all<TaskRow>();
  return res.results ?? [];
}

export async function allEvents(db: D1Database): Promise<EventRow[]> {
  const res = await db.prepare("SELECT * FROM events").all<EventRow>();
  return res.results ?? [];
}
