import { handleUpdate } from "./commands.ts";
import { runReminderChecks, runWeeklyReport } from "./reminders.ts";
import type { Env, TelegramUpdate } from "./types.ts";

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return Response.json({
        ok: true,
        service: "sokhoeurn-ai-manager-bot",
        runtime: "cloudflare-workers",
      });
    }

    if (request.method !== "POST" || (url.pathname !== "/" && url.pathname !== "/webhook")) {
      return new Response("Not Found", { status: 404 });
    }

    const expectedSecret = (env.TELEGRAM_WEBHOOK_SECRET ?? "").trim();
    if (expectedSecret) {
      const provided = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (provided !== expectedSecret) {
        return new Response("Unauthorized", { status: 401 });
      }
    }

    let update: TelegramUpdate;
    try {
      update = (await request.json()) as TelegramUpdate;
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    ctx.waitUntil(
      handleUpdate(update, env).catch((err) => {
        console.error("Failed handling Telegram update:", err);
      })
    );

    return new Response("OK", { status: 200 });
  },

  async scheduled(
    controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    if (controller.cron === "0 11 * * SUN") {
      ctx.waitUntil(runWeeklyReport(env));
    } else {
      ctx.waitUntil(runReminderChecks(env));
    }
  },
};
