import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, setAuthCookie } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя (минимум 2 символа)"),
  email: z.string().trim().email("Некорректный формат email"),
  password: z.string().min(6, "Пароль должен быть не короче 6 символов"),
  preferredTrack: z.enum(["sales", "interview"]).optional().default("sales"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Ошибка валидации" },
        { status: 400 }
      );
    }

    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже зарегистрирован" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email: normalizedEmail,
        passwordHash,
        preferredTrack: parsed.data.preferredTrack,
        adaptiveLevel: 2,
        streakDays: 1,
        lastPracticeAt: new Date(),
      })
      .returning();

    await setAuthCookie(created.id);

    return NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          preferredTrack: created.preferredTrack,
          adaptiveLevel: created.adaptiveLevel,
          streakDays: created.streakDays,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Не удалось зарегистрировать пользователя" },
      { status: 500 }
    );
  }
}
