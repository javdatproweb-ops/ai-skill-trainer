import {
  CLIENT_PERSONAS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
  type ClientPersonaId,
  type DifficultyLevel,
  type SalesMethodologyId,
} from "@/lib/methodologies";
import type {
  AnswerEvaluation,
  LearningPlanModule,
  MethodologyStepCheck,
  QuizOption,
} from "@/types/trainer";
import { callCloudLlmJson } from "./client";

export interface TaskGenerationParams {
  track: "sales" | "interview";
  methodology?: string | null;
  businessSphere?: string | null;
  clientPersona?: string | null;
  direction?: string | null;
  specialization?: string | null;
  difficulty: DifficultyLevel;
  format: string;
  vacancyText?: string | null;
  stepNumber: number;
  totalSteps: number;
  customScenario?: {
    title: string;
    productName: string;
    productDescription: string;
    targetAudience: string;
    customObjections: string;
  } | null;
  conversationHistory?: Array<{ role: string; content: string }>;
}

export interface GeneratedTask {
  question: string;
  topicTag: string;
  quizOptions?: QuizOption[] | null;
  correctOptionId?: "A" | "B" | "C" | "D" | null;
}

function extractKeywordsFromVacancy(text: string): string[] {
  const catalog = [
    "Next.js",
    "React",
    "TypeScript",
    "PostgreSQL",
    "SQL",
    "Node.js",
    "Python",
    "Docker",
    "Kubernetes",
    "REST API",
    "GraphQL",
    "Playwright",
    "SSR",
    "JWT",
    "Redis",
    "Microservices",
    "A/B",
    "Drizzle",
    "Web Vitals",
    "CI/CD",
    "System Design",
  ];
  const lower = text.toLowerCase();
  const matched = catalog.filter((kw) => lower.includes(kw.toLowerCase()));
  if (matched.length > 0) return matched.slice(0, 5);
  const words = text
    .split(/[\s,.;:()/]+/)
    .filter((w) => w.length >= 4)
    .slice(0, 4);
  return words.length > 0 ? words : ["Архитектура и практика"];
}

function buildExpertSalesTask(params: TaskGenerationParams): GeneratedTask {
  const methodId = (params.methodology as SalesMethodologyId) || "PAS";
  const spec =
    SALES_METHODOLOGIES.find((m) => m.id === methodId) ??
    SALES_METHODOLOGIES[0];
  const persona =
    CLIENT_PERSONAS.find((p) => p.id === (params.clientPersona as ClientPersonaId)) ??
    CLIENT_PERSONAS[0];
  const fmt =
    SALES_FORMATS.find((f) => f.id === params.format) ?? SALES_FORMATS[0];

  const productContext = params.customScenario
    ? `Продукт: «${params.customScenario.productName}» (${params.customScenario.productDescription}). Целевая аудитория: ${params.customScenario.targetAudience}. Ключевое возражение клиента: ${params.customScenario.customObjections}.`
    : `Сфера бизнеса: ${params.businessSphere ?? "B2B SaaS и облачные сервисы"}.`;

  const stepFocus =
    params.stepNumber === 1
      ? "Первый контакт и захват внимания ЛПР"
      : params.stepNumber === 2
        ? "Углубление аргументации и снятие жёсткого возражения"
        : "Финальный расчёт ценности и закрытие на целевое действие";

  const personaOpening: Record<string, string> = {
    skeptical:
      "«Мы уже слышали десятки подобных обещаний от подрядчиков. Покажите конкретные цифры, расчёт окупаемости и за счёт чего это вообще сработает в наших реалиях.»",
    aggressive:
      "«У меня ровно две минуты, ваш тариф выглядит завышенным минимум вдвое, а команда перегружена. Зачем мне тратить бюджет на вас прямо сейчас?»",
    doubting:
      "«Звучит неплохо, но я опасаюсь, что внедрение затянется на квартал, сотрудники будут саботировать новую систему, и мы только потеряем темп.»",
    interested:
      "«Тема актуальная, мы как раз ищем решение на этот квартал. Распишите чётко выгоду, механику запуска и какой первый шаг вы предлагаете.»",
  };

  const formatInstruction =
    params.format === "sales_copy"
      ? `Напишите готовый продающий текст (холодное письмо или оффер на 4–7 предложений) строго по формуле ${spec.id} (${spec.steps.map((s) => s.code).join(" → ")}).`
      : params.format === "pitch_presentation"
        ? `Проведите структурную презентацию решения для ЛПР по всем шагам методики ${spec.id} (${spec.russianSubtitle}).`
        : params.format === "objection_handling"
          ? `Отработайте возражение клиента, удерживая структуру методики ${spec.id} и переводя разговор к конкретному шагу.`
          : `Ответьте клиенту в живом диалоге, применяя методику ${spec.id} (${spec.russianSubtitle}).`;

  return {
    topicTag: spec.id,
    question: [
      `Раунд ${params.stepNumber}/${params.totalSteps} · ${stepFocus} (${params.difficulty.toUpperCase()})`,
      productContext,
      `Психотип клиента: ${persona.title} (${persona.badge}). Формат: ${fmt.title}.`,
      `Реплика клиента: ${personaOpening[persona.id] ?? personaOpening.skeptical}`,
      `Задание: ${formatInstruction}`,
    ].join("\n\n"),
  };
}

function buildExpertInterviewTask(params: TaskGenerationParams): GeneratedTask {
  const specName =
    params.specialization ?? params.direction ?? "Fullstack Engineering";
  const vacancySkills = params.vacancyText
    ? extractKeywordsFromVacancy(params.vacancyText)
    : [];
  const focusTopic =
    vacancySkills[(params.stepNumber - 1) % Math.max(1, vacancySkills.length)] ??
    specName;

  if (params.format === "quiz_mcq") {
    const quizzes: Array<{
      q: string;
      tag: string;
      options: QuizOption[];
      correct: "A" | "B" | "C" | "D";
    }> = [
      {
        tag: focusTopic,
        q: `Тестовый вопрос ${params.stepNumber}/${params.totalSteps} (${params.difficulty.toUpperCase()}) по направлению «${focusTopic}»:\nКакой подход обеспечивает безопасную работу serverless-приложения (например, на Vercel) с облачной СУБД PostgreSQL при резком всплеске параллельных запросов?`,
        options: [
          {
            id: "A",
            text: "Открывать прямое TCP-соединение с максимальным пулом 50 внутри каждого инстанса без PgBouncer",
          },
          {
            id: "B",
            text: "Использовать pooled-подключение (-pooler / PgBouncer в transaction mode) или HTTP/WebSocket serverless-драйвер, а миграции гонять через direct URL",
          },
          {
            id: "C",
            text: "Хранить глобальный singleton-объект транзакции в памяти клиента браузера",
          },
          {
            id: "D",
            text: "Отключить индексы и перевести все чтения в SERIALIZABLE на каждый HTTP-запрос",
          },
        ],
        correct: "B",
      },
      {
        tag: focusTopic,
        q: `Тестовый вопрос ${params.stepNumber}/${params.totalSteps} (${params.difficulty.toUpperCase()}) по теме «${focusTopic}»:\nКак предотвратить уязвимость IDOR и утечку чужих записей в многопользовательском API?`,
        options: [
          {
            id: "A",
            text: "Скрывать кнопки удаления в CSS на фронтенде у обычных пользователей",
          },
          {
            id: "B",
            text: "Передавать userId в query-параметре запроса и доверять значению из клиента",
          },
          {
            id: "C",
            text: "Извлекать userId исключительно из верифицированной серверной сессии (HttpOnly JWT) и проверять владение записью в WHERE-условии БД",
          },
          {
            id: "D",
            text: "Кодировать числовые идентификаторы в Base64 перед отправкой в браузер",
          },
        ],
        correct: "C",
      },
      {
        tag: focusTopic,
        q: `Тестовый вопрос ${params.stepNumber}/${params.totalSteps} (${params.difficulty.toUpperCase()}) по теме «${focusTopic}»:\nВ чём главное преимущество составного индекса (user_id, created_at DESC) для ленты истории операций пользователя?`,
        options: [
          {
            id: "A",
            text: "Позволяет БД выполнить Index Scan сразу по пользователю в нужном порядке сортировки без тяжелого Sort в памяти",
          },
          {
            id: "B",
            text: "Автоматически шифрует колонку created_at на диске",
          },
          {
            id: "C",
            text: "Ускоряет произвольный поиск LIKE '%text%' по неиндексированному полю описания",
          },
          {
            id: "D",
            text: "Полностью отменяет необходимость в первичном ключе таблицы",
          },
        ],
        correct: "A",
      },
    ];
    const picked = quizzes[(params.stepNumber - 1) % quizzes.length];
    return {
      topicTag: picked.tag,
      question: picked.q,
      quizOptions: picked.options,
      correctOptionId: picked.correct,
    };
  }

  if (params.format === "bug_hunt") {
    return {
      topicTag: `${focusTopic} · Bug Hunt`,
      question: [
        `Задание ${params.stepNumber}/${params.totalSteps} · Поиск и исправление ошибок (${params.difficulty.toUpperCase()}) — ${focusTopic}`,
        "Проведите ревью серверного обработчика ниже. В нём допущены минимум 3 критические ошибки (безопасность, конкурентность/целостность данных и производительность):",
        "```ts\nexport async function POST(req: Request) {\n  const { userId, bonusPoints, promoCode } = await req.json();\n  const rows = await db.execute(`SELECT * FROM promos WHERE code = '${promoCode}'`);\n  if (rows.length > 0) {\n    const allUsers = await db.select().from(users);\n    const target = allUsers.find((u) => u.id === userId);\n    await db.update(users).set({ points: (target?.points ?? 0) + bonusPoints });\n  }\n  return Response.json({ ok: true, secretUsed: process.env.JWT_SECRET });\n}\n```",
        "Перечислите найденные дефекты, объясните их последствия в продакшене и опишите точное исправление каждого пункта.",
      ].join("\n\n"),
    };
  }

  if (params.format === "case_study") {
    return {
      topicTag: `${focusTopic} · Кейс`,
      question: [
        `Практический кейс ${params.stepNumber}/${params.totalSteps} (${params.difficulty.toUpperCase()}) · ${focusTopic}`,
        params.vacancyText
          ? `Контекст вакансии: проверяется практическое владение темой «${focusTopic}» под требования вашей целевой позиции.`
          : `Специализация: ${specName}.`,
        "Ситуация: время ответа ключевого дашборда выросло с 180 мс до 4,2 с после роста базы до 1,5 млн записей, а при двойном клике по кнопке отправки пользователи иногда создают дубликаты транзакций.",
        "Опишите пошаговый план диагностики, архитектурные изменения на уровне API и БД (индексы, пагинация, идемпотентность) и метрики, которыми вы подтвердите успех исправления.",
      ].join("\n\n"),
    };
  }

  return {
    topicTag: focusTopic,
    question: [
      `Вопрос ${params.stepNumber}/${params.totalSteps} (${params.difficulty.toUpperCase()}) · ${
        params.format === "live_interview"
          ? "Симуляция реального собеседования"
          : "Свободный развёрнутый ответ"
      }`,
      params.vacancyText
        ? `На основе анализа вакансии фокус вопроса — «${focusTopic}».`
        : `Направление: ${specName}.`,
      `Объясните, как вы проектируете и проверяете надёжное решение в области «${focusTopic}» в продакшене: какие компромиссы учитываете, какие типичные ошибки встречали на практике и как измеряете качество результата на конкретном примере?`,
    ].join("\n\n"),
  };
}

export async function generateTrainingTask(
  params: TaskGenerationParams
): Promise<GeneratedTask> {
  const systemPrompt = [
    "Ты экспертный русскоязычный симулятор профессиональных тренировок Kalibr AI.",
    "Отвечай СТРОГО валидным JSON-объектом без markdown-обёрток.",
    params.track === "sales"
      ? "Ты играешь роль реалистичного клиента заданного психотипа и формулируешь практическую ситуацию для тренировки конкретной методики продаж."
      : "Ты старший технический/продуктовый интервьюер, формулирующий глубокие проверочные задания без воды.",
  ].join(" ");

  const historySnippet = (params.conversationHistory ?? [])
    .slice(-4)
    .map((m) => `${m.role}: ${m.content.slice(0, 260)}`)
    .join("\n");

  const userPrompt = JSON.stringify({
    action: "generate_task",
    track: params.track,
    methodology: params.methodology,
    businessSphere: params.businessSphere,
    clientPersona: params.clientPersona,
    direction: params.direction,
    specialization: params.specialization,
    difficulty: params.difficulty,
    format: params.format,
    vacancyText: params.vacancyText?.slice(0, 1200),
    customScenario: params.customScenario,
    stepNumber: params.stepNumber,
    totalSteps: params.totalSteps,
    previousContext: historySnippet || undefined,
    requiredJsonShape:
      params.format === "quiz_mcq"
        ? {
            topicTag: "Короткий тег навыка",
            question: "Текст вопроса на русском",
            quizOptions: [
              { id: "A", text: "..." },
              { id: "B", text: "..." },
              { id: "C", text: "..." },
              { id: "D", text: "..." },
            ],
            correctOptionId: "A | B | C | D",
          }
        : {
            topicTag: "Короткий тег методики или навыка",
            question:
              "Полная постановка задания / реплика клиента или код с ошибками на русском языке",
          },
  });

  const cloud = await callCloudLlmJson<GeneratedTask>({
    systemPrompt,
    userPrompt,
    temperature: 0.45,
  });

  if (
    cloud?.data &&
    typeof cloud.data.question === "string" &&
    cloud.data.question.trim().length > 20
  ) {
    if (params.format === "quiz_mcq") {
      const opts = cloud.data.quizOptions;
      if (Array.isArray(opts) && opts.length === 4 && cloud.data.correctOptionId) {
        return {
          question: cloud.data.question.trim(),
          topicTag:
            cloud.data.topicTag?.trim() ||
            params.methodology ||
            params.specialization ||
            "Практика",
          quizOptions: opts,
          correctOptionId: cloud.data.correctOptionId,
        };
      }
    } else {
      return {
        question: cloud.data.question.trim(),
        topicTag:
          cloud.data.topicTag?.trim() ||
          params.methodology ||
          params.specialization ||
          "Практика",
      };
    }
  }

  return params.track === "sales"
    ? buildExpertSalesTask(params)
    : buildExpertInterviewTask(params);
}

export interface EvaluateAnswerParams {
  track: "sales" | "interview";
  methodology?: string | null;
  businessSphere?: string | null;
  clientPersona?: string | null;
  specialization?: string | null;
  difficulty: DifficultyLevel;
  format: string;
  vacancyText?: string | null;
  question: string;
  userAnswer: string;
  selectedOption?: "A" | "B" | "C" | "D" | null;
  correctOptionId?: "A" | "B" | "C" | "D" | null;
  hasMoreSteps: boolean;
  conversationHistory: Array<{ role: string; content: string }>;
}

function buildExpertEvaluationFallback(
  params: EvaluateAnswerParams
): AnswerEvaluation {
  const answer = params.userAnswer.trim();
  const wordCount = answer.split(/\s+/).filter(Boolean).length;
  const hasNumbers = /\d+\s*(%|₽|руб|сум|\$|дн|мин|мс|сек|раз|млн|тыс)/i.test(
    answer
  ) || /\d+/.test(answer);
  const hasQuestionOrCta =
    /\?|давайте|предлагаю|готов|созвон|пилот|шаг|выберите|отправ/i.test(answer);
  const hasCausalReasoning =
    /потому что|за счёт|позволяет|приводит|в результате|поэтому|индекс|транзакц|кэш|метрик/i.test(
      answer
    );

  // Точная проверка теста с вариантами ответа
  if (params.format === "quiz_mcq" && params.correctOptionId) {
    const isRight = params.selectedOption === params.correctOptionId;
    const score = isRight ? (wordCount > 12 ? 96 : 90) : 28;
    return {
      score,
      verdict: isRight
        ? `Верно выбран вариант ${params.selectedOption} — точное понимание механизма`
        : `Ошибка: выбран вариант ${params.selectedOption ?? "—"}, правильный ответ — ${params.correctOptionId}`,
      argumentation: isRight
        ? "Вы выбрали архитектурно корректное решение, которое устраняет корневую причину проблемы в продакшене без компрометации безопасности и масштабируемости."
        : `Выбранный дистрактор не решает проблему на серверном уровне. Правильный вариант (${params.correctOptionId}) опирается на проверенные гарантии СУБД и серверной авторизации.`,
      criteria: [
        {
          name: "Точность выбора",
          score: isRight ? 100 : 20,
          comment: isRight
            ? "Выбран эталонный вариант"
            : `Правильный ключ: ${params.correctOptionId}`,
        },
        {
          name: "Понимание последствий",
          score: isRight ? 88 : 35,
          comment: hasCausalReasoning
            ? "Присутствует аргументация механизма"
            : "Добавляйте краткое пояснение, почему остальные варианты опасны",
        },
      ],
      strengths: isRight
        ? ["Точное распознавание правильного инженерного паттерна"]
        : ["Зафиксирована попытка решения тестового кейса"],
      weaknesses: isRight
        ? ["Можно дополнительно проговорить граничные условия и мониторинг"]
        : ["Не отсечён ошибочный антипаттерн в вариантах ответа"],
      recommendations: [
        "При разборе тестов всегда проверяйте, где именно выполняется контроль: на клиенте или на сервере/в СУБД.",
      ],
      improvedExample: `Правильный ответ — вариант ${params.correctOptionId}. На практике всегда сочетайте серверную проверку прав/пулинга соединений с измерением p95 латентности и покрытием интеграционным тестом.`,
      followUpQuestion: params.hasMoreSteps
        ? "Переходим к следующему проверочному вопросу с учётом вашего ответа."
        : undefined,
    };
  }

  if (params.track === "sales") {
    const methodId = (params.methodology as SalesMethodologyId) || "PAS";
    const spec =
      SALES_METHODOLOGIES.find((m) => m.id === methodId) ??
      SALES_METHODOLOGIES[0];

    const lengthScore = Math.min(35, wordCount * 1.4);
    const metricScore = hasNumbers ? 24 : 6;
    const ctaScore = hasQuestionOrCta ? 20 : 5;
    const logicScore = hasCausalReasoning ? 18 : 7;
    const rawScore = Math.round(
      Math.min(96, Math.max(18, lengthScore + metricScore + ctaScore + logicScore))
    );

    const checklist: MethodologyStepCheck[] = spec.steps.map((st, idx) => {
      if (idx === 0) {
        const ok = wordCount >= 8;
        return {
          code: st.code,
          title: st.title,
          status: ok ? "done" : "missed",
          feedback: ok
            ? "Контекст и стартовый тезис обозначены"
            : "Не хватает чёткого входа по первому шагу формулы",
        };
      }
      if (idx === spec.steps.length - 1) {
        return {
          code: st.code,
          title: st.title,
          status: hasQuestionOrCta ? "done" : "missed",
          feedback: hasQuestionOrCta
            ? "Присутствует конкретный призыв к следующему шагу"
            : "Отсутствует закрывающий вопрос или конкретное целевое действие (CTA)",
        };
      }
      const midDone = hasNumbers && hasCausalReasoning;
      const midPartial = hasNumbers || hasCausalReasoning || wordCount >= 20;
      return {
        code: st.code,
        title: st.title,
        status: midDone ? "done" : midPartial ? "partial" : "missed",
        feedback: midDone
          ? "Аргумент подкреплён оцифрованной выгодой и причинно-следственной связью"
          : midPartial
            ? "Шаг намечен, но не хватает точных цифр потерь/ROI для убеждения ЛПР"
            : "Шаг пропущен — аргументация звучит слишком общо",
      };
    });

    const strengths: string[] = [];
    const weaknesses: string[] = [];

    if (wordCount >= 18)
      strengths.push("Связная деловая подача без односложных отписок");
    if (hasNumbers)
      strengths.push("Использованы конкретные цифры, сроки или метрики эффекта");
    if (hasQuestionOrCta)
      strengths.push("Диалог закрыт управляемым переходом к следующему шагу");
    if (strengths.length === 0)
      strengths.push("Сформулирована базовая позиция продавца");

    if (!hasNumbers)
      weaknesses.push(
        "Нет оцифровки боли или выгоды (%, рубли, часы, сроки окупаемости)"
      );
    if (!hasQuestionOrCta)
      weaknesses.push(
        "В финале реплики нет конкретного следующего шага (слот демо, пилот, расчёт)"
      );
    if (wordCount < 16)
      weaknesses.push(
        `Ответ слишком короткий — не раскрыты все ${spec.steps.length} шага методики ${spec.id}`
      );
    if (weaknesses.length === 0)
      weaknesses.push(
        "Можно усилить ответ упреждением риска внедрения со стороны команды клиента"
      );

    return {
      score: rawScore,
      verdict:
        rawScore >= 80
          ? `Сильное применение методики ${spec.id} с убедительной оцифровкой`
          : rawScore >= 60
            ? `Рабочий каркас по ${spec.id}, но часть шагов требует усиления фактами`
            : `Структура методики ${spec.id} нарушена — клиент не увидел измеримой ценности`,
      argumentation: `Ответ проанализирован по ${spec.steps.length} структурным блокам формулы ${spec.id} с учётом характера клиента (${params.clientPersona ?? "skeptical"}). Итоговый балл отражает баланс между точностью попадания в боль, доказательной базой в цифрах и качеством закрытия на целевой шаг.`,
      criteria: [
        {
          name: `Соблюдение формулы ${spec.id}`,
          score: Math.min(98, rawScore + 3),
          comment: `Раскрыто шагов: ${checklist.filter((c) => c.status !== "missed").length} из ${spec.steps.length}`,
        },
        {
          name: "Доказательность и цифры",
          score: hasNumbers ? 88 : 42,
          comment: hasNumbers
            ? "Присутствуют измеримые ориентиры"
            : "Добавьте конкретные показатели ROI / SLA",
        },
        {
          name: "Работа с психотипом клиента",
          score: hasCausalReasoning ? 84 : 52,
          comment: "Учёт скепсиса и рисков ЛПР",
        },
        {
          name: "Закрытие на целевой шаг (CTA)",
          score: hasQuestionOrCta ? 90 : 38,
          comment: hasQuestionOrCta
            ? "Чёткий призыв к действию"
            : "Завершайте реплику простым проверочным шагом",
        },
      ],
      methodologyChecklist: checklist,
      strengths,
      weaknesses,
      recommendations: [
        `Следуйте цепочке ${spec.steps.map((s) => `[${s.code}] ${s.title.split(" ")[0]}`).join(" → ")} без пропуска блока оцифровки.`,
        "Заканчивайте ответ конкретным предложением низкорискового пилота на 10–15 минут.",
      ],
      improvedExample: spec.strongExample,
      followUpQuestion: params.hasMoreSteps
        ? "Клиент выслушал ваш аргумент и уточняет: «Допустим, цифры на бумаге красивые. А что будет, если через месяц мы не выйдем на эти показатели — как вы фиксируете ответственность и сколько ресурсов потребуется от моей команды на старте?» Ответьте с сохранением методики."
        : undefined,
    };
  }

  // Оценка ответа на собеседовании (open_answer, live_interview, case_study, bug_hunt)
  const isBugHunt = params.format === "bug_hunt";
  const bugKeywordsMatches = [
    /sql|инъекц|injection|параметр/i.test(answer),
    /where|всех пользовател|без фильтра|гонк|транзакц/i.test(answer),
    /secret|jwt_secret|утечк|секрет/i.test(answer),
    /select \*|allusers|память|n\+1|производительн/i.test(answer),
  ].filter(Boolean).length;

  const baseInterviewScore = isBugHunt
    ? Math.min(96, 24 + bugKeywordsMatches * 18 + Math.min(18, wordCount * 0.5))
    : Math.min(
        95,
        22 +
          Math.min(34, wordCount * 1.1) +
          (hasCausalReasoning ? 22 : 6) +
          (hasNumbers ? 16 : 4)
      );

  const score = Math.round(Math.max(18, baseInterviewScore));

  return {
    score,
    verdict:
      score >= 80
        ? "Глубокий инженерный ответ уровня уверенного практика"
        : score >= 60
          ? "Верное направление мысли, но не раскрыты критические детали продакшена"
          : "Поверхностный ответ — не названы ключевые механизмы и граничные случаи",
    argumentation: isBugHunt
      ? `В ревью кода обнаружено ${bugKeywordsMatches} из 4 ключевых классов дефектов (SQL-инъекция, отсутствие WHERE/атомарности при обновлении баланса, выгрузка всей таблицы в память и утечка JWT_SECRET в ответе).`
      : "Оценка сформирована по глубине раскрытия архитектуры, наличию практических компромиссов (trade-offs), оцифровке метрик и точности терминологии.",
    criteria: [
      {
        name: "Техническая точность",
        score: Math.min(98, score + 4),
        comment: isBugHunt
          ? `Найдено критических уязвимостей: ${bugKeywordsMatches}/4`
          : "Корректность базовых концепций и архитектуры",
      },
      {
        name: "Глубина и граничные случаи",
        score: hasCausalReasoning ? 85 : 46,
        comment: hasCausalReasoning
          ? "Объяснены причинно-следственные связи"
          : "Не хватает разбора отказов и конкурентного доступа",
      },
      {
        name: "Практичность и метрики",
        score: hasNumbers ? 86 : 48,
        comment: hasNumbers
          ? "Приведены измеримые ориентиры"
          : "Подкрепляйте опыт цифрами (p95, RPS, SLA)",
      },
      {
        name: "Структура изложения",
        score: wordCount >= 20 ? 88 : 50,
        comment:
          wordCount >= 20
            ? "Логичная последовательность тезисов"
            : "Слишком тезисно для полноценного интервью",
      },
    ],
    strengths: [
      ...(wordCount >= 18
        ? ["Структурированная подача технического решения"]
        : ["Обозначен базовый вектор ответа"]),
      ...(hasCausalReasoning
        ? ["Раскрыт механизм работы, а не только общие термины"]
        : []),
      ...(isBugHunt && bugKeywordsMatches >= 2
        ? ["Верно локализованы критические дефекты безопасности и данных"]
        : []),
    ],
    weaknesses: [
      ...(!hasNumbers
        ? ["Не приведены количественные метрики нагрузки или эффекта"]
        : []),
      ...(isBugHunt && bugKeywordsMatches < 3
        ? [
            "Пропущена часть дефектов: проверьте SQL-инъекцию, отсутствие WHERE в UPDATE, чтение всей таблицы users в память и возврат JWT_SECRET клиенту",
          ]
        : []),
      ...(wordCount < 20
        ? ["Недостаточная детализация компромиссов и обработки ошибок"]
        : []),
    ],
    recommendations: [
      "Стройте ответ от требований и узких мест к конкретному механизму БД/API и завершайте способом верификации в продакшене.",
      "Всегда проговаривайте безопасность (авторизацию на сервере, параметризацию запросов) и идемпотентность мутаций.",
    ],
    improvedExample: isBugHunt
      ? "Эталонное исправление:\n1) Убрать конкатенацию SQL — использовать параметризованный запрос Drizzle `eq(promos.code, promoCode)` (защита от SQLi).\n2) Брать `userId` только из проверенной серверной сессии, а не из тела запроса (защита от IDOR).\n3) Выполнять атомарное обновление `SET points = points + bonus` строго с `WHERE id = sessionUserId` внутри транзакции с фиксацией погашения промокода (защита от гонки и перезаписи всех строк).\n4) Никогда не возвращать `process.env.JWT_SECRET` в JSON-ответе."
      : "Эталонный ответ: «Сначала фиксируем SLA (например, p95 < 200 мс) и профиль нагрузки. На уровне БД добавляем составной B-Tree индекс под фильтр и сортировку, заменяем OFFSET на keyset-пагинацию и включаем connection pooling (-pooler). Для мутаций вводим ключ идемпотентности (Idempotency-Key) с уникальным индексом в транзакции. Результат проверяем через EXPLAIN (ANALYZE, BUFFERS) и мониторинг ошибок в продакшене.»",
    followUpQuestion: params.hasMoreSteps
      ? `Уточняющий вопрос интервьюера по вашему ответу: «А как поведёт себя предложенное вами решение при параллельном приходе двух идентичных запросов в одну миллисекунду (race condition) и как вы обеспечите идемпотентность без деградации скорости?»`
      : undefined,
  };
}

export async function evaluateTrainingAnswer(
  params: EvaluateAnswerParams
): Promise<AnswerEvaluation> {
  const methodSpec =
    params.track === "sales" && params.methodology
      ? SALES_METHODOLOGIES.find((m) => m.id === params.methodology)
      : null;

  const systemPrompt = [
    "Ты строгий и объективный эксперт-оценщик Kalibr AI.",
    "Проанализируй ответ пользователя с учётом всего контекста тренировки и верни СТРОГО валидный JSON.",
    "Шкала оценки: 0..100. Не завышай балл за короткие или пустые ответы.",
    params.track === "sales" && methodSpec
      ? `Обязательно проверь каждый шаг методики ${methodSpec.id} (${methodSpec.steps.map((s) => `${s.code}: ${s.title}`).join(", ")}) и напиши улучшенный эталонный вариант.`
      : "Оцени техническую/продуктовую точность, глубину, практику и при необходимости сформулируй глубокий уточняющий вопрос интервьюера.",
  ].join(" ");

  const userPrompt = JSON.stringify({
    track: params.track,
    methodology: params.methodology,
    methodologySteps: methodSpec?.steps,
    clientPersona: params.clientPersona,
    specialization: params.specialization,
    difficulty: params.difficulty,
    format: params.format,
    vacancyContext: params.vacancyText?.slice(0, 800),
    history: params.conversationHistory.slice(-6),
    currentQuestion: params.question,
    userAnswer: params.userAnswer,
    selectedOption: params.selectedOption,
    correctOptionId: params.correctOptionId,
    needFollowUpQuestion: params.hasMoreSteps,
    requiredJsonShape: {
      score: 75,
      verdict: "Краткий итог оценки в 1 предложение",
      argumentation: "Подробное обоснование балла (2-3 предложения)",
      criteria: [
        { name: "Название критерия", score: 80, comment: "Короткий комментарий" },
      ],
      methodologyChecklist: methodSpec
        ? methodSpec.steps.map((s) => ({
            code: s.code,
            title: s.title,
            status: "done | partial | missed",
            feedback: "Конкретный разбор этого шага в ответе пользователя",
          }))
        : undefined,
      strengths: ["Сильная сторона 1", "Сильная сторона 2"],
      weaknesses: ["Слабая сторона 1", "Слабая сторона 2"],
      recommendations: ["Рекомендация 1", "Рекомендация 2"],
      improvedExample: "Полный эталонный улучшенный ответ на русском языке",
      followUpQuestion: params.hasMoreSteps
        ? "Следующий уточняющий вопрос или новая реплика клиента в контексте беседы"
        : undefined,
    },
  });

  const cloud = await callCloudLlmJson<AnswerEvaluation>({
    systemPrompt,
    userPrompt,
    temperature: 0.25,
  });

  if (
    cloud?.data &&
    typeof cloud.data.score === "number" &&
    typeof cloud.data.improvedExample === "string" &&
    Array.isArray(cloud.data.strengths) &&
    Array.isArray(cloud.data.weaknesses)
  ) {
    const normalizedScore = Math.max(
      0,
      Math.min(100, Math.round(cloud.data.score))
    );
    return {
      score: normalizedScore,
      verdict: cloud.data.verdict || "Оценка сформирована",
      argumentation:
        cloud.data.argumentation || "Анализ выполнен по критериям рубрикатора.",
      criteria: Array.isArray(cloud.data.criteria) ? cloud.data.criteria : [],
      methodologyChecklist: Array.isArray(cloud.data.methodologyChecklist)
        ? cloud.data.methodologyChecklist
        : undefined,
      strengths:
        cloud.data.strengths.length > 0
          ? cloud.data.strengths
          : ["Ответ принят к разбору"],
      weaknesses:
        cloud.data.weaknesses.length > 0
          ? cloud.data.weaknesses
          : ["Рекомендуется добавить больше конкретики и цифр"],
      recommendations: Array.isArray(cloud.data.recommendations)
        ? cloud.data.recommendations
        : ["Сравните свой ответ с эталонным примером ниже"],
      improvedExample: cloud.data.improvedExample,
      followUpQuestion: params.hasMoreSteps
        ? cloud.data.followUpQuestion ||
          buildExpertEvaluationFallback(params).followUpQuestion
        : undefined,
    };
  }

  return buildExpertEvaluationFallback(params);
}

export async function generateContextualHint(params: {
  track: "sales" | "interview";
  methodology?: string | null;
  specialization?: string | null;
  question: string;
}): Promise<string> {
  if (params.track === "sales") {
    const spec =
      SALES_METHODOLOGIES.find((m) => m.id === params.methodology) ??
      SALES_METHODOLOGIES[0];
    return [
      `Опора по методике ${spec.id} (${spec.russianSubtitle}):`,
      ...spec.steps.map(
        (s, idx) => `${idx + 1}. [${s.code}] ${s.title} — ${s.hint}`
      ),
      `Типичная ошибка, которой стоит избежать: ${spec.commonMistake}`,
    ].join("\n");
  }

  return [
    `Структура сильного ответа по теме «${params.specialization ?? "Интервью"}»:`,
    "1. Назовите корневой механизм или архитектурное ограничение (безопасность, консистентность, сложность).",
    "2. Приведите конкретное техническое решение и объясните компромисс (trade-off).",
    "3. Укажите, какой метрикой или тестом вы проверите, что решение работает под нагрузкой.",
  ].join("\n");
}

export async function generatePersonalizedLearningPlan(params: {
  goal: string;
  weakTopics: string[];
  preferredTrack: "sales" | "interview";
  adaptiveDifficulty: DifficultyLevel;
}): Promise<{
  title: string;
  goalSummary: string;
  focusSkills: string[];
  modules: LearningPlanModule[];
}> {
  const cloud = await callCloudLlmJson<{
    title: string;
    goalSummary: string;
    focusSkills: string[];
    modules: LearningPlanModule[];
  }>({
    systemPrompt:
      "Ты карьерный и коммерческий AI-методист Kalibr AI. Сформируй персональный пошаговый план тренировок на русском языке строго в JSON.",
    userPrompt: JSON.stringify({
      goal: params.goal,
      weakTopics: params.weakTopics,
      preferredTrack: params.preferredTrack,
      adaptiveDifficulty: params.adaptiveDifficulty,
      requiredJsonShape: {
        title: "Название плана",
        goalSummary: "Краткое резюме стратегии подготовки",
        focusSkills: ["PAS", "System Design", "PASTOR"],
        modules: [
          {
            id: "mod-1",
            title: "Название модуля",
            track: "sales | interview",
            targetSkill: "PAS или название навыка",
            format: "objection_handling | live_interview | case_study",
            difficulty: "junior | middle | senior",
            rationale: "Зачем нужен этот модуль",
            estimatedMinutes: 15,
            completed: false,
          },
        ],
      },
    }),
    temperature: 0.35,
  });

  if (
    cloud?.data &&
    typeof cloud.data.title === "string" &&
    Array.isArray(cloud.data.modules) &&
    cloud.data.modules.length >= 2
  ) {
    return {
      title: cloud.data.title,
      goalSummary: cloud.data.goalSummary || params.goal,
      focusSkills:
        Array.isArray(cloud.data.focusSkills) &&
        cloud.data.focusSkills.length > 0
          ? cloud.data.focusSkills
          : ["PAS", "PASTOR", "Live Interview"],
      modules: cloud.data.modules.map((m, idx) => ({
        id: m.id || `mod-${idx + 1}`,
        title: m.title,
        track: m.track === "interview" ? "interview" : "sales",
        targetSkill: m.targetSkill || "PAS",
        format: m.format || "client_dialog",
        difficulty:
          m.difficulty === "junior" ||
          m.difficulty === "middle" ||
          m.difficulty === "senior"
            ? m.difficulty
            : params.adaptiveDifficulty,
        rationale: m.rationale || "Закрепление целевого навыка на практике",
        estimatedMinutes: Number(m.estimatedMinutes) || 15,
        completed: Boolean(m.completed),
      })),
    };
  }

  const focusFromWeak =
    params.weakTopics.length > 0
      ? params.weakTopics.slice(0, 3)
      : ["PAS", "PASTOR", "Frontend / PostgreSQL Architecture"];

  return {
    title: "Персональный маршрут усиления переговорных и технических навыков",
    goalSummary: `Цель: ${params.goal}. План сбалансирован под ваш текущий адаптивный уровень (${params.adaptiveDifficulty.toUpperCase()}) с акцентом на устранение выявленных пробелов.`,
    focusSkills: [...focusFromWeak, "FAB", "STAR"],
    modules: [
      {
        id: "mod-1",
        title: "Оцифровка боли и цены бездействия по формуле PAS",
        track: "sales",
        targetSkill: "PAS",
        format: "objection_handling",
        difficulty: params.adaptiveDifficulty,
        rationale:
          "Учит переводить скепсис ЛПР в конкретный расчёт потерь и быстрый пилот.",
        estimatedMinutes: 15,
        completed: false,
      },
      {
        id: "mod-2",
        title: "Защита ценности сложного продукта по методике FAB и 4P",
        track: "sales",
        targetSkill: "FAB",
        format: "pitch_presentation",
        difficulty: params.adaptiveDifficulty,
        rationale:
          "Связывает технические функции продукта с прямой финансовой выгодой заказчика.",
        estimatedMinutes: 15,
        completed: false,
      },
      {
        id: "mod-3",
        title: `Глубокая симуляция интервью: ${focusFromWeak[0] ?? "Системная архитектура и SQL"}`,
        track: "interview",
        targetSkill:
          focusFromWeak.find((t) => !SALES_METHODOLOGIES.some((m) => m.id === t)) ??
          "Backend Developer (Node.js / PostgreSQL / Microservices)",
        format: "live_interview",
        difficulty: params.adaptiveDifficulty,
        rationale:
          "Тренировка ответов на уточняющие вопросы интервьюера с опорой на метрики и компромиссы.",
        estimatedMinutes: 20,
        completed: false,
      },
      {
        id: "mod-4",
        title: "Презентация результативных кейсов по стандарту STAR",
        track: "sales",
        targetSkill: "STAR",
        format: "client_dialog",
        difficulty: params.adaptiveDifficulty === "junior" ? "middle" : "senior",
        rationale:
          "Единый навык убедительной защиты прошлого опыта как перед клиентом, так и на финальном интервью.",
        estimatedMinutes: 15,
        completed: false,
      },
    ],
  };
}
