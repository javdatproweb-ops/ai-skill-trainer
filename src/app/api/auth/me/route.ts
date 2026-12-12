import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

const patchProfileSchema = z.object({
  name: z.string().trim().min(2).optional(),
  preferredTrack: z.enum(["sales", "interview"]).optional(),
  adaptiveLevel: z.number().int().min(1).max(3).optional(),
  telegramChatId: z.string().trim().nullable().optional(),
});

export async function PATCH(req: Request) {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = patchProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Некорректные параметры профиля" },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
      ...(parsed.data.preferredTrack
        ? { preferredTrack: parsed.data.preferredTrack }
        : {}),
      ...(parsed.data.adaptiveLevel
        ? { adaptiveLevel: parsed.data.adaptiveLevel }
        : {}),
      ...(parsed.data.telegramChatId !== undefined
        ? { telegramChatId: parsed.data.telegramChatId || null }
        : {}),
    })
    .where(eq(users.id, current.id))
    .returning();

  return NextResponse.json({
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      preferredTrack: updated.preferredTrack,
      adaptiveLevel: updated.adaptiveLevel,
      streakDays: updated.streakDays,
      telegramChatId: updated.telegramChatId,
    },
  });
}
