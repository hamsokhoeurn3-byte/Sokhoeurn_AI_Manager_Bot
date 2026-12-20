# Deploying Sokhoeurn AI Manager Bot to Cloudflare Workers (Free Tier)

This folder (`cloudflare/`) contains a lightweight TypeScript Cloudflare Worker + D1 + Cron Triggers version of the bot that runs **24/7 for \$0/month (no credit card required)**.

## 1. Install dependencies

```bash
cd cloudflare
npm install
```

## 2. Create the D1 database & apply schema

```bash
npx wrangler d1 create sokhoeurn-ai-manager-db
```

Copy the returned `database_id` into `cloudflare/wrangler.toml`, then apply the migration:

```bash
npm run db:migrate:remote
```

## 3. Set Cloudflare Worker secrets

Never commit secrets to GitHub. Set them via Wrangler (or the Cloudflare Dashboard):

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put ADMIN_IDS
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

- `ADMIN_IDS`: comma-separated numeric Telegram IDs (e.g. `1267196279`).
- `TELEGRAM_WEBHOOK_SECRET`: any random secret string (e.g. 32 hex chars) used to verify Telegram webhook calls.

## 4. Deploy the Worker

```bash
npm run deploy
```

Note the deployed Worker URL, e.g.:
`https://sokhoeurn-ai-manager-bot.<your-subdomain>.workers.dev`

Verify health:
`GET https://sokhoeurn-ai-manager-bot.<your-subdomain>.workers.dev/health`

## 5. Register the Telegram Webhook

Run once (replacing `<BOT_TOKEN>`, `<WORKER_URL>`, and `<TELEGRAM_WEBHOOK_SECRET>`):

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "<WORKER_URL>/webhook",
    "secret_token": "<TELEGRAM_WEBHOOK_SECRET>"
  }'
```

> **Important:** Once the webhook is registered, close `run.bat` on your Windows PC. The bot now runs 24/7 on Cloudflare even when your PC is off.
