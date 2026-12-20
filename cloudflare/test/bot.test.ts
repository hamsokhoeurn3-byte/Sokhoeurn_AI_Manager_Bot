import assert from "node:assert/strict";
import test from "node:test";
import {
  parseCambodiaEventTime,
  parseCommand,
  parseDateYmd,
  splitPipe,
} from "../src/commands.ts";
import { t } from "../src/i18n.ts";
import {
  botIdFromToken,
  parseAdminIds,
  shouldTriggerJarvis,
} from "../src/jarvis.ts";
import { parseStoredTimestamp } from "../src/reminders.ts";
import type { TelegramMessage } from "../src/types.ts";

test("parseCommand parses plain and @bot commands", () => {
  assert.deepEqual(parseCommand("/start"), {
    command: "start",
    rawArgs: "",
    args: [],
  });
  assert.deepEqual(parseCommand("/assign@Sokhoeurn_AI_Manager_Bot 123 | Task | -"), {
    command: "assign",
    rawArgs: "123 | Task | -",
    args: ["123", "|", "Task", "|", "-"],
  });
  assert.equal(parseCommand("Jarvis hello"), null);
});

test("splitPipe, parseDateYmd, and parseCambodiaEventTime validate inputs", () => {
  assert.deepEqual(splitPipe("123 | Prepare report | 2026-12-25", 3), [
    "123",
    "Prepare report",
    "2026-12-25",
  ]);
  assert.equal(splitPipe("only | two", 3), null);

  assert.equal(parseDateYmd("2026-12-25"), "2026-12-25 23:59:00");
  assert.equal(parseDateYmd("2026-02-30"), null);
  assert.equal(parseDateYmd("invalid"), null);

  const ev = parseCambodiaEventTime("2026-12-25 15:00");
  assert.ok(ev);
  assert.equal(ev.iso, "2026-12-25T15:00:00+07:00");
  assert.equal(ev.display, "2026-12-25 15:00");
  assert.equal(parseCambodiaEventTime("2026-12-25 25:00"), null);
});

test("shouldTriggerJarvis handles Jarvis/Javis, replies, mentions, and private DMs", () => {
  const mkMsg = (
    text: string,
    chatType: "group" | "private" = "group",
    replyFromId?: number
  ): TelegramMessage => ({
    message_id: 1,
    chat: { id: -100, type: chatType },
    text,
    reply_to_message:
      replyFromId !== undefined ? { from: { id: replyFromId } } : undefined,
  });

  assert.equal(shouldTriggerJarvis(mkMsg("Jarvis, open tasks?"), 999, "mybot"), true);
  assert.equal(shouldTriggerJarvis(mkMsg("hey javis"), 999, "mybot"), true);
  assert.equal(shouldTriggerJarvis(mkMsg("thanks", "group", 999), 999, "mybot"), true);
  assert.equal(shouldTriggerJarvis(mkMsg("@mybot status"), 999, "mybot"), true);
  assert.equal(shouldTriggerJarvis(mkMsg("normal team chat"), 999, "mybot"), false);
  assert.equal(shouldTriggerJarvis(mkMsg("hello", "private"), 999, "mybot"), true);
});

test("i18n and helper utilities work for EN and KM", () => {
  assert.match(t("en", "task_created", { id: 4, name: "Sokha" }), /#4.*Sokha/);
  assert.match(t("km", "task_created", { id: 4, name: "សុខា" }), /#4.*សុខា/);
  assert.deepEqual([...parseAdminIds("1267196279, 987654321")], [1267196279, 987654321]);
  assert.equal(botIdFromToken("9163465940:FAKE_TOKEN"), 9163465940);
  assert.ok(parseStoredTimestamp("2026-12-25 23:59:00") !== null);
  assert.ok(parseStoredTimestamp("2026-12-25T15:00:00+07:00") !== null);
});
