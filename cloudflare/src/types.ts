export interface Env {
  DB: D1Database;
  BOT_TOKEN: string;
  ADMIN_IDS?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  TIMEZONE?: string;
  DEFAULT_LANGUAGE?: string;
  BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
}

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
  reply_to_message?: {
    from?: TelegramUser;
    text?: string;
  };
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

export interface MemberRow {
  user_id: number;
  username: string | null;
  full_name: string;
  language: string;
  joined_at: string;
  active: number;
}

export interface TaskRow {
  id: number;
  title: string;
  description: string;
  assigned_to: number;
  created_by: number;
  chat_id: number;
  deadline: string | null;
  status: string;
  created_at: string;
  completed_at: string | null;
  full_name?: string;
  username?: string | null;
  language?: string;
}

export interface EventRow {
  id: number;
  title: string;
  description: string;
  event_at: string;
  location: string;
  created_by: number;
  chat_id: number;
  created_at: string;
}

export interface RsvpRow {
  status: string;
  full_name: string;
}
