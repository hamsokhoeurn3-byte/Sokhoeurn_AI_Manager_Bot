const TEXT: Record<string, Record<string, string>> = {
  en: {
    welcome: "Hello {name}! I'm your Team Manager Bot. Use /help to see commands.",
    help:
      "Team Manager Bot commands:\n" +
      "/start — register\n" +
      "/id — show your Telegram ID\n" +
      "/language en|km — change language\n" +
      "/members — list registered members (admin)\n" +
      "/announce message — announce to this group (admin)\n" +
      "/assign user_id | task | YYYY-MM-DD — assign a task (admin)\n" +
      "/tasks — show open tasks in this group\n" +
      "/mytasks — show your tasks\n" +
      "/done task_id — mark your task complete\n" +
      "/event YYYY-MM-DD HH:MM | title | location | description — create event (admin)\n" +
      "/events — list upcoming events\n" +
      "/rsvp event_id yes|no|maybe — respond to an event\n" +
      "/report — weekly summary (admin)\n" +
      "/ask question — optional AI Q&A (requires Gemini key)",
    registered: "You're registered. Your Telegram ID is {id}.",
    lang: "Language set to English.",
    bad_lang: "Use /language en or /language km.",
    admin: "This command is for admins only.",
    usage_assign:
      "Usage: /assign user_id | task title | YYYY-MM-DD (deadline is optional; use - to omit). The member must first send /start to the bot.",
    member_missing:
      "I can't find that registered member. Ask them to open the bot and send /start first.",
    task_created: "Task #{id} assigned to {name}.",
    task_list: "Open tasks:",
    no_tasks: "No open tasks found.",
    my_tasks: "Your open tasks:",
    task_done: "Task marked completed.",
    task_fail: "Task not found, or you are not allowed to complete it.",
    usage_done: "Usage: /done task_id",
    usage_event: "Usage: /event YYYY-MM-DD HH:MM | title | location | description",
    event_created: "Event #{id} created: {title} at {when}.",
    events: "Upcoming events:",
    no_events: "No upcoming events.",
    rsvp_ok: "Your response for event #{id} is saved: {status}.",
    rsvp_fail:
      "Could not save RSVP. Check event ID and make sure you have registered with /start.",
    usage_rsvp: "Usage: /rsvp event_id yes|no|maybe",
    announcement: "📢 Announcement from the team:\n\n{message}",
    announce_usage: "Usage: /announce your message",
    members: "Registered members:",
    no_members: "No members registered yet.",
    report:
      "Weekly report\nNew tasks: {total}\nTasks completed this week: {done}\nCurrently open tasks: {open}\nEvents created this week: {events}",
    ai_off:
      "AI Q&A is not configured. Add GEMINI_API_KEY as a Cloudflare Worker secret, or use the management commands.",
    ai_usage: "Usage: /ask your question",
    ai_error: "Sorry, the AI service could not answer right now.",
    rem_task: "⏰ Reminder: task #{id} “{title}” is due {deadline}.",
    rem_event: "⏰ Reminder: event “{title}” is coming up at {when}.",
    weekly:
      "Weekly team summary\nNew tasks: {total}\nCompleted: {done}\nStill open: {open}\nEvents created: {events}",
  },
  km: {
    welcome:
      "សួស្តី {name}! ខ្ញុំជា Team Manager Bot។ ប្រើ /help ដើម្បីមើលពាក្យបញ្ជា។",
    help:
      "ពាក្យបញ្ជា Team Manager Bot:\n" +
      "/start — ចុះឈ្មោះ\n" +
      "/id — បង្ហាញ Telegram ID\n" +
      "/language en|km — ប្តូរភាសា\n" +
      "/members — បញ្ជីសមាជិក (Admin)\n" +
      "/announce សារ — ផ្ញើសេចក្តីជូនដំណឹង (Admin)\n" +
      "/assign user_id | កិច្ចការ | YYYY-MM-DD — ចាត់តាំងកិច្ចការ (Admin)\n" +
      "/tasks — មើលកិច្ចការក្រុម\n" +
      "/mytasks — មើលកិច្ចការរបស់អ្នក\n" +
      "/done task_id — បញ្ចប់កិច្ចការ\n" +
      "/event YYYY-MM-DD HH:MM | ចំណងជើង | ទីតាំង | ព័ត៌មាន — បង្កើតកម្មវិធី (Admin)\n" +
      "/events — មើលកម្មវិធី\n" +
      "/rsvp event_id yes|no|maybe — ឆ្លើយតបកម្មវិធី\n" +
      "/report — របាយការណ៍ប្រចាំសប្តាហ៍ (Admin)\n" +
      "/ask សំណួរ — AI ស្រេចចិត្ត (ត្រូវការ Gemini key)",
    registered: "អ្នកបានចុះឈ្មោះរួចហើយ។ Telegram ID របស់អ្នកគឺ {id}។",
    lang: "បានប្តូរភាសាទៅជាភាសាខ្មែរ។",
    bad_lang: "សូមប្រើ /language en ឬ /language km។",
    admin: "ពាក្យបញ្ជានេះសម្រាប់ Admin ប៉ុណ្ណោះ។",
    usage_assign:
      "របៀបប្រើ៖ /assign user_id | ចំណងជើងកិច្ចការ | YYYY-MM-DD (អាចប្រើ - ប្រសិនបើគ្មានថ្ងៃកំណត់)។ សមាជិកត្រូវផ្ញើ /start ជាមុន។",
    member_missing:
      "រកមិនឃើញសមាជិកនេះទេ។ សូមឱ្យសមាជិកបើក bot ហើយផ្ញើ /start ជាមុន។",
    task_created: "បានចាត់តាំងកិច្ចការ #{id} ទៅ {name}។",
    task_list: "កិច្ចការដែលមិនទាន់បញ្ចប់៖",
    no_tasks: "មិនមានកិច្ចការដែលមិនទាន់បញ្ចប់ទេ។",
    my_tasks: "កិច្ចការរបស់អ្នក៖",
    task_done: "បានសម្គាល់កិច្ចការថាបានបញ្ចប់។",
    task_fail: "រកមិនឃើញកិច្ចការ ឬអ្នកមិនមានសិទ្ធិបញ្ចប់កិច្ចការនេះទេ។",
    usage_done: "របៀបប្រើ៖ /done task_id",
    usage_event:
      "របៀបប្រើ៖ /event YYYY-MM-DD HH:MM | ចំណងជើង | ទីតាំង | ព័ត៌មាន",
    event_created: "បានបង្កើតកម្មវិធី #{id}៖ {title} នៅ {when}។",
    events: "កម្មវិធីខាងមុខ៖",
    no_events: "មិនមានកម្មវិធីខាងមុខទេ។",
    rsvp_ok: "បានរក្សាទុកការឆ្លើយតបសម្រាប់កម្មវិធី #{id}៖ {status}។",
    rsvp_fail:
      "មិនអាចរក្សាទុកបានទេ។ សូមពិនិត្យ event ID និងចុះឈ្មោះដោយ /start។",
    usage_rsvp: "របៀបប្រើ៖ /rsvp event_id yes|no|maybe",
    announcement: "📢 សេចក្តីជូនដំណឹងពីក្រុម៖\n\n{message}",
    announce_usage: "របៀបប្រើ៖ /announce សាររបស់អ្នក",
    members: "សមាជិកដែលបានចុះឈ្មោះ៖",
    no_members: "មិនទាន់មានសមាជិកចុះឈ្មោះទេ។",
    report:
      "របាយការណ៍ប្រចាំសប្តាហ៍\nកិច្ចការថ្មី៖ {total}\nបានបញ្ចប់ក្នុងសប្តាហ៍នេះ៖ {done}\nកិច្ចការនៅសល់៖ {open}\nកម្មវិធីថ្មី៖ {events}",
    ai_off:
      "មិនទាន់កំណត់ AI ទេ។ បន្ថែម GEMINI_API_KEY ក្នុង Cloudflare Worker secrets ឬប្រើពាក្យបញ្ជាគ្រប់គ្រង។",
    ai_usage: "របៀបប្រើ៖ /ask សំណួររបស់អ្នក",
    ai_error: "សូមអភ័យទោស សេវា AI មិនអាចឆ្លើយបាននៅពេលនេះទេ។",
    rem_task: "⏰ រំលឹក៖ កិច្ចការ #{id} “{title}” ដល់កំណត់ {deadline}។",
    rem_event: "⏰ រំលឹក៖ កម្មវិធី “{title}” នឹងចាប់ផ្តើមនៅ {when}។",
    weekly:
      "របាយការណ៍ក្រុមប្រចាំសប្តាហ៍\nកិច្ចការថ្មី៖ {total}\nបានបញ្ចប់៖ {done}\nនៅសល់៖ {open}\nកម្មវិធីថ្មី៖ {events}",
  },
};

export function t(
  lang: string,
  key: string,
  params: Record<string, string | number> = {}
): string {
  const bucket = TEXT[lang] ?? TEXT.en;
  const template = bucket[key] ?? TEXT.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    k in params ? String(params[k]) : `{${k}}`
  );
}
