import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { trainingSessions, users } from "@/db/schema";
import type { UserProfile } from "@/types/trainer";

const SESSION_COOKIE = "kalibr_session";
const GUEST_COOKIE = "kalibr_guest";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "kalibr_default_dev_jwt_secret_32chars_min";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function setAuthCookie(userId: string): Promise<void> {
  const token = await createSessionToken(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  // Если до входа были гостевые тренировки — привязываем их к пользователю
  const guestToken = store.get(GUEST_COOKIE)?.value;
  if (guestToken) {
    try {
      const db = getDb();
      await db
        .update(trainingSessions)
        .set({ userId })
        .where(eq(trainingSessions.guestToken, guestToken));
    } catch {
      // Не блокируем вход при ошибке слияния гостевых сессий
    }
  }
}

export async function clearAuthCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = payload.sub;
    if (!userId) return null;

    const db = getDb();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      preferredTrack: row.preferredTrack,
      adaptiveLevel: row.adaptiveLevel,
      streakDays: row.streakDays,
      telegramChatId: row.telegramChatId,
    };
  } catch {
    return null;
  }
}

export async function getActorIdentity(): Promise<{
  user: UserProfile | null;
  guestToken: string;
}> {
  const user = await getCurrentUser();
  const store = await cookies();
  let guestToken = store.get(GUEST_COOKIE)?.value ?? "";
  if (!guestToken) {
    guestToken = crypto.randomUUID();
    try {
      store.set(GUEST_COOKIE, guestToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    } catch {
      // В Server Components без мутации cookies просто возвращаем сгенерированный токен
    }
  }
  return { user, guestToken };
}
