import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { resumeIntakes } from "@/db/schema";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function generateShortCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let code = "";
  const bytes = crypto.getRandomValues(new Uint8Array(7));
  for (let i = 0; i < bytes.length; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

function resolveBaseUrls(req: Request) {
  const reqOrigin = new URL(req.url).origin;
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const baseUrl = (
    configured && !configured.includes("localhost") ? configured : reqOrigin
  ).replace(/\/$/, "");
  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() ||
    "kalibr_skill_trainer_bot";
  return { baseUrl, botUsername };
}

const intakeSchema = z.object({
  position: z.string().trim().min(2, "Укажите должность (position)"),
  matchPercentage: z.coerce.number().int().min(0).max(100),
  missingSkills: z.union([
    z.array(z.string().trim().min(1)).min(1),
    z
      .string()
      .trim()
      .min(1)
      .transform((s) =>
        s
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      ),
  ]),
  vacancyDescription: z
    .string()
    .trim()
    .min(5, "Передайте описание вакансии (vacancyDescription)"),
  candidateName: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const requiredApiKey = process.env.EXTERNAL_API_KEY?.trim();
    if (requiredApiKey) {
      const provided =
        req.headers.get("x-api-key") ||
        req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
      if (provided !== requiredApiKey) {
        return NextResponse.json(
          { ok: false, error: "Неверный API-ключ внешней интеграции" },
          { status: 401, headers: CORS_HEADERS }
        );
      }
    }

    const body = await req.json();
    const parsed = intakeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            "Некорректный формат входных данных резюме",
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const db = getDb();
    const shortCode = generateShortCode();
    const skillsArray = Array.isArray(parsed.data.missingSkills)
      ? parsed.data.missingSkills
      : [String(parsed.data.missingSkills)];

    const [created] = await db
      .insert(resumeIntakes)
      .values({
        shortCode,
        candidateName: parsed.data.candidateName ?? null,
        position: parsed.data.position,
        matchPercentage: parsed.data.matchPercentage,
        missingSkills: skillsArray,
        vacancyDescription: parsed.data.vacancyDescription,
      })
      .returning();

    const { baseUrl, botUsername } = resolveBaseUrls(req);
    const webTrainerUrl = `${baseUrl}/r/${created.shortCode}`;
    const telegramBotUrl = `https://t.me/${botUsername}?start=r_${created.shortCode}`;

    return NextResponse.json(
      {
        ok: true,
        shortCode: created.shortCode,
        position: created.position,
        matchPercentage: created.matchPercentage,
        missingSkills: created.missingSkills,
        webUrl: webTrainerUrl,
        telegramUrl: telegramBotUrl,
        links: {
          webTrainerUrl,
          telegramBotUrl,
        },
      },
      { status: 201, headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("Resume intake POST error:", err);
    return NextResponse.json(
      { ok: false, error: "Ошибка сохранения данных из конструктора резюме" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code")?.trim();
    if (!code) {
      return NextResponse.json(
        {
          ok: true,
          endpoint: "POST /api/v1/external/resume-intake",
          expectedFields: [
            "position",
            "matchPercentage",
            "missingSkills",
            "vacancyDescription",
            "candidateName (optional)",
          ],
        },
        { headers: CORS_HEADERS }
      );
    }

    const db = getDb();
    const [found] = await db
      .select()
      .from(resumeIntakes)
      .where(eq(resumeIntakes.shortCode, code))
      .limit(1);

    if (!found) {
      return NextResponse.json(
        { ok: false, error: "Короткая ссылка не найдена" },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const { botUsername } = resolveBaseUrls(req);
    return NextResponse.json(
      {
        ok: true,
        intake: {
          id: found.id,
          shortCode: found.shortCode,
          candidateName: found.candidateName,
          position: found.position,
          matchPercentage: found.matchPercentage,
          missingSkills: found.missingSkills,
          vacancyDescription: found.vacancyDescription,
          telegramBotUrl: `https://t.me/${botUsername}?start=r_${found.shortCode}`,
        },
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("Resume intake GET error:", err);
    return NextResponse.json(
      { ok: false, error: "Ошибка чтения данных резюме" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
