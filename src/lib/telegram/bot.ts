import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  resumeIntakes,
  sessionMessages,
  telegramSessions,
  trainingSessions,
  type TelegramDraftConfig,
} from "@/db/schema";
import { generateTrainingTask } from "@/lib/ai/engine";
import { SALES_METHODOLOGIES } from "@/lib/methodologies";
import {
  addSessionHint,
  finalizeTrainingSession,
  loadSessionDTO,
  startNewTrainingSession,
  submitSessionAnswer,
} from "@/lib/sessions-service";

export interface InlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number | string };
    from?: { id: number; first_name?: string; username?: string };
    text?: string;
    voice?: { file_id: string; duration?: number };
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string };
    message?: {
      message_id: number;
      chat: { id: number | string };
    };
    data?: string;
  };
}

export interface TelegramOutboxAction {
  method: "sendMessage" | "answerCallbackQuery";
  payload: Record<string, unknown>;
}

const INTERVIEW_QUICK_SKILLS = [
  { key: "fe", label: "Frontend (React / Next.js)" },
  { key: "be", label: "Backend (Node.js / Postgres)" },
  { key: "pm", label: "Product Management" },
  { key: "sa", label: "System & Data Analytics" },
  { key: "qa", label: "QA Automation (Playwright)" },
  { key: "quiz", label: "Блиц-тест (A/B/C/D)" },
];

function homeKeyboard(): InlineButton[][] {
  return [
    [{ text: "📈 Продажи и маркетинг (12 методик)", callback_data: "track:sales" }],
    [{ text: "💼 Подготовка к собеседованиям", callback_data: "track:interview" }],
    [{ text: "✍️ Своя тема или текст вакансии", callback_data: "custom:topic" }],
  ];
}

function salesMethodsKeyboard(): InlineButton[][] {
  const rows: InlineButton[][] = [];
  for (let i = 0; i < SALES_METHODOLOGIES.length; i += 3) {
    rows.push(
      SALES_METHODOLOGIES.slice(i, i + 3).map((m) => ({
        text: m.id,
        callback_data: `m:${m.id}`,
      }))
    );
  }
  rows.push([{ text: "⬅️ В главное меню", callback_data: "menu:home" }]);
  return rows;
}

function interviewSkillsKeyboard(): InlineButton[][] {
  const rows: InlineButton[][] = INTERVIEW_QUICK_SKILLS.map((s) => [
    { text: s.label, callback_data: `isk:${s.key}` },
  ]);
  rows.push([{ text: "✍️ Ввести свой навык", callback_data: "custom:topic" }]);
  rows.push([{ text: "⬅️ В главное меню", callback_data: "menu:home" }]);
  return rows;
}

function activeSessionKeyboard(
  quizOptions?: Array<{ id: "A" | "B" | "C" | "D"; text: string }> | null
): InlineButton[][] {
  const rows: InlineButton[][] = [];
  if (quizOptions && quizOptions.length === 4) {
    rows.push(
      quizOptions.map((o) => ({
        text: `Вариант ${o.id}`,
        callback_data: `q:${o.id}`,
      }))
    );
  }
  rows.push([
    { text: "💡 Подсказка", callback_data: "act:hint" },
    { text: "⏭ Следующий вопрос", callback_data: "act:next" },
  ]);
  rows.push([
    { text: "🎯 Выбрать другой навык", callback_data: "act:skills" },
    { text: "🏁 Завершить с итогами", callback_data: "act:finish" },
  ]);
  return rows;
}

async function ensureTelegramState(chatId: string) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(telegramSessions)
    .where(eq(telegramSessions.chatId, chatId))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(telegramSessions)
    .values({
      chatId,
      menuState: "home",
      draftConfigJson: {},
    })
    .returning();
  return created;
}

async function updateTelegramState(
  chatId: string,
  patch: {
    menuState?: string;
    draftConfigJson?: TelegramDraftConfig;
    activeSessionId?: string | null;
  }
) {
  const db = getDb();
  await db
    .update(telegramSessions)
    .set({
      ...(patch.menuState !== undefined ? { menuState: patch.menuState } : {}),
      ...(patch.draftConfigJson !== undefined
        ? { draftConfigJson: patch.draftConfigJson }
        : {}),
      ...(patch.activeSessionId !== undefined
        ? { activeSessionId: patch.activeSessionId }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(telegramSessions.chatId, chatId));
}

async function dispatchTelegramActions(
  actions: TelegramOutboxAction[],
  dryRun?: boolean
) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token || dryRun) return;

  for (const act of actions) {
    try {
      await fetch(`https://api.telegram.org/bot${token}/${act.method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(act.payload),
      });
    } catch (err) {
      console.error(`Telegram API ${act.method} error:`, err);
    }
  }
}

export async function handleTelegramUpdate(
  update: TelegramUpdate,
  options?: { dryRun?: boolean }
): Promise<TelegramOutboxAction[]> {
  const outbox: TelegramOutboxAction[] = [];
  const db = getDb();

  const sendMsg = (
    chatId: string,
    text: string,
    keyboard: InlineButton[][]
  ) => {
    outbox.push({
      method: "sendMessage",
      payload: {
        chat_id: chatId,
        text: text.slice(0, 3950),
        reply_markup: { inline_keyboard: keyboard },
      },
    });
  };

  // 1. Обработка нажатий на интерактивные кнопки (callback_query)
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat.id ?? cq.from.id);
    const data = cq.data ?? "menu:home";
    const state = await ensureTelegramState(chatId);

    outbox.push({
      method: "answerCallbackQuery",
      payload: { callback_query_id: cq.id },
    });

    if (data === "menu:home") {
      await updateTelegramState(chatId, {
        menuState: "home",
        draftConfigJson: {},
      });
      sendMsg(
        chatId,
        "Kalibr AI — интерактивный тренажёр навыков.\nВыберите направление тренировки кнопками ниже:",
        homeKeyboard()
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    if (data === "track:sales" || data === "act:skills") {
      await updateTelegramState(chatId, {
        menuState: "pick_sales_method",
        draftConfigJson: { track: "sales" },
      });
      sendMsg(
        chatId,
        "Выберите одну из 12 методик продаж и копирайтинга для старта практики:",
        salesMethodsKeyboard()
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    if (data === "track:interview") {
      await updateTelegramState(chatId, {
        menuState: "pick_interview_skill",
        draftConfigJson: { track: "interview" },
      });
      sendMsg(
        chatId,
        "Выберите специализацию или формат собеседования:",
        interviewSkillsKeyboard()
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    if (data === "custom:topic") {
      await updateTelegramState(chatId, {
        menuState: "awaiting_custom_topic",
        draftConfigJson: { ...state.draftConfigJson, awaitingCustomTopic: true },
      });
      sendMsg(
        chatId,
        "Напишите одним сообщением название вашей темы, продукта или вставьте описание вакансии — AI сразу запустит тренировку по ней:",
        [[{ text: "⬅️ Отмена — в меню", callback_data: "menu:home" }]]
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Старт тренировки продаж по методике
    if (data.startsWith("m:")) {
      const methodId = data.slice(2);
      const session = await startNewTrainingSession({
        telegramChatId: chatId,
        source: "telegram",
        track: "sales",
        methodology: methodId,
        businessSphere: "B2B SaaS и корпоративные услуги",
        clientPersona: "skeptical",
        difficulty: "middle",
        format: "client_dialog",
        questionsCount: 3,
      });
      await updateTelegramState(chatId, {
        menuState: "in_session",
        activeSessionId: session.id,
        draftConfigJson: { track: "sales", methodology: methodId },
      });
      const firstQ = session.messages[0]?.content ?? "Начинаем тренировку.";
      sendMsg(
        chatId,
        `Тренировка по методике ${methodId} запущена!\n\n${firstQ}\n\nНапишите ваш ответ прямо в чат или воспользуйтесь кнопками:`,
        activeSessionKeyboard(null)
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Старт тренировки собеседования по навыку
    if (data.startsWith("isk:")) {
      const key = data.slice(4);
      const found =
        INTERVIEW_QUICK_SKILLS.find((s) => s.key === key) ??
        INTERVIEW_QUICK_SKILLS[0];
      const isQuiz = key === "quiz";
      const session = await startNewTrainingSession({
        telegramChatId: chatId,
        source: "telegram",
        track: "interview",
        direction: "Подготовка к собеседованию",
        specialization: found.label,
        difficulty: "middle",
        format: isQuiz ? "quiz_mcq" : "live_interview",
        questionsCount: 3,
      });
      await updateTelegramState(chatId, {
        menuState: "in_session",
        activeSessionId: session.id,
        draftConfigJson: { track: "interview", specialization: found.label },
      });
      const firstMsg = session.messages[0];
      const optionsText = firstMsg?.quizOptions
        ? `\n\n${firstMsg.quizOptions.map((o) => `${o.id}) ${o.text}`).join("\n")}`
        : "\n\nОтправьте ваш ответ сообщением в чат:";
      sendMsg(
        chatId,
        `Собеседование (${found.label}):\n\n${firstMsg?.content ?? ""}${optionsText}`,
        activeSessionKeyboard(firstMsg?.quizOptions)
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Старт тренировки по пробелам из резюме (конкретный навык или все пробелы)
    if (data.startsWith("gap:") || data.startsWith("gapall:")) {
      const isAll = data.startsWith("gapall:");
      const parts = data.split(":");
      const shortCode = parts[1];
      const skillIdx = isAll ? -1 : Number(parts[2] ?? 0);

      const [intake] = await db
        .select()
        .from(resumeIntakes)
        .where(eq(resumeIntakes.shortCode, shortCode))
        .limit(1);

      if (!intake) {
        sendMsg(
          chatId,
          "Персональный пакет резюме не найден. Выберите тренировку из меню:",
          homeKeyboard()
        );
        await dispatchTelegramActions(outbox, options?.dryRun);
        return outbox;
      }

      const targetSkills =
        isAll || !intake.missingSkills[skillIdx]
          ? intake.missingSkills
          : [intake.missingSkills[skillIdx]];

      const session = await startNewTrainingSession({
        telegramChatId: chatId,
        source: "telegram",
        track: "interview",
        direction: intake.position,
        specialization: `${intake.position} (${targetSkills.join(", ")})`,
        difficulty: intake.matchPercentage >= 75 ? "senior" : "middle",
        format: "live_interview",
        questionsCount: Math.min(4, Math.max(2, targetSkills.length)),
        vacancyText: `Должность: ${intake.position}. Пробелы: ${targetSkills.join(", ")}.\n${intake.vacancyDescription}`,
        resumeIntakeId: intake.id,
      });

      await updateTelegramState(chatId, {
        menuState: "in_session",
        activeSessionId: session.id,
      });
      const firstQ = session.messages[0]?.content ?? "";
      sendMsg(
        chatId,
        `Персональная тренировка по пробелам резюме (${targetSkills.join(", ")}):\n\n${firstQ}`,
        activeSessionKeyboard(null)
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Выбор ответа в тесте A/B/C/D кнопкой
    if (data.startsWith("q:") && state.activeSessionId) {
      const optId = data.slice(2) as "A" | "B" | "C" | "D";
      const updated = await submitSessionAnswer({
        sessionId: state.activeSessionId,
        answer: `Выбран вариант ${optId}`,
        selectedOption: optId,
        inputMode: "quiz",
      });
      const lastEval = [...updated.messages]
        .reverse()
        .find((m) => m.role === "evaluation")?.evaluation;
      const lastNextQ = [...updated.messages]
        .reverse()
        .find((m) => m.role === "assistant");

      if (updated.status === "completed") {
        await updateTelegramState(chatId, {
          menuState: "home",
          activeSessionId: null,
        });
        sendMsg(
          chatId,
          `Оценка ответа: ${lastEval?.score ?? 0}/100 — ${lastEval?.verdict ?? ""}\n\nТренировка завершена! Итоговый балл: ${updated.totalScore ?? 0}/100.\n${updated.summary?.verdict ?? ""}`,
          homeKeyboard()
        );
      } else {
        const optsList = lastNextQ?.quizOptions
          ? `\n\n${lastNextQ.quizOptions.map((o) => `${o.id}) ${o.text}`).join("\n")}`
          : "";
        sendMsg(
          chatId,
          `Оценка: ${lastEval?.score ?? 0}/100 — ${lastEval?.verdict ?? ""}\nЭталон: ${lastEval?.improvedExample ?? ""}\n\nСледующий вопрос:\n${lastNextQ?.content ?? ""}${optsList}`,
          activeSessionKeyboard(lastNextQ?.quizOptions)
        );
      }
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Кнопка "Подсказка"
    if (data === "act:hint" && state.activeSessionId) {
      const updated = await addSessionHint(state.activeSessionId);
      const lastHint = [...updated.messages]
        .reverse()
        .find((m) => m.role === "hint");
      const lastAst = [...updated.messages]
        .reverse()
        .find((m) => m.role === "assistant");
      sendMsg(
        chatId,
        `💡 Подсказка:\n\n${lastHint?.content ?? "Сфокусируйтесь на структуре и цифрах."}`,
        activeSessionKeyboard(lastAst?.quizOptions)
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Кнопка "Следующий вопрос" (пропуск текущего и выдача нового задания)
    if (data === "act:next" && state.activeSessionId) {
      const current = await loadSessionDTO(state.activeSessionId);
      if (!current || current.status === "completed") {
        sendMsg(chatId, "Активная сессия уже завершена.", homeKeyboard());
      } else {
        const nextStep = Math.min(
          current.questionsCount,
          current.currentStep + 1
        );
        await db
          .update(trainingSessions)
          .set({ currentStep: nextStep })
          .where(eq(trainingSessions.id, current.id));

        const nextTask = await generateTrainingTask({
          track: current.track,
          methodology: current.methodology,
          businessSphere: current.businessSphere,
          clientPersona: current.clientPersona,
          direction: current.direction,
          specialization: current.specialization,
          difficulty: current.difficulty,
          format: current.format,
          vacancyText: current.vacancyText,
          stepNumber: nextStep,
          totalSteps: current.questionsCount,
        });

        await db.insert(sessionMessages).values({
          sessionId: current.id,
          role: "assistant",
          content: nextTask.question,
          inputMode: nextTask.quizOptions ? "quiz" : "text",
          quizOptionsJson: nextTask.quizOptions ?? null,
          correctOptionId: nextTask.correctOptionId ?? null,
          topicTag: nextTask.topicTag,
        });

        const optsText = nextTask.quizOptions
          ? `\n\n${nextTask.quizOptions.map((o) => `${o.id}) ${o.text}`).join("\n")}`
          : "";
        sendMsg(
          chatId,
          `⏭ Следующее задание:\n\n${nextTask.question}${optsText}`,
          activeSessionKeyboard(nextTask.quizOptions)
        );
      }
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Кнопка "Завершить с итогами"
    if (data === "act:finish" && state.activeSessionId) {
      const done = await finalizeTrainingSession(state.activeSessionId);
      await updateTelegramState(chatId, {
        menuState: "home",
        activeSessionId: null,
      });
      sendMsg(
        chatId,
        [
          `🏁 Тренировка завершена! Итоговый балл: ${done.totalScore ?? 0}/100`,
          done.summary?.verdict ?? "",
          `Сильные стороны: ${(done.summary?.keyStrengths ?? []).join("; ")}`,
          `Зоны роста: ${(done.summary?.growthZones ?? []).join("; ")}`,
          "\nВыберите следующую тренировку кнопками:",
        ].join("\n\n"),
        homeKeyboard()
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    sendMsg(
      chatId,
      "Выберите действие с помощью кнопок меню:",
      homeKeyboard()
    );
    await dispatchTelegramActions(outbox, options?.dryRun);
    return outbox;
  }

  // 2. Обработка входящего сообщения (первый вход по deep-link или ответ пользователя в ходе тренировки)
  if (update.message) {
    const chatId = String(update.message.chat.id);
    let text = (update.message.text ?? "").trim();

    if (!text && update.message.voice) {
      const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
      const groqKey = process.env.GROQ_API_KEY?.trim();
      if (botToken && groqKey) {
        try {
          const fRes = await fetch(
            `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(update.message.voice.file_id)}`
          );
          const fJson = (await fRes.json()) as {
            ok?: boolean;
            result?: { file_path?: string };
          };
          if (fJson.ok && fJson.result?.file_path) {
            const audioRes = await fetch(
              `https://api.telegram.org/file/bot${botToken}/${fJson.result.file_path}`
            );
            const blob = await audioRes.blob();
            const fd = new FormData();
            fd.append("file", blob, "voice.ogg");
            fd.append("model", "whisper-large-v3-turbo");
            fd.append("language", "ru");
            const trRes = await fetch(
              "https://api.groq.com/openai/v1/audio/transcriptions",
              {
                method: "POST",
                headers: { Authorization: `Bearer ${groqKey}` },
                body: fd,
              }
            );
            if (trRes.ok) {
              const trJson = (await trRes.json()) as { text?: string };
              text = (trJson.text ?? "").trim();
            }
          }
        } catch (err) {
          console.error("TG voice transcribe error:", err);
        }
      }
    }

    const state = await ensureTelegramState(chatId);

    // Переход из конструктора резюме по персональной ссылке ?start=r_<shortCode>
    const resumeMatch = text.match(/^(?:\/start\s+)?r_([A-Za-z0-9_-]+)$/i);
    if (resumeMatch) {
      const shortCode = resumeMatch[1];
      const [intake] = await db
        .select()
        .from(resumeIntakes)
        .where(eq(resumeIntakes.shortCode, shortCode))
        .limit(1);

      if (intake) {
        await updateTelegramState(chatId, {
          menuState: "resume_landing",
          draftConfigJson: { resumeCode: shortCode },
        });
        const gapButtons: InlineButton[][] = intake.missingSkills
          .slice(0, 4)
          .map((sk, idx) => [
            {
              text: `🎯 Отработать: ${sk.slice(0, 32)}`,
              callback_data: `gap:${shortCode}:${idx}`,
            },
          ]);
        gapButtons.push([
          {
            text: "🚀 Тренировать все пробелы сразу",
            callback_data: `gapall:${shortCode}`,
          },
        ]);
        gapButtons.push([
          { text: "⬅️ Открыть общее меню", callback_data: "menu:home" },
        ]);

        sendMsg(
          chatId,
          [
            `Персональная подготовка по резюме: ${intake.position}`,
            `Совпадение с вакансией: ${intake.matchPercentage}%`,
            `Недостающие навыки: ${intake.missingSkills.join(", ")}`,
            "Нажмите кнопку ниже, чтобы сразу начать отработку нужного пробела:",
          ].join("\n\n"),
          gapButtons
        );
        await dispatchTelegramActions(outbox, options?.dryRun);
        return outbox;
      }
    }

    // Если пользователь впервые открыл чат (/start) или ещё не выбрал сессию
    if (
      text.startsWith("/start") ||
      (!state.activeSessionId && state.menuState !== "awaiting_custom_topic")
    ) {
      await updateTelegramState(chatId, { menuState: "home" });
      sendMsg(
        chatId,
        "Добро пожаловать в Kalibr AI!\nВсё управление работает через интерактивные кнопки ниже — выберите направление тренировки:",
        homeKeyboard()
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Пользователь ввёл свою тему или текст вакансии после нажатия кнопки "Своя тема"
    if (state.menuState === "awaiting_custom_topic" && text.length >= 2) {
      const session = await startNewTrainingSession({
        telegramChatId: chatId,
        source: "telegram",
        track: "interview",
        direction: "Индивидуальная тема",
        specialization: text.slice(0, 80),
        difficulty: "middle",
        format: "live_interview",
        questionsCount: 3,
        vacancyText: text.length > 40 ? text : undefined,
      });
      await updateTelegramState(chatId, {
        menuState: "in_session",
        activeSessionId: session.id,
        draftConfigJson: { awaitingCustomTopic: false },
      });
      sendMsg(
        chatId,
        `Индивидуальная тренировка по вашей теме запущена:\n\n${session.messages[0]?.content ?? ""}`,
        activeSessionKeyboard(null)
      );
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }

    // Оценка ответа пользователя в активной сессии
    if (state.activeSessionId && text.length > 0) {
      const updated = await submitSessionAnswer({
        sessionId: state.activeSessionId,
        answer: text,
        inputMode: "text",
      });
      const lastEval = [...updated.messages]
        .reverse()
        .find((m) => m.role === "evaluation")?.evaluation;
      const lastNext = [...updated.messages]
        .reverse()
        .find((m) => m.role === "assistant");

      if (updated.status === "completed") {
        await updateTelegramState(chatId, {
          menuState: "home",
          activeSessionId: null,
        });
        sendMsg(
          chatId,
          [
            `📊 Оценка ответа: ${lastEval?.score ?? 0}/100 — ${lastEval?.verdict ?? ""}`,
            `Эталонный вариант:\n${lastEval?.improvedExample ?? ""}`,
            `🏁 Сессия завершена! Средний балл: ${updated.totalScore ?? 0}/100.\n${updated.summary?.verdict ?? ""}`,
          ].join("\n\n"),
          homeKeyboard()
        );
      } else {
        sendMsg(
          chatId,
          [
            `📊 Оценка ответа: ${lastEval?.score ?? 0}/100 — ${lastEval?.verdict ?? ""}`,
            `Сильные стороны: ${(lastEval?.strengths ?? []).join("; ")}`,
            `Зоны роста: ${(lastEval?.weaknesses ?? []).join("; ")}`,
            `Эталон:\n${lastEval?.improvedExample ?? ""}`,
            `➡️ Следующий шаг:\n${lastNext?.content ?? ""}`,
          ].join("\n\n"),
          activeSessionKeyboard(lastNext?.quizOptions)
        );
      }
      await dispatchTelegramActions(outbox, options?.dryRun);
      return outbox;
    }
  }

  return outbox;
}
