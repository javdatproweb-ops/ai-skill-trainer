import { config } from "dotenv";
import { handleTelegramUpdate, type TelegramUpdate } from "../src/lib/telegram/bot";

config({ path: ".env" });

async function runLocalPolling() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error(
      "Укажите TELEGRAM_BOT_TOKEN в файле .env перед запуском npm run bot:dev"
    );
    process.exit(1);
  }

  // Сбрасываем webhook на время локального long-polling запуска
  await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`);
  console.log("Kalibr AI Telegram Bot запущен локально (long polling)...");

  let offset = 0;
  while (true) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}`
      );
      const data = (await res.json()) as {
        ok?: boolean;
        result?: TelegramUpdate[];
      };

      if (data.ok && Array.isArray(data.result)) {
        for (const upd of data.result) {
          offset = upd.update_id + 1;
          await handleTelegramUpdate(upd);
        }
      }
    } catch (err) {
      console.error("Ошибка цикла polling:", err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

void runLocalPolling();
