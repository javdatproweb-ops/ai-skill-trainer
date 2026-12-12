import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  customScenarios,
  sessionMessages,
  trainingSessions,
  users,
} from "@/db/schema";
import {
  computeNextAdaptiveDifficulty,
  difficultyToLevelNumber,
  resolveAdaptiveDifficulty,
} from "@/lib/adaptive";
import {
  evaluateTrainingAnswer,
  generateContextualHint,
  generateTrainingTask,
} from "@/lib/ai/engine";
import type {
  ClientPersonaId,
  DifficultyLevel,
  SalesMethodologyId,
} from "@/lib/methodologies";
import type { SessionMessageItem, TrainingSessionDTO } from "@/types/trainer";

export async function loadSessionDTO(
  sessionId: string
): Promise<TrainingSessionDTO | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (!row) return null;

  const msgs = await db
    .select()
    .from(sessionMessages)
    .where(eq(sessionMessages.sessionId, sessionId))
    .orderBy(asc(sessionMessages.createdAt));

  const mappedMessages: SessionMessageItem[] = msgs.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    inputMode: m.inputMode,
    quizOptions: m.quizOptionsJson ?? null,
    correctOptionId: m.correctOptionId ?? null,
    score: m.score,
    evaluation: m.evaluationJson ?? null,
    topicTag: m.topicTag,
    needsReview: m.needsReview,
    createdAt: m.createdAt.toISOString(),
  }));

  return {
    id: row.id,
    track: row.track,
    isExam: row.isExam,
    examDurationSec: row.examDurationSec,
    methodology: (row.methodology as SalesMethodologyId | null) ?? null,
    businessSphere: row.businessSphere,
    clientPersona: (row.clientPersona as ClientPersonaId | null) ?? null,
    direction: row.direction,
    specialization: row.specialization,
    difficulty: row.difficulty,
    format: row.format,
    vacancyText: row.vacancyText,
    status: row.status,
    totalScore: row.totalScore,
    questionsCount: row.questionsCount,
    currentStep: row.currentStep,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    summary: row.summaryJson ?? null,
    messages: mappedMessages,
  };
}

export interface CreateSessionInput {
  userId?: string | null;
  guestToken?: string | null;
  telegramChatId?: string | null;
  source?: "web" | "telegram";
  track: "sales" | "interview";
  isExam?: boolean;
  examDurationSec?: number;
  methodology?: string;
  businessSphere?: string;
  clientPersona?: string;
  direction?: string;
  specialization?: string;
  difficulty: DifficultyLevel | "adaptive";
  format: string;
  questionsCount?: number;
  vacancyText?: string;
  scenarioId?: string;
  resumeIntakeId?: string;
}

export async function startNewTrainingSession(
  input: CreateSessionInput
): Promise<TrainingSessionDTO> {
  const db = getDb();

  const resolvedDifficulty: DifficultyLevel =
    input.difficulty === "adaptive"
      ? await resolveAdaptiveDifficulty(
          input.userId ?? null,
          input.guestToken ?? ""
        )
      : input.difficulty;

  let customScenario: {
    title: string;
    productName: string;
    productDescription: string;
    targetAudience: string;
    customObjections: string;
  } | null = null;

  if (input.scenarioId) {
    const [sc] = await db
      .select()
      .from(customScenarios)
      .where(eq(customScenarios.id, input.scenarioId))
      .limit(1);
    if (sc) {
      customScenario = {
        title: sc.title,
        productName: sc.productName,
        productDescription: sc.productDescription,
        targetAudience: sc.targetAudience,
        customObjections: sc.customObjections,
      };
    }
  }

  const totalSteps = Math.min(8, Math.max(1, input.questionsCount ?? 3));

  const firstTask = await generateTrainingTask({
    track: input.track,
    methodology: input.methodology,
    businessSphere: input.businessSphere,
    clientPersona: input.clientPersona,
    direction: input.direction,
    specialization: input.specialization,
    difficulty: resolvedDifficulty,
    format: input.format,
    vacancyText: input.vacancyText,
    stepNumber: 1,
    totalSteps,
    customScenario,
  });

  const [createdSession] = await db
    .insert(trainingSessions)
    .values({
      userId: input.userId ?? null,
      guestToken: input.guestToken ?? null,
      telegramChatId: input.telegramChatId ?? null,
      source: input.source ?? "web",
      track: input.track,
      isExam: Boolean(input.isExam),
      examDurationSec: input.isExam ? (input.examDurationSec ?? 600) : null,
      methodology: input.methodology ?? null,
      businessSphere:
        customScenario?.productName ?? input.businessSphere ?? null,
      clientPersona: input.clientPersona ?? null,
      direction: input.direction ?? null,
      specialization: input.specialization ?? null,
      difficulty: resolvedDifficulty,
      format: input.format,
      vacancyText: input.vacancyText ?? null,
      scenarioId: input.scenarioId ?? null,
      resumeIntakeId: input.resumeIntakeId ?? null,
      status: "active",
      questionsCount: totalSteps,
      currentStep: 1,
    })
    .returning();

  await db.insert(sessionMessages).values({
    sessionId: createdSession.id,
    role: "assistant",
    content: firstTask.question,
    inputMode: firstTask.quizOptions ? "quiz" : "text",
    quizOptionsJson: firstTask.quizOptions ?? null,
    correctOptionId: firstTask.correctOptionId ?? null,
    topicTag: firstTask.topicTag,
  });

  const dto = await loadSessionDTO(createdSession.id);
  if (!dto) {
    throw new Error("Не удалось загрузить созданную сессию");
  }
  return dto;
}

export async function finalizeTrainingSession(
  sessionId: string
): Promise<TrainingSessionDTO> {
  const db = getDb();
  const current = await loadSessionDTO(sessionId);
  if (!current) {
    throw new Error("Сессия не найдена");
  }
  if (current.status === "completed") {
    return current;
  }

  const evalMsgs = current.messages.filter(
    (m) => m.role === "evaluation" && m.evaluation
  );
  const scores = evalMsgs.map((m) => m.evaluation!.score);
  const avgScore =
    scores.length > 0
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;

  const strengthsSet = new Set<string>();
  const growthSet = new Set<string>();
  for (const m of evalMsgs) {
    m.evaluation?.strengths.slice(0, 2).forEach((s) => strengthsSet.add(s));
    m.evaluation?.weaknesses.slice(0, 2).forEach((w) => growthSet.add(w));
  }

  const nextDiff = computeNextAdaptiveDifficulty(
    scores.length > 0 ? scores : [50],
    current.difficulty
  );

  const summary = {
    averageScore: avgScore,
    keyStrengths:
      strengthsSet.size > 0
        ? Array.from(strengthsSet).slice(0, 4)
        : ["Сессия завершена"],
    growthZones:
      growthSet.size > 0
        ? Array.from(growthSet).slice(0, 4)
        : ["Продолжайте практику на следующем уровне сложности"],
    nextDifficulty: nextDiff,
    verdict:
      avgScore >= 80
        ? "Отличный результат! Адаптивная сложность повышена для дальнейшего роста."
        : avgScore >= 60
          ? "Достойный рабочий уровень. Закрепите зоны роста в разделе работы над ошибками."
          : "Рекомендуется повторить теорию в Базе знаний и отработать ошибки.",
  };

  await db
    .update(trainingSessions)
    .set({
      status: "completed",
      totalScore: avgScore,
      summaryJson: summary,
      completedAt: new Date(),
    })
    .where(eq(trainingSessions.id, sessionId));

  // Обновляем адаптивный уровень пользователя и серию дней
  const [rawRow] = await db
    .select({ userId: trainingSessions.userId })
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (rawRow?.userId && scores.length > 0) {
    const [u] = await db
      .select()
      .from(users)
      .where(eq(users.id, rawRow.userId))
      .limit(1);
    if (u) {
      const now = new Date();
      let nextStreak = u.streakDays || 1;
      if (u.lastPracticeAt) {
        const diffHours =
          (now.getTime() - u.lastPracticeAt.getTime()) / (1000 * 60 * 60);
        if (diffHours >= 20 && diffHours <= 48) {
          nextStreak += 1;
        } else if (diffHours > 48) {
          nextStreak = 1;
        }
      }
      await db
        .update(users)
        .set({
          adaptiveLevel: difficultyToLevelNumber(nextDiff),
          streakDays: nextStreak,
          lastPracticeAt: now,
        })
        .where(eq(users.id, u.id));
    }
  }

  const updated = await loadSessionDTO(sessionId);
  return updated!;
}

export async function submitSessionAnswer(params: {
  sessionId: string;
  answer: string;
  selectedOption?: "A" | "B" | "C" | "D" | null;
  inputMode?: "text" | "voice" | "quiz";
}): Promise<TrainingSessionDTO> {
  const db = getDb();
  const session = await loadSessionDTO(params.sessionId);
  if (!session) {
    throw new Error("Сессия не найдена");
  }
  if (session.status === "completed") {
    return session;
  }

  // Если время экзамена истекло — фиксируем завершение
  if (session.isExam && session.examDurationSec) {
    const elapsedSec =
      (Date.now() - new Date(session.startedAt).getTime()) / 1000;
    if (elapsedSec > session.examDurationSec + 5) {
      return finalizeTrainingSession(session.id);
    }
  }

  const lastAssistant = [...session.messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const currentQuestion = lastAssistant?.content ?? "Контекстный вопрос";
  const currentTopicTag =
    lastAssistant?.topicTag ??
    session.methodology ??
    session.specialization ??
    "Практика";

  await db.insert(sessionMessages).values({
    sessionId: session.id,
    role: "user",
    content: params.answer,
    inputMode: params.inputMode ?? "text",
    topicTag: currentTopicTag,
  });

  const hasMoreSteps = session.currentStep < session.questionsCount;

  const evaluation = await evaluateTrainingAnswer({
    track: session.track,
    methodology: session.methodology,
    businessSphere: session.businessSphere,
    clientPersona: session.clientPersona,
    specialization: session.specialization,
    difficulty: session.difficulty,
    format: session.format,
    vacancyText: session.vacancyText,
    question: currentQuestion,
    userAnswer: params.answer,
    selectedOption: params.selectedOption,
    correctOptionId: lastAssistant?.correctOptionId,
    hasMoreSteps,
    conversationHistory: session.messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  });

  await db.insert(sessionMessages).values({
    sessionId: session.id,
    role: "evaluation",
    content: evaluation.verdict,
    score: evaluation.score,
    evaluationJson: evaluation,
    topicTag: currentTopicTag,
    needsReview: evaluation.score < 70,
  });

  if (!hasMoreSteps) {
    return finalizeTrainingSession(session.id);
  }

  const nextStep = session.currentStep + 1;
  await db
    .update(trainingSessions)
    .set({ currentStep: nextStep })
    .where(eq(trainingSessions.id, session.id));

  // Для теста или баг-ханта генерируем полноценное следующее задание, а для диалога используем уточняющий вопрос в контексте
  if (
    session.format === "quiz_mcq" ||
    session.format === "bug_hunt" ||
    !evaluation.followUpQuestion
  ) {
    const nextTask = await generateTrainingTask({
      track: session.track,
      methodology: session.methodology,
      businessSphere: session.businessSphere,
      clientPersona: session.clientPersona,
      direction: session.direction,
      specialization: session.specialization,
      difficulty: session.difficulty,
      format: session.format,
      vacancyText: session.vacancyText,
      stepNumber: nextStep,
      totalSteps: session.questionsCount,
      conversationHistory: [
        ...session.messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: params.answer },
      ],
    });
    await db.insert(sessionMessages).values({
      sessionId: session.id,
      role: "assistant",
      content: nextTask.question,
      inputMode: nextTask.quizOptions ? "quiz" : "text",
      quizOptionsJson: nextTask.quizOptions ?? null,
      correctOptionId: nextTask.correctOptionId ?? null,
      topicTag: nextTask.topicTag,
    });
  } else {
    await db.insert(sessionMessages).values({
      sessionId: session.id,
      role: "assistant",
      content: `Раунд ${nextStep}/${session.questionsCount} · Уточнение в контексте диалога:\n\n${evaluation.followUpQuestion}`,
      inputMode: "text",
      topicTag: currentTopicTag,
    });
  }

  const refreshed = await loadSessionDTO(session.id);
  return refreshed!;
}

export async function addSessionHint(
  sessionId: string
): Promise<TrainingSessionDTO> {
  const db = getDb();
  const session = await loadSessionDTO(sessionId);
  if (!session) {
    throw new Error("Сессия не найдена");
  }
  if (session.isExam) {
    throw new Error("EXAM_NO_HINTS");
  }

  const lastQuestion =
    [...session.messages].reverse().find((m) => m.role === "assistant")
      ?.content ?? "";

  const hintText = await generateContextualHint({
    track: session.track,
    methodology: session.methodology,
    specialization: session.specialization,
    question: lastQuestion,
  });

  await db.insert(sessionMessages).values({
    sessionId: session.id,
    role: "hint",
    content: hintText,
    inputMode: "text",
    topicTag: session.methodology ?? session.specialization ?? "Подсказка",
  });

  const refreshed = await loadSessionDTO(sessionId);
  return refreshed!;
}

export async function listActorSessions(params: {
  userId: string | null;
  guestToken: string;
  limit?: number;
}): Promise<TrainingSessionDTO[]> {
  const db = getDb();
  const rows = params.userId
    ? await db
        .select({ id: trainingSessions.id })
        .from(trainingSessions)
        .where(eq(trainingSessions.userId, params.userId))
        .orderBy(desc(trainingSessions.startedAt))
        .limit(params.limit ?? 20)
    : await db
        .select({ id: trainingSessions.id })
        .from(trainingSessions)
        .where(eq(trainingSessions.guestToken, params.guestToken))
        .orderBy(desc(trainingSessions.startedAt))
        .limit(params.limit ?? 20);

  const results: TrainingSessionDTO[] = [];
  for (const r of rows) {
    const dto = await loadSessionDTO(r.id);
    if (dto) results.push(dto);
  }
  return results;
}
