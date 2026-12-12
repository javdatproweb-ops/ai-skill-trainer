import { asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { sessionMessages, trainingSessions } from "@/db/schema";
import { resolveAdaptiveDifficulty } from "@/lib/adaptive";
import { getActorIdentity } from "@/lib/auth";
import { formatDateTimeRu } from "@/lib/utils";
import type { DashboardAnalyticsDTO } from "@/types/trainer";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode");
    const { user, guestToken } = await getActorIdentity();
    const db = getDb();

    const sessions = user
      ? await db
          .select()
          .from(trainingSessions)
          .where(eq(trainingSessions.userId, user.id))
          .orderBy(desc(trainingSessions.startedAt))
          .limit(50)
      : await db
          .select()
          .from(trainingSessions)
          .where(eq(trainingSessions.guestToken, guestToken))
          .orderBy(desc(trainingSessions.startedAt))
          .limit(50);

    const sessionIds = sessions.map((s) => s.id);
    const allMessages =
      sessionIds.length > 0
        ? await db
            .select()
            .from(sessionMessages)
            .where(inArray(sessionMessages.sessionId, sessionIds))
            .orderBy(asc(sessionMessages.createdAt))
        : [];

    const sessionMap = new Map(sessions.map((s) => [s.id, s]));

    if (mode === "mistakes") {
      const bySession = new Map<string, typeof allMessages>();
      for (const m of allMessages) {
        const arr = bySession.get(m.sessionId) ?? [];
        arr.push(m);
        bySession.set(m.sessionId, arr);
      }

      const mistakes = [];
      for (const [sid, msgs] of bySession.entries()) {
        const parent = sessionMap.get(sid);
        if (!parent) continue;
        for (let i = 0; i < msgs.length; i += 1) {
          const msg = msgs[i];
          if (msg.role === "evaluation" && msg.needsReview && msg.evaluationJson) {
            const prevUser = [...msgs.slice(0, i)]
              .reverse()
              .find((x) => x.role === "user");
            const prevQuestion = [...msgs.slice(0, i)]
              .reverse()
              .find((x) => x.role === "assistant");
            mistakes.push({
              id: msg.id,
              sessionId: sid,
              track: parent.track,
              topicTag:
                msg.topicTag ??
                parent.methodology ??
                parent.specialization ??
                "Навык",
              question: prevQuestion?.content ?? "Контекстное задание",
              userAnswer: prevUser?.content ?? "—",
              score: msg.evaluationJson.score,
              weaknesses: msg.evaluationJson.weaknesses,
              improvedExample: msg.evaluationJson.improvedExample,
              createdAt: msg.createdAt.toISOString(),
            });
          }
        }
      }

      return NextResponse.json({
        mistakes: mistakes.sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        ),
      });
    }

    const completed = sessions.filter((s) => s.status === "completed");
    const evalMessages = allMessages.filter(
      (m) => m.role === "evaluation" && m.evaluationJson
    );
    const evalScores = evalMessages.map((m) => m.evaluationJson!.score);
    const averageScore =
      evalScores.length > 0
        ? Math.round(evalScores.reduce((a, b) => a + b, 0) / evalScores.length)
        : 0;

    const mistakesPending = evalMessages.filter((m) => m.needsReview).length;
    const examsPassed = completed.filter(
      (s) => s.isExam && (s.totalScore ?? 0) >= 60
    ).length;

    const adaptiveDifficulty = await resolveAdaptiveDifficulty(
      user?.id ?? null,
      guestToken
    );

    const chronological = [...sessions]
      .filter((s) => typeof s.totalScore === "number")
      .reverse()
      .slice(-12);

    const progressSeries =
      chronological.length > 0
        ? chronological.map((s, idx) => ({
            label: `#${idx + 1} ${formatDateTimeRu(s.startedAt).split(",")[0]}`,
            score: s.totalScore ?? 0,
          }))
        : evalMessages.slice(-10).map((m, idx) => ({
            label: `Ответ #${idx + 1}`,
            score: m.evaluationJson!.score,
          }));

    const skillGroup = new Map<
      string,
      { track: "sales" | "interview"; total: number; count: number }
    >();
    for (const m of evalMessages) {
      const parent = sessionMap.get(m.sessionId);
      const tag = (
        m.topicTag ??
        parent?.methodology ??
        parent?.specialization ??
        "Практика"
      ).slice(0, 22);
      const curr = skillGroup.get(tag) ?? {
        track: parent?.track ?? "sales",
        total: 0,
        count: 0,
      };
      curr.total += m.evaluationJson!.score;
      curr.count += 1;
      skillGroup.set(tag, curr);
    }

    const skillBreakdown = Array.from(skillGroup.entries())
      .map(([skill, val]) => ({
        skill,
        track: val.track,
        averageScore: Math.round(val.total / val.count),
        attempts: val.count,
      }))
      .sort((a, b) => b.attempts - a.attempts)
      .slice(0, 7);

    const strengthsSet = new Set<string>();
    const weaknessesSet = new Set<string>();
    for (const m of [...evalMessages].reverse().slice(0, 8)) {
      m.evaluationJson?.strengths
        .slice(0, 2)
        .forEach((s) => strengthsSet.add(s));
      m.evaluationJson?.weaknesses
        .slice(0, 2)
        .forEach((w) => weaknessesSet.add(w));
    }

    const payload: DashboardAnalyticsDTO = {
      user,
      kpis: {
        completedSessions: completed.length,
        averageScore,
        streakDays: user?.streakDays ?? (sessions.length > 0 ? 1 : 0),
        adaptiveDifficulty,
        mistakesPending,
        examsPassed,
      },
      progressSeries,
      skillBreakdown,
      strengths:
        strengthsSet.size > 0
          ? Array.from(strengthsSet).slice(0, 4)
          : [
              "Запустите первую тренировку, чтобы AI сформировал матрицу ваших сильных компетенций",
            ],
      weaknesses:
        weaknessesSet.size > 0
          ? Array.from(weaknessesSet).slice(0, 4)
          : [
              "После оценки ответов ниже 70 баллов здесь появятся приоритетные зоны роста",
            ],
      recentSessions: sessions.slice(0, 6).map((s) => ({
        id: s.id,
        track: s.track,
        title:
          s.track === "sales"
            ? `Продажи · ${s.methodology ?? "Сценарий"} (${s.businessSphere ?? "B2B"})`
            : `Интервью · ${s.specialization ?? s.direction ?? "Специализация"}`,
        format: s.format,
        difficulty: s.difficulty,
        score: s.totalScore ?? averageScore,
        isExam: s.isExam,
        startedAt: s.startedAt.toISOString(),
      })),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("Analytics GET error:", err);
    return NextResponse.json(
      { error: "Не удалось загрузить аналитику" },
      { status: 500 }
    );
  }
}

const resolveMistakeSchema = z.object({
  messageId: z.string().uuid(),
});

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const parsed = resolveMistakeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Некорректный идентификатор ошибки" },
        { status: 400 }
      );
    }

    const db = getDb();
    await db
      .update(sessionMessages)
      .set({ needsReview: false, reviewedAt: new Date() })
      .where(eq(sessionMessages.id, parsed.data.messageId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Resolve mistake error:", err);
    return NextResponse.json(
      { error: "Не удалось обновить статус ошибки" },
      { status: 500 }
    );
  }
}
