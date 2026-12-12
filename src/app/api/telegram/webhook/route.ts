import { NextResponse } from "next/server";
import { handleTelegramUpdate, type TelegramUpdate } from "@/lib/telegram/bot";

export async function POST(req: Request) {
  try {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
    const url = new URL(req.url);
    const dryRun = url.searchParams.get("dryRun") === "1";

    if (
      expectedSecret &&
      headerSecret &&
      headerSecret !== expectedSecret
    ) {
      return NextResponse.json(
        { error: "Invalid webhook secret" },
        { status: 401 }
      );
    }

    const update = (await req.json()) as TelegramUpdate;
    const actions = await handleTelegramUpdate(update, { dryRun });

    return NextResponse.json({
      ok: true,
      actionsCount: actions.length,
      ...(dryRun ? { actions } : {}),
    });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json(
      { ok: false, error: "Ошибка обработки Telegram update" },
      { status: 500 }
    );
  }
}
