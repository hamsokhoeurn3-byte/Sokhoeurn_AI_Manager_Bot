export async function sendMessage(
  botToken: string,
  chatId: number,
  text: string,
  replyToMessageId?: number
): Promise<boolean> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: text.slice(0, 4000),
  };
  if (replyToMessageId !== undefined) {
    body.reply_to_message_id = replyToMessageId;
  }
  const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return resp.ok;
}

export async function sendTyping(
  botToken: string,
  chatId: number
): Promise<void> {
  await fetch(`https://api.telegram.org/bot${botToken}/sendChatAction`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, action: "typing" }),
  }).catch(() => {});
}
