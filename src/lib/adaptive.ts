import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { trainingSessions, users } from "@/db/schema";
import type { DifficultyLevel } from "./methodologies";

export function levelNumberToDifficulty(level: number): DifficultyLevel {
  if (level <= 1) return "junior";
  if (level === 2) return "middle";
  return "senior";
}

export function difficultyToLevelNumber(diff: DifficultyLevel): number {
  if (diff === "junior") return 1;
  if (diff === "middle") return 2;
  return 3;
}

export function computeNextAdaptiveDifficulty(
  recentScores: number[],
  current: DifficultyLevel
): DifficultyLevel {
  if (recentScores.length === 0) return current;
  const avg =
    recentScores.reduce((acc, s) => acc + s, 0) / recentScores.length;
  if (avg >= 80) {
    return current === "junior" ? "middle" : "senior";
  }
  if (avg < 55) {
    return current === "senior" ? "middle" : "junior";
  }
  return current;
}

export async function resolveAdaptiveDifficulty(
  userId: string | null,
  guestToken: string
): Promise<DifficultyLevel> {
  const db = getDb();
  if (userId) {
    const [u] = await db
      .select({ adaptiveLevel: users.adaptiveLevel })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const base = levelNumberToDifficulty(u?.adaptiveLevel ?? 2);

    const recent = await db
      .select({ totalScore: trainingSessions.totalScore })
      .from(trainingSessions)
      .where(eq(trainingSessions.userId, userId))
      .orderBy(desc(trainingSessions.startedAt))
      .limit(4);

    const scores = recent
      .map((r) => r.totalScore)
      .filter((s): s is number => typeof s === "number");
    return computeNextAdaptiveDifficulty(scores, base);
  }

  if (guestToken) {
    const recent = await db
      .select({ totalScore: trainingSessions.totalScore })
      .from(trainingSessions)
      .where(eq(trainingSessions.guestToken, guestToken))
      .orderBy(desc(trainingSessions.startedAt))
      .limit(4);
    const scores = recent
      .map((r) => r.totalScore)
      .filter((s): s is number => typeof s === "number");
    return computeNextAdaptiveDifficulty(scores, "middle");
  }

  return "middle";
}
