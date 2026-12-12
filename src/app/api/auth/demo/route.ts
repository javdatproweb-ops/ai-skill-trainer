import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, setAuthCookie } from "@/lib/auth";

const DEMO_EMAIL = "demo@kalibr-ai.app";

export async function POST() {
  try {
    const db = getDb();
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_EMAIL))
      .limit(1);

    let demoUser = existing[0];
    if (!demoUser) {
      const passwordHash = await hashPassword("KalibrDemo2026!");
      const [created] = await db
        .insert(users)
        .values({
          name: "Демо Практик",
          email: DEMO_EMAIL,
          passwordHash,
          preferredTrack: "sales",
          adaptiveLevel: 2,
          streakDays: 3,
          lastPracticeAt: new Date(),
        })
        .returning();
      demoUser = created;
    }

    await setAuthCookie(demoUser.id);
    return NextResponse.json({
      user: {
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        preferredTrack: demoUser.preferredTrack,
        adaptiveLevel: demoUser.adaptiveLevel,
        streakDays: demoUser.streakDays,
      },
    });
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json(
      { error: "Не удалось создать демо-профиль" },
      { status: 500 }
    );
  }
}
