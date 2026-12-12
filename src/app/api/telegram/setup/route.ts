import { NextResponse } from "next/server";

export async function GET() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() ||
    "kalibr_skill_trainer_bot";

  if (!token) {
    return NextResponse.json({
      configured: false,
      botUsername,
      webhookUrl: null,
    });
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getWebhookInfo`,
      { cache: "no-store" }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      result?: { url?: string; pending_update_count?: number };
    };
    return NextResponse.json({
      configured: true,
      botUsername,
      webhookUrl: data.result?.url || null,
      pendingUpdateCount: data.result?.pending_update_count ?? 0,
    });
  } catch {
    return NextResponse.json({
      configured: true,
      botUsername,
      webhookUrl: null,
    });
  }
}

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Задайте TELEGRAM_BOT_TOKEN в переменных окружения (.env или Vercel Environment Variables)",
      },
      { status: 400 }
    );
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
  const webhookUrl = `${origin.replace(/\/$/, "")}/api/telegram/webhook`;
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        ...(secretToken ? { secret_token: secretToken } : {}),
      }),
    });
    const data = (await res.json()) as { ok?: boolean; description?: string };
    if (!data.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: data.description ?? "Telegram отклонил URL вебхука (нужен HTTPS)",
        },
        { status: 400 }
      );
    }
    return NextResponse.json({
      ok: true,
      webhookUrl,
      message: `Webhook успешно установлен на ${webhookUrl}`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Сбой обращения к api.telegram.org" },
      { status: 502 }
    );
  }
}
