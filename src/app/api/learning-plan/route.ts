import { desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { learningPlans, sessionMessages, trainingSessions } from "@/db/schema";
import { resolveAdaptiveDifficulty } from "@/lib/adaptive";
import { generatePersonalizedLearningPlan } from "@/lib/ai/engine";
import { getActorIdentity } from "@/lib/auth";
import type { LearningPlanDTO } from "@/types/trainer";

function mapPlanRow(row: typeof learningPlans.$inferSelect): LearningPlanDTO {
  return {
    id: row.id,
    title: row.title,
    goalSummary: row.goalSummary,
    focusSkills: row.focusSkills,
    modules: row.modulesJson,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function GET() {
  try {
    const { user, guestToken } = await getActorIdentity();
    const db = getDb();

    const rows = user
      ? await db
          .select()
          .from(learningPlans)
          .where(eq(learningPlans.userId, user.id))
          .orderBy(desc(learningPlans.updatedAt))
          .limit(1)
      : await db
          .select()
          .from(learningPlans)
          .where(eq(learningPlans.guestToken, guestToken))
          .orderBy(desc(learningPlans.updatedAt))
          .limit(1);

    return NextResponse.json({ plan: rows[0] ? mapPlanRow(rows[0]) : null });
  } catch (err) {
    console.error("Get plan error:", err);
    return NextResponse.json({ plan: null });
  }
}

const createPlanSchema = z.object({
  goal: z
    .string()
    .trim()
    .min(5, "Опишите цель обучения (минимум 5 символов)"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Укажите цель" },
        { status: 400 }
      );
    }

    const { user, guestToken } = await getActorIdentity();
    const db = getDb();

    const userSessions = user
      ? await db
          .select({ id: trainingSessions.id })
          .from(trainingSessions)
          .where(eq(trainingSessions.userId, user.id))
          .limit(25)
      : await db
          .select({ id: trainingSessions.id })
          .from(trainingSessions)
          .where(eq(trainingSessions.guestToken, guestToken))
          .limit(25);

    const sessionIds = userSessions.map((s) => s.id);
    const weakTopicsSet = new Set<string>();
    if (sessionIds.length > 0) {
      const msgs = await db
        .select()
        .from(sessionMessages)
        .where(inArray(sessionMessages.sessionId, sessionIds));
      for (const m of msgs) {
        if (m.needsReview && m.topicTag) {
          weakTopicsSet.add(m.topicTag);
        }
      }
    }

    const adaptiveDifficulty = await resolveAdaptiveDifficulty(
      user?.id ?? null,
      guestToken
    );

    const generated = await generatePersonalizedLearningPlan({
      goal: parsed.data.goal,
      weakTopics: Array.from(weakTopicsSet),
      preferredTrack: user?.preferredTrack ?? "sales",
      adaptiveDifficulty,
    });

    const [created] = await db
      .insert(learningPlans)
      .values({
        userId: user?.id ?? null,
        guestToken,
        title: generated.title,
        goalSummary: generated.goalSummary,
        focusSkills: generated.focusSkills,
        modulesJson: generated.modules,
      })
      .returning();

    return NextResponse.json({ plan: mapPlanRow(created) }, { status: 201 });
  } catch (err) {
    console.error("Create plan error:", err);
    return NextResponse.json(
      { error: "Не удалось сгенерировать персональный план" },
      { status: 500 }
    );
  }
}

const patchPlanSchema = z.object({
  planId: z.string().uuid(),
  moduleId: z.string().min(1),
  completed: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = patchPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Некорректные данные обновления плана" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [existing] = await db
      .select()
      .from(learningPlans)
      .where(eq(learningPlans.id, parsed.data.planId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "План не найден" }, { status: 404 });
    }

    const updatedModules = existing.modulesJson.map((m) =>
      m.id === parsed.data.moduleId
        ? { ...m, completed: parsed.data.completed }
        : m
    );

    const [saved] = await db
      .update(learningPlans)
      .set({ modulesJson: updatedModules, updatedAt: new Date() })
      .where(eq(learningPlans.id, existing.id))
      .returning();

    return NextResponse.json({ plan: mapPlanRow(saved) });
  } catch (err) {
    console.error("Patch plan error:", err);
    return NextResponse.json(
      { error: "Ошибка сохранения прогресса по модулю" },
      { status: 500 }
    );
  }
}
