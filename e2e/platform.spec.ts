import { expect, test } from "@playwright/test";

test.describe("Kalibr AI — Сквозные E2E-тесты платформы и БД Neon", () => {
  test("1. Регистрация пользователя, Тренажёр продаж (PASTOR, характер клиента), оценка 0–100 и работа над ошибками", async ({
    page,
  }) => {
    const uniqueEmail = `e2e.sales.${Date.now()}@kalibr.test`;

    await page.goto("/register");
    await page.getByTestId("register-name-input").fill("Тестовый Продавец");
    await page.getByTestId("register-email-input").fill(uniqueEmail);
    await page.getByTestId("register-password-input").fill("SecretPass123!");
    await page.getByTestId("register-submit-button").click();

    await expect(page).toHaveURL("/");
    await expect(page.getByText("Тестовый Продавец")).toBeVisible();

    // Переход в Тренажёр продаж и выбор методики PASTOR + агрессивного клиента
    await page.goto("/sales");
    await page.getByTestId("method-PASTOR").click();
    await page.getByTestId("persona-aggressive").click();
    await page.getByTestId("sales-format-objection_handling").click();
    await page.getByTestId("start-sales-session").click();

    await expect(page.getByTestId("trainer-answer-input")).toBeVisible();

    // Запрос тактической подсказки
    await page.getByTestId("hint-button").click();
    await expect(page.getByTestId("session-hint")).toBeVisible();

    // Намеренно отправляем слабый короткий ответ (<70 баллов), чтобы проверить попадание в «Работу над ошибками»
    await page.getByTestId("trainer-answer-input").fill("У нас хороший продукт.");
    await page.getByTestId("submit-answer-button").click();

    await expect(page.getByTestId("evaluation-card")).toBeVisible();
    await expect(page.getByTestId("improved-example")).toBeVisible();

    // Проверяем, что ошибка с баллом <70 автоматически попала в раздел «Работа над ошибками»
    await page.goto("/mistakes");
    await expect(page.getByTestId("mistake-card").first()).toBeVisible();
  });

  test("2. Подготовка к собеседованиям: режим Bug Hunt и индивидуальное интервью по тексту вакансии", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByTestId("demo-login-button").click();
    await expect(page).toHaveURL("/");

    // Собеседование по конкретной вакансии в формате Поиск и исправление ошибок (bug_hunt)
    await page.goto("/interview");
    await page.getByTestId("vacancy-tab-button").click();
    await page
      .getByTestId("vacancy-textarea")
      .fill(
        "Senior Backend Engineer (PostgreSQL, TypeScript, Next.js). Требуется аудит SQL-запросов, устранение SQL-инъекций, защита JWT_SECRET и транзакционная целостность данных."
      );
    await page.getByTestId("interview-format-bug_hunt").click();
    await page.getByTestId("start-interview-session").click();

    await expect(page.getByTestId("trainer-answer-input")).toBeVisible();
    await page
      .getByTestId("trainer-answer-input")
      .fill(
        "В коде критическая SQL-инъекция из-за интерполяции promoCode, выгрузка всей таблицы allUsers (SELECT *) в память, UPDATE без WHERE перезаписывает баланс всех пользователей без транзакции и происходит утечка JWT_SECRET в JSON-ответе. Исправление: параметризованный запрос, userId из серверной сессии и атомарная транзакция за 5 мс."
      );
    await page.getByTestId("submit-answer-button").click();

    await expect(page.getByTestId("evaluation-card")).toBeVisible();
    const scoreText = await page
      .getByTestId("evaluation-score")
      .first()
      .innerText();
    expect(scoreText).toContain("/ 100");
  });

  test("3. Режим экзамена (таймер и отсутствие подсказок), Свои сценарии, AI-план обучения и База знаний", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByTestId("demo-login-button").click();
    await expect(page).toHaveURL("/");

    // Проверка Базы знаний по 12 методикам
    await page.goto("/knowledge");
    await expect(page.getByText("PASTOR — Problem")).toBeVisible();
    await expect(page.getByText("HSO — Hook")).toBeVisible();

    // Создание собственного сценария в БД Neon
    await page.goto("/scenarios");
    const scenarioTitle = `Сценарий WMS ${Date.now()}`;
    await page.getByTestId("scenario-title-input").fill(scenarioTitle);
    await page
      .getByTestId("scenario-product-input")
      .fill("Облачная WMS-платформа");
    await page
      .getByTestId("scenario-desc-input")
      .fill("Снижает пересортицу склада на 32% за 14 дней");
    await page
      .getByTestId("scenario-audience-input")
      .fill("Директор по логистике");
    await page.getByTestId("create-scenario-button").click();
    await expect(page.getByText(scenarioTitle)).toBeVisible();

    // Генерация персонального плана обучения AI в БД Neon
    await page.goto("/plan");
    await page.getByTestId("generate-plan-button").click();
    await expect(page.getByTestId("learning-plan-view")).toBeVisible();

    // Запуск режима экзамена: проверяем таймер и отсутствие кнопки подсказки
    await page.goto("/exam");
    await page.getByTestId("start-exam-button").click();
    await expect(page.getByTestId("exam-timer")).toBeVisible();
    await expect(page.getByTestId("hint-button")).toHaveCount(0);
  });

  test("4. Открытое API конструктора резюме (/api/v1/external/resume-intake), короткая ссылка /r/[code] и кнопочный Telegram-бот (/api/telegram/webhook)", async ({
    page,
    request,
  }) => {
    // 4.1. Вызов открытого API конструктора резюме
    const intakeRes = await request.post("/api/v1/external/resume-intake", {
      data: {
        position: "Middle Fullstack Developer (Next.js + Neon)",
        matchPercentage: 72,
        missingSkills: [
          "Индексы PostgreSQL",
          "Serverless Connection Pooling",
        ],
        vacancyDescription:
          "Разработка веб-платформы на Next.js и PostgreSQL Neon с Telegram Webhook интеграцией.",
        candidateName: "Иван Петров",
      },
    });
    expect(intakeRes.status()).toBe(201);
    const intakeJson = (await intakeRes.json()) as {
      ok: boolean;
      shortCode: string;
      links: { webTrainerUrl: string; telegramBotUrl: string };
    };
    expect(intakeJson.ok).toBe(true);
    expect(intakeJson.shortCode.length).toBeGreaterThanOrEqual(5);
    expect(intakeJson.links.webTrainerUrl).toContain(
      `/r/${intakeJson.shortCode}`
    );
    expect(intakeJson.links.telegramBotUrl).toContain(
      `?start=r_${intakeJson.shortCode}`
    );

    // 4.2. Переход по персональной веб-ссылке и старт тренировки по пробелам
    await page.goto(`/r/${intakeJson.shortCode}`);
    await expect(page.getByTestId("resume-gap-landing")).toBeVisible();
    await expect(
      page.getByText("Middle Fullstack Developer (Next.js + Neon)")
    ).toBeVisible();
    await page.getByTestId("start-all-gaps-button").click();
    await expect(page.getByTestId("trainer-answer-input")).toBeVisible();

    // 4.3. Сквозная проверка кнопочного Telegram-бота через Webhook (с сохранением состояния в Neon)
    const tgChatId = 990011223;

    // Вход в бота по короткой ссылке из резюме (?start=r_<code>)
    const startResp = await request.post("/api/telegram/webhook?dryRun=1", {
      data: {
        update_id: 1001,
        message: {
          message_id: 1,
          chat: { id: tgChatId },
          text: `/start r_${intakeJson.shortCode}`,
        },
      },
    });
    expect(startResp.ok()).toBe(true);
    const startBody = (await startResp.json()) as {
      ok: boolean;
      actions: Array<{
        method: string;
        payload: {
          text?: string;
          reply_markup?: { inline_keyboard: Array<Array<{ callback_data: string }>> };
        };
      }>;
    };
    expect(startBody.ok).toBe(true);
    expect(startBody.actions[0].payload.text).toContain("Индексы PostgreSQL");
    expect(
      startBody.actions[0].payload.reply_markup?.inline_keyboard.length
    ).toBeGreaterThan(1);

    // Переход кнопкой к выбору методик продаж -> выбор методики PAS -> подсказка -> ответ -> завершение с итогами
    const pickSalesResp = await request.post("/api/telegram/webhook?dryRun=1", {
      data: {
        update_id: 1002,
        callback_query: {
          id: "cq-1",
          from: { id: tgChatId },
          message: { message_id: 2, chat: { id: tgChatId } },
          data: "track:sales",
        },
      },
    });
    const pickSalesJson = (await pickSalesResp.json()) as {
      actions: Array<{ method: string; payload: { text?: string } }>;
    };
    expect(
      pickSalesJson.actions.some((a) =>
        a.payload.text?.includes("12 методик продаж")
      )
    ).toBe(true);

    const startPasResp = await request.post("/api/telegram/webhook?dryRun=1", {
      data: {
        update_id: 1003,
        callback_query: {
          id: "cq-2",
          from: { id: tgChatId },
          message: { message_id: 3, chat: { id: tgChatId } },
          data: "m:PAS",
        },
      },
    });
    const startPasJson = (await startPasResp.json()) as {
      actions: Array<{ method: string; payload: { text?: string } }>;
    };
    expect(
      startPasJson.actions.some((a) => a.payload.text?.includes("PAS"))
    ).toBe(true);

    // Отправка ответа в Telegram-сессию
    const answerTgResp = await request.post("/api/telegram/webhook?dryRun=1", {
      data: {
        update_id: 1004,
        message: {
          message_id: 4,
          chat: { id: tgChatId },
          text: "Вы теряете 25% лидов ежедневно, что обходится в 450 000 рублей в месяц. Наша система автоматизирует распределение за 1 день. Давайте запустим пилот на 14 дней?",
        },
      },
    });
    const answerTgJson = (await answerTgResp.json()) as {
      actions: Array<{ method: string; payload: { text?: string } }>;
    };
    expect(
      answerTgJson.actions.some((a) => a.payload.text?.includes("/100"))
    ).toBe(true);

    // Нажатие кнопки "Завершить с итогами"
    const finishTgResp = await request.post("/api/telegram/webhook?dryRun=1", {
      data: {
        update_id: 1005,
        callback_query: {
          id: "cq-3",
          from: { id: tgChatId },
          message: { message_id: 5, chat: { id: tgChatId } },
          data: "act:finish",
        },
      },
    });
    const finishTgJson = (await finishTgResp.json()) as {
      actions: Array<{ method: string; payload: { text?: string } }>;
    };
    expect(
      finishTgJson.actions.some((a) =>
        a.payload.text?.includes("Тренировка завершена")
      )
    ).toBe(true);
  });
});
