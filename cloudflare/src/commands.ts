import * as db from "./db.ts";
import { t } from "./i18n.ts";
import {
  askJarvis,
  botIdFromToken,
  parseAdminIds,
  shouldTriggerJarvis,
} from "./jarvis.ts";
import { sendMessage, sendTyping } from "./telegram.ts";
import type { Env, TaskRow, TelegramMessage, TelegramUpdate } from "./types.ts";

export function parseCommand(
  text: string
): { command: string; rawArgs: string; args: string[] } | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return null;
  const firstSpace = trimmed.search(/\s/);
  const head = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
  const rawArgs = firstSpace === -1 ? "" : trimmed.slice(firstSpace + 1).trim();
  // Strip optional @BotUsername suffix in groups
  const command = head.slice(1).split("@")[0].toLowerCase();
  if (!command) return null;
  const args = rawArgs ? rawArgs.split(/\s+/) : [];
  return { command, rawArgs, args };
}

export function splitPipe(text: string, expected: number): string[] | null {
  const parts = text.split("|").map((p) => p.trim());
  return parts.length === expected ? parts : null;
}

export function parseDateYmd(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${value} 23:59:00`;
}

/**
 * Parses Cambodia local time (Asia/Phnom_Penh, UTC+07:00) as YYYY-MM-DD HH:MM
 * and returns an ISO 8601 string with +07:00 offset plus UTC epoch ms.
 */
export function parseCambodiaEventTime(
  value: string
): { iso: string; display: string; epochMs: number } | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
  if (!match) return null;
  const [, ys, ms, ds, hs, mins] = match;
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  const h = Number(hs);
  const min = Number(mins);
  if (h > 23 || min > 59) return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  const iso = `${ys}-${ms}-${ds}T${hs}:${mins}:00+07:00`;
  const epochMs = Date.parse(iso);
  if (Number.isNaN(epochMs)) return null;
  return { iso, display: `${ys}-${ms}-${ds} ${hs}:${mins}`, epochMs };
}

function formatTasks(rows: TaskRow[]): string {
  return rows
    .map(
      (r) =>
        `#${r.id} — ${r.title} | ${r.full_name ?? r.assigned_to} | Due: ${r.deadline ?? "Not set"}`
    )
    .join("\n");
}

async function langOf(env: Env, userId: number): Promise<string> {
  const row = await db.getMember(env.DB, userId);
  return row?.language ?? (env.DEFAULT_LANGUAGE || "en").toLowerCase();
}

async function replyWithJarvis(
  env: Env,
  msg: TelegramMessage,
  question: string
): Promise<void> {
  const user = msg.from!;
  const lang = await langOf(env, user.id);
  if (!(env.GEMINI_API_KEY ?? "").trim()) {
    await sendMessage(env.BOT_TOKEN, msg.chat.id, t(lang, "ai_off"), msg.message_id);
    return;
  }
  try {
    await sendTyping(env.BOT_TOKEN, msg.chat.id);
    const reply = await askJarvis(env, user, msg.chat, question);
    await sendMessage(
      env.BOT_TOKEN,
      msg.chat.id,
      reply || t(lang, "ai_error"),
      msg.message_id
    );
  } catch (err) {
    console.error("Gemini request failed:", err);
    await sendMessage(env.BOT_TOKEN, msg.chat.id, t(lang, "ai_error"), msg.message_id);
  }
}

export async function handleUpdate(
  update: TelegramUpdate,
  env: Env
): Promise<void> {
  const msg = update.message;
  if (!msg || !msg.text || !msg.from || msg.from.is_bot) {
    return;
  }

  const user = msg.from;
  const chatId = msg.chat.id;
  const replyId = msg.message_id;
  const defaultLang = (env.DEFAULT_LANGUAGE || "en").toLowerCase();
  const adminIds = parseAdminIds(env.ADMIN_IDS);
  const isAdmin = adminIds.has(user.id);

  const parsed = parseCommand(msg.text);
  if (!parsed) {
    const botId = botIdFromToken(env.BOT_TOKEN);
    if (!shouldTriggerJarvis(msg, botId, env.BOT_USERNAME)) {
      return;
    }
    await db.registerMember(env.DB, user, defaultLang);
    await replyWithJarvis(env, msg, msg.text.trim());
    return;
  }

  await db.registerMember(env.DB, user, defaultLang);
  const lang = await langOf(env, user.id);
  const { command, rawArgs, args } = parsed;

  const reply = (text: string) =>
    sendMessage(env.BOT_TOKEN, chatId, text, replyId);

  switch (command) {
    case "start": {
      await reply(t(lang, "welcome", { name: user.first_name || "there" }));
      await reply(t(lang, "registered", { id: user.id }));
      return;
    }
    case "help": {
      await reply(t(lang, "help"));
      return;
    }
    case "id": {
      await reply(`Your Telegram ID: ${user.id}`);
      return;
    }
    case "language": {
      const choice = (args[0] ?? "").toLowerCase();
      if (choice !== "en" && choice !== "km") {
        await reply(t(lang, "bad_lang"));
        return;
      }
      await db.setLanguage(env.DB, user.id, choice);
      await reply(t(choice, "lang"));
      return;
    }
    case "members": {
      if (!isAdmin) {
        await reply(t(lang, "admin"));
        return;
      }
      const rows = await db.listMembers(env.DB);
      if (rows.length === 0) {
        await reply(t(lang, "no_members"));
        return;
      }
      const lines = rows.map(
        (r) =>
          `• ${r.full_name} | ID: ${r.user_id} | @${r.username || "-"} | ${r.language}`
      );
      await reply(`${t(lang, "members")}\n${lines.join("\n")}`);
      return;
    }
    case "announce": {
      if (!isAdmin) {
        await reply(t(lang, "admin"));
        return;
      }
      if (!rawArgs) {
        await reply(t(lang, "announce_usage"));
        return;
      }
      await db.addAnnouncement(env.DB, chatId, rawArgs, user.id);
      await reply(t("en", "announcement", { message: rawArgs }));
      await db.logAction(env.DB, user.id, "announcement", rawArgs.slice(0, 300));
      return;
    }
    case "assign": {
      if (!isAdmin) {
        await reply(t(lang, "admin"));
        return;
      }
      const parts = splitPipe(rawArgs, 3);
      if (!parts || !/^\d+$/.test(parts[0]) || !parts[1]) {
        await reply(t(lang, "usage_assign"));
        return;
      }
      const targetId = Number(parts[0]);
      const deadline = parts[2] === "-" ? null : parseDateYmd(parts[2]);
      if (parts[2] !== "-" && !deadline) {
        await reply(t(lang, "usage_assign"));
        return;
      }
      const member = await db.getMember(env.DB, targetId);
      if (!member) {
        await reply(t(lang, "member_missing"));
        return;
      }
      const taskId = await db.createTask(
        env.DB,
        parts[1],
        "",
        targetId,
        user.id,
        chatId,
        deadline
      );
      await reply(t(lang, "task_created", { id: taskId, name: member.full_name }));
      await sendMessage(
        env.BOT_TOKEN,
        targetId,
        `📌 New team task #${taskId}: ${parts[1]}\nDeadline: ${deadline ?? "Not set"}`
      ).catch(() => {});
      await db.logAction(env.DB, user.id, "assign", `#${taskId} to ${targetId}`);
      return;
    }
    case "tasks": {
      const rows = await db.tasksFor(env.DB, { chatId });
      await reply(
        rows.length > 0
          ? `${t(lang, "task_list")}\n${formatTasks(rows)}`
          : t(lang, "no_tasks")
      );
      return;
    }
    case "mytasks": {
      const rows = await db.tasksFor(env.DB, { userId: user.id });
      await reply(
        rows.length > 0
          ? `${t(lang, "my_tasks")}\n${formatTasks(rows)}`
          : t(lang, "no_tasks")
      );
      return;
    }
    case "done": {
      if (!args[0] || !/^\d+$/.test(args[0])) {
        await reply(t(lang, "usage_done"));
        return;
      }
      const ok = await db.finishTask(env.DB, Number(args[0]), user.id, isAdmin);
      await reply(ok ? t(lang, "task_done") : t(lang, "task_fail"));
      return;
    }
    case "event": {
      if (!isAdmin) {
        await reply(t(lang, "admin"));
        return;
      }
      const parts = splitPipe(rawArgs, 4);
      if (!parts || !parts[1]) {
        await reply(t(lang, "usage_event"));
        return;
      }
      const parsedDt = parseCambodiaEventTime(parts[0]);
      if (!parsedDt || parsedDt.epochMs <= Date.now()) {
        await reply("Please enter a future date/time as YYYY-MM-DD HH:MM.");
        return;
      }
      const eventId = await db.createEvent(
        env.DB,
        parts[1],
        parts[3],
        parsedDt.iso,
        parts[2],
        user.id,
        chatId
      );
      await reply(
        t(lang, "event_created", {
          id: eventId,
          title: parts[1],
          when: parsedDt.display,
        })
      );
      await db.logAction(env.DB, user.id, "create_event", `#${eventId} ${parts[1]}`);
      return;
    }
    case "events": {
      const rows = await db.listEvents(env.DB, chatId);
      if (rows.length === 0) {
        await reply(t(lang, "no_events"));
        return;
      }
      const lines = rows.map(
        (r) =>
          `#${r.id} — ${r.title}\n  ${r.event_at}\n  Location: ${r.location || "-"}\n  ${r.description}`
      );
      await reply(`${t(lang, "events")}\n${lines.join("\n")}`);
      return;
    }
    case "rsvp": {
      const status = (args[1] ?? "").toLowerCase();
      if (
        args.length !== 2 ||
        !/^\d+$/.test(args[0]) ||
        !["yes", "no", "maybe"].includes(status)
      ) {
        await reply(t(lang, "usage_rsvp"));
        return;
      }
      const ok = await db.setRsvp(env.DB, Number(args[0]), user.id, status);
      await reply(
        ok
          ? t(lang, "rsvp_ok", { id: args[0], status })
          : t(lang, "rsvp_fail")
      );
      return;
    }
    case "report": {
      if (!isAdmin) {
        await reply(t(lang, "admin"));
        return;
      }
      const stats = await db.weeklyStats(env.DB, chatId);
      await reply(t(lang, "report", stats));
      return;
    }
    case "ask": {
      if (!rawArgs) {
        await reply(t(lang, "ai_usage"));
        return;
      }
      await replyWithJarvis(env, msg, rawArgs);
      return;
    }
    default:
      return;
  }
}
