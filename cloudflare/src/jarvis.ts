import * as db from "./db.ts";
import type { Env, TelegramChat, TelegramMessage, TelegramUser } from "./types.ts";

const TRIGGER_PATTERN = /(jarvis|javis)/i;

export function parseAdminIds(raw?: string): Set<number> {
  const ids = new Set<number>();
  if (!raw) return ids;
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed && /^\d+$/.test(trimmed)) {
      ids.add(Number(trimmed));
    }
  }
  return ids;
}

export function botIdFromToken(botToken: string): number | null {
  const prefix = botToken.split(":")[0];
  return /^\d+$/.test(prefix) ? Number(prefix) : null;
}

export function shouldTriggerJarvis(
  message: TelegramMessage,
  botId: number | null,
  botUsername?: string
): boolean {
  const text = (message.text ?? "").trim();
  if (!text) return false;

  if (message.chat.type === "private") {
    return true;
  }

  if (
    message.reply_to_message?.from &&
    botId !== null &&
    message.reply_to_message.from.id === botId
  ) {
    return true;
  }

  if (TRIGGER_PATTERN.test(text)) {
    return true;
  }

  if (botUsername && text.toLowerCase().includes(`@${botUsername.toLowerCase()}`)) {
    return true;
  }

  return false;
}

export function formatLocalNow(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

export async function buildTeamContext(
  env: Env,
  user: TelegramUser,
  chat: TelegramChat
): Promise<string> {
  const tz = env.TIMEZONE || "Asia/Phnom_Penh";
  const now = formatLocalNow(tz);
  const isPrivate = chat.type === "private";
  const chatId = isPrivate ? null : chat.id;
  const adminIds = parseAdminIds(env.ADMIN_IDS);

  const [members, tasks, events] = await Promise.all([
    db.listMembers(env.DB),
    db.tasksFor(env.DB, {
      userId: isPrivate ? user.id : null,
      chatId,
    }),
    db.listEvents(env.DB, chatId),
  ]);

  const lines: string[] = [
    `Current local time: ${now}`,
    `Speaking user: ${db.fullNameOf(user)} (ID: ${user.id}, Admin: ${adminIds.has(user.id) ? "yes" : "no"})`,
    `Chat type: ${isPrivate ? "private DM" : "Telegram group"}`,
    "",
    "Registered team members:",
  ];

  if (members.length > 0) {
    for (const m of members.slice(0, 50)) {
      const uname = m.username ? `@${m.username}` : "no username";
      lines.push(`- ${m.full_name} (ID: ${m.user_id}, ${uname})`);
    }
  } else {
    lines.push("- None registered yet.");
  }

  lines.push("");
  lines.push(isPrivate ? "This user's open tasks:" : "Open tasks:");
  if (tasks.length > 0) {
    for (const row of tasks.slice(0, 30)) {
      lines.push(
        `- #${row.id}: ${row.title} | Assigned to: ${row.full_name ?? row.assigned_to} | Due: ${row.deadline ?? "Not set"}`
      );
    }
  } else {
    lines.push("- No open tasks.");
  }

  lines.push("");
  lines.push("Upcoming events:");
  if (events.length > 0) {
    for (const ev of events.slice(0, 20)) {
      const rsvps = await db.eventRsvps(env.DB, ev.id);
      const rsvpSummary =
        rsvps.length > 0
          ? rsvps.map((r) => `${r.full_name} (${r.status})`).join(", ")
          : "no RSVPs yet";
      lines.push(
        `- #${ev.id}: ${ev.title} | At: ${ev.event_at} | Location: ${ev.location || "-"} | RSVPs: ${rsvpSummary}`
      );
    }
  } else {
    lines.push("- No upcoming events.");
  }

  return lines.join("\n");
}

export async function askJarvis(
  env: Env,
  user: TelegramUser,
  chat: TelegramChat,
  question: string
): Promise<string> {
  const apiKey = (env.GEMINI_API_KEY ?? "").trim();
  const model = (env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const contextText = await buildTeamContext(env, user, chat);

  const prompt =
    "You are Jarvis, a helpful, concise AI assistant for a team on Telegram.\n" +
    "Rules:\n" +
    "- If the user writes in Khmer, reply in Khmer; otherwise reply in English.\n" +
    "- Keep replies clear, friendly, and concise for Telegram chat.\n" +
    "- Use ONLY the live team data below when answering questions about tasks, deadlines, events, RSVPs, or members. Never invent team data.\n" +
    "- You cannot directly modify the database; if the user wants to create or update tasks/events/RSVPs/announcements, tell them the exact bot command to use " +
    "(/assign, /done, /event, /rsvp, /announce, /members, /tasks, /mytasks, /events, /report).\n\n" +
    `=== LIVE TEAM DATA ===\n${contextText}\n=== END TEAM DATA ===\n\n` +
    `User message: ${question}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => "");
    throw new Error(`Gemini HTTP ${resp.status}: ${errBody.slice(0, 300)}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}
