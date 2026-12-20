import * as db from "./db.ts";
import { t } from "./i18n.ts";
import { sendMessage } from "./telegram.ts";
import type { Env } from "./types.ts";

/**
 * Parses either an ISO string with offset or "YYYY-MM-DD HH:MM:SS" assumed in +07:00.
 */
export function parseStoredTimestamp(value: string): number | null {
  const normalized = value.includes("T")
    ? value
    : `${value.replace(" ", "T")}+07:00`;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

function cambodiaDateString(nowMs: number): string {
  const shifted = new Date(nowMs + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function cambodiaDisplayTime(ms: number): string {
  const shifted = new Date(ms + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16).replace("T", " ");
}

export async function runReminderChecks(env: Env): Promise<void> {
  const nowMs = Date.now();
  const tz = env.TIMEZONE || "Asia/Phnom_Penh";
  const today = cambodiaDateString(nowMs);
  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;

  const [tasks, events] = await Promise.all([
    db.openTasksWithDeadlines(env.DB),
    db.allEvents(env.DB),
  ]);

  for (const row of tasks) {
    if (!row.deadline) continue;
    const dueMs = parseStoredTimestamp(row.deadline);
    if (dueMs === null) continue;
    const lang = row.language || "en";

    if (dueMs >= nowMs && dueMs <= nowMs + dayMs) {
      const key = `task:${row.id}:24h`;
      if (await db.markReminder(env.DB, key)) {
        await sendMessage(
          env.BOT_TOKEN,
          row.assigned_to,
          t(lang, "rem_task", {
            id: row.id,
            title: row.title,
            deadline: row.deadline,
          })
        ).catch(() => {});
      }
    } else if (dueMs < nowMs) {
      const key = `task:${row.id}:overdue:${today}`;
      if (await db.markReminder(env.DB, key)) {
        await sendMessage(
          env.BOT_TOKEN,
          row.assigned_to,
          `⚠️ Overdue task #${row.id}: ${row.title}`
        ).catch(() => {});
      }
    }
  }

  let membersCache: Awaited<ReturnType<typeof db.listMembers>> | null = null;
  for (const ev of events) {
    const startMs = parseStoredTimestamp(ev.event_at);
    if (startMs === null) continue;

    if (startMs >= nowMs && startMs <= nowMs + hourMs) {
      const key = `event:${ev.id}:1h`;
      if (await db.markReminder(env.DB, key)) {
        if (!membersCache) {
          membersCache = await db.listMembers(env.DB);
        }
        const when = cambodiaDisplayTime(startMs);
        for (const member of membersCache) {
          await sendMessage(
            env.BOT_TOKEN,
            member.user_id,
            `⏰ Event reminder: ${ev.title} starts at ${when} (${tz}).`
          ).catch(() => {});
        }
      }
    }
  }
}

export async function runWeeklyReport(env: Env): Promise<void> {
  const chats = await db.knownGroupChats(env.DB);
  for (const chatId of chats) {
    try {
      const stats = await db.weeklyStats(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, t("en", "weekly", stats));
    } catch {
      continue;
    }
  }
}
