# Technical Specification (SPEC) — Kalibr AI (`ai-skill-trainer`)

## 1. Архитектура и технологический стек

- **Фреймворк:** Next.js 15 (App Router, React 19, TypeScript 5, Server & Client Components, Route Handlers)
- **Стилизация и UI:** Tailwind CSS v4, кастомные семантические дизайн-токены (Light / Dark mode через `next-themes`), векторные иконки `lucide-react`
- **Графики и визуализация:** `recharts` (динамика баллов, радар/прогресс по навыкам, распределение тренировок)
- **База данных:** **Lakebase Postgres (Neon)** — облачная serverless СУБД PostgreSQL
- **ORM и драйвер:** `drizzle-orm` + `drizzle-kit` + `@neondatabase/serverless` (HTTP/WebSocket serverless-драйвер, идеально совместимый с Vercel Serverless/Fluid Compute и локальным Node.js)
- **Авторизация:** Собственная серверная JWT-авторизация (`jose` + `bcryptjs`, `HttpOnly` cookies) с поддержкой регистрации, входа и мгновенного демо-входа в 1 клик
- **AI-движок (Multi-Provider Free Stack):**
  1. `Groq API` (`llama-3.3-70b-versatile` для диалогов/оценки + `whisper-large-v3-turbo` для распознавания речи) — бесплатный тариф
  2. `Google Gemini API` (`gemini-2.5-flash` / `gemini-2.0-flash`) — бесплатный тариф Google AI Studio
  3. `Neon AI Gateway` / `OpenRouter` (OpenAI-совместимый `/v1/chat/completions`)
  4. `Free Keyless Cloud Endpoint` (`https://text.pollinations.ai/openai`) + встроенный экспертный рубрикатор-оценщик при полном отсутствии сети в изолированных E2E-прогонах (гарантия 100% работоспособности без заглушек)
- **Голосовой ввод:** Браузерный `Web Speech API` (`SpeechRecognition`, `ru-RU`) + запись аудио `MediaRecorder` с отправкой на серверный `/api/ai/transcribe`
- **Telegram-бот:** Нативный Telegram Bot API через Next.js Route Handler `POST /api/telegram/webhook` (для Vercel) + скрипт `scripts/telegram-poll.ts` для локальной отладки без туннелей. Всё состояние хранится в таблице `telegram_sessions` в Neon Postgres.
- **Тестирование и контроль качества:** ESLint 9, TypeScript (`tsc --noEmit`), Playwright E2E

---

## 2. Структура директорий проекта

```text
ai-skill-trainer/
├── prd.md                             # Продуктовые требования
├── spec.md                            # Техническая спецификация и инструкции настройки
├── tasks.md                           # Пошаговый план разработки (Шаг 1..6)
├── CONTEXT_SNAPSHOT.md                # Снимок контекста при достижении порога токенов
├── drizzle.config.ts                  # Конфигурация Drizzle Kit (DATABASE_URL_UNPOOLED)
├── playwright.config.ts               # Конфигурация E2E-тестов Playwright
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # Корневой layout, шрифты, ThemeProvider
│   │   ├── globals.css                # Семантические токены светлой и тёмной тем
│   │   ├── page.tsx                   # Главная панель (Дашборд / Обзор платформы)
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx         # Вход + быстрый демо-профиль
│   │   │   └── register/page.tsx      # Регистрация нового аккаунта
│   │   ├── sales/page.tsx             # Тренажёр продаж и маркетинга (12 методик)
│   │   ├── interview/page.tsx         # Подготовка к собеседованиям (5 форматов + вакансия)
│   │   ├── exam/page.tsx              # Режим экзамена с таймером и без подсказок
│   │   ├── mistakes/page.tsx          # Работа над ошибками и слабыми темами
│   │   ├── plan/page.tsx              # Персональный AI-план обучения
│   │   ├── scenarios/page.tsx         # Конструктор собственных сценариев
│   │   ├── knowledge/page.tsx         # База знаний (12 методик + фреймворки интервью)
│   │   ├── history/page.tsx           # История тренировок с разбором диалогов
│   │   ├── integrations/page.tsx      # Настройка Telegram-бота + песочница API резюме
│   │   ├── profile/page.tsx           # Личный кабинет, адаптивная сложность, настройки
│   │   ├── r/[code]/page.tsx          # Персональный старт по короткой ссылке из резюме
│   │   └── api/
│   │       ├── auth/                  # register, login, demo, logout, me
│   │       ├── sessions/              # start, [id]/answer, [id]/hint, [id]/complete, list
│   │       ├── scenarios/             # GET, POST, DELETE пользовательских сценариев
│   │       ├── learning-plan/         # GET, POST генерации AI-плана обучения, PATCH шага
│   │       ├── analytics/             # GET агрегированной статистики, графиков и ошибок
│   │       ├── ai/transcribe/         # POST серверного распознавания голоса
│   │       ├── telegram/
│   │       │   ├── webhook/route.ts   # Webhook для Telegram-бота (Vercel-ready)
│   │       │   └── setup/route.ts     # Проверка статуса и установка webhook в 1 клик
│   │       └── v1/external/
│   │           └── resume-intake/route.ts # Открытое API для конструктора резюме
│   ├── components/
│   │   ├── layout/                    # AppShell, Sidebar, TopBar, MobileNav, ThemeToggle
│   │   ├── trainer/                   # SessionWorkspace, VoiceRecorder, EvaluationCard, QuizView
│   │   └── charts/                    # ProgressCharts (Recharts)
│   ├── db/
│   │   ├── index.ts                   # Подключение к Neon через @neondatabase/serverless
│   │   └── schema.ts                  # Полная схема таблиц Postgres (Drizzle ORM)
│   └── lib/
│       ├── auth.ts                    # JWT сессии (jose) и хэширование (bcryptjs)
│       ├── methodologies.ts           # Полный справочник 12 методик продаж и 5 форматов интервью
│       ├── adaptive.ts                # Алгоритм адаптивной сложности и расчёта слабых тем
│       ├── ai/
│       │   ├── client.ts              # Серверный AI-клиент (Groq / Gemini / Gateway / Fallback)
│       │   └── prompts.ts             # Системные промпты генерации, уточнений и оценки 0–100
│       └── telegram/
│           └── bot.ts                 # Логика кнопочного Telegram-бота с хранением в Neon
├── scripts/
│   └── telegram-poll.ts               # Локальный запуск Telegram-бота через long polling
└── e2e/
    └── platform.spec.ts               # Сквозные E2E-тесты всех ключевых сценариев
```

---

## 3. Схема базы данных (Lakebase Postgres на Neon)

1. **`users`** — пользователи платформы:
   - `id` (`uuid`, PK), `email` (`text`, unique), `name` (`text`), `password_hash` (`text`), `telegram_chat_id` (`text`, nullable, unique), `preferred_track` (`text`), `adaptive_level` (`integer`, 1..3, по умолчанию 1), `streak_days` (`integer`), `last_practice_at` (`timestamp`), `created_at` (`timestamp`).
2. **`custom_scenarios`** — пользовательские тренировочные сценарии:
   - `id` (`uuid`, PK), `user_id` (`uuid`, FK → `users.id`), `track` (`'sales' | 'interview'`), `title` (`text`), `methodology` (`text`, nullable), `product_name` (`text`), `product_description` (`text`), `target_audience` (`text`), `client_persona` (`text`), `custom_objections` (`text`), `created_at` (`timestamp`).
3. **`resume_intakes`** — данные, принятые по открытому API из внешнего конструктора резюме:
   - `id` (`uuid`, PK), `short_code` (`text`, unique, индекс), `candidate_name` (`text`, nullable), `position` (`text`), `match_percentage` (`integer`), `missing_skills` (`jsonb` — `string[]`), `vacancy_description` (`text`), `claimed_by_user_id` (`uuid`, nullable), `created_at` (`timestamp`).
4. **`training_sessions`** — сессии тренировок и экзаменов (веб + Telegram):
   - `id` (`uuid`, PK), `user_id` (`uuid`, FK → `users.id`, nullable для анонимного Telegram до связки), `telegram_chat_id` (`text`, nullable), `source` (`'web' | 'telegram'`), `track` (`'sales' | 'interview'`), `is_exam` (`boolean`), `exam_duration_sec` (`integer`, nullable), `methodology` (`text`, nullable), `business_sphere` (`text`, nullable), `client_persona` (`text`, nullable), `direction` (`text`, nullable), `specialization` (`text`, nullable), `difficulty` (`'junior' | 'middle' | 'senior'`), `format` (`text`), `vacancy_text` (`text`, nullable), `scenario_id` (`uuid`, nullable), `resume_intake_id` (`uuid`, nullable), `status` (`'active' | 'completed'`), `total_score` (`integer`, nullable), `questions_count` (`integer`), `current_step` (`integer`), `summary_json` (`jsonb`, nullable), `started_at` (`timestamp`), `completed_at` (`timestamp`, nullable).
5. **`session_messages`** — контекст диалога, задания, ответы пользователя и детальные AI-оценки:
   - `id` (`uuid`, PK), `session_id` (`uuid`, FK → `training_sessions.id` ON DELETE CASCADE), `role` (`'assistant' | 'user' | 'evaluation' | 'hint'`), `content` (`text`), `input_mode` (`'text' | 'voice' | 'quiz'`), `quiz_options_json` (`jsonb`, nullable), `score` (`integer`, nullable), `evaluation_json` (`jsonb`, nullable: `{ score, criteria, methodologyChecklist, strengths, weaknesses, improvedExample, recommendation, followUpQuestion }`), `topic_tag` (`text`, nullable), `needs_review` (`boolean`, по умолчанию `false` — включается при `score < 70`), `reviewed_at` (`timestamp`, nullable), `created_at` (`timestamp`).
6. **`learning_plans`** — персональные планы обучения, сформированные AI:
   - `id` (`uuid`, PK), `user_id` (`uuid`, FK → `users.id`), `title` (`text`), `goal_summary` (`text`), `focus_skills` (`jsonb`), `modules_json` (`jsonb` — список модулей со статусом, методикой/темой и параметрами быстрого запуска), `created_at` (`timestamp`), `updated_at` (`timestamp`).
7. **`telegram_sessions`** — состояние интерактивного кнопочного меню Telegram-бота (serverless-safe):
   - `chat_id` (`text`, PK), `user_id` (`uuid`, nullable), `menu_state` (`text`), `draft_config_json` (`jsonb`), `active_session_id` (`uuid`, nullable), `last_bot_message_id` (`integer`, nullable), `updated_at` (`timestamp`).

---

## 4. Спецификация открытого API для внешнего конструктора резюме

### `POST /api/v1/external/resume-intake`
- **Заголовки:** `Content-Type: application/json` (поддерживается CORS `*` для кросс-доменных вызовов; если на сервере задана переменная `EXTERNAL_API_KEY`, проверяется заголовок `X-API-Key`, иначе эндпоинт открыт для прямых интеграций).
- **Тело запроса:**
```json
{
  "position": "Middle Frontend Developer (React / Next.js)",
  "matchPercentage": 68,
  "missingSkills": ["App Router Server Actions", "Оптимизация Web Vitals", "Архитектура микрофронтендов"],
  "vacancyDescription": "Ищем Middle Frontend-разработчика со знанием Next.js 15, TypeScript, SSR...",
  "candidateName": "Алексей"
}
```
- **Ответ (`201 Created`):**
```json
{
  "ok": true,
  "shortCode": "k9Xm2pQ",
  "position": "Middle Frontend Developer (React / Next.js)",
  "matchPercentage": 68,
  "missingSkills": ["App Router Server Actions", "Оптимизация Web Vitals", "Архитектура микрофронтендов"],
  "links": {
    "webTrainerUrl": "https://your-app.vercel.app/r/k9Xm2pQ",
    "telegramBotUrl": "https://t.me/your_trainer_bot?start=r_k9Xm2pQ"
  }
}
```
- `GET /api/v1/external/resume-intake?code=k9Xm2pQ` — возвращает метаданные персонального приглашения для предпросмотра.

---

## 5. Пошаговые инструкции по настройке внешних сервисов

### 5.1. Настройка базы данных Neon (Lakebase Postgres)
1. Перейдите на сайт [https://console.neon.tech](https://console.neon.tech) и войдите в аккаунт (через GitHub или Google).
2. В верхнем левом углу нажмите кнопку **New Project**.
3. В открывшемся окне заполните поля:
   - **Project name:** `ai-skill-trainer`
   - **Postgres version:** `17` или `18`
   - **Cloud provider & Region:** выберите `AWS` и регион `AWS Europe (Frankfurt) — aws-eu-central-1` (или `AWS Asia Pacific (Singapore) — aws-ap-southeast-1`).
4. Нажмите кнопку **Create project**.
5. На экране дашборда проекта найдите карточку **Connection Details** и нажмите кнопку **Connect**:
   - Убедитесь, что переключатель **Connection pooling** включён → скопируйте строку подключения и вставьте её в файл `.env` в переменную `DATABASE_URL`.
   - Выключите переключатель **Connection pooling** → скопируйте прямую строку подключения и вставьте её в `.env` в переменную `DATABASE_URL_UNPOOLED` (она используется для миграций `npx drizzle-kit push`).

### 5.2. Получение бесплатного AI-ключа (Groq или Google Gemini)
**Вариант А — Groq (рекомендуется: высокая скорость + распознавание голоса Whisper):**
1. Откройте [https://console.groq.com](https://console.groq.com) и войдите через Google или GitHub.
2. В левом боковом меню нажмите **API Keys**.
3. Нажмите кнопку **Create API Key** в правом верхнем углу.
4. В поле **Display Name** введите `kalibr-ai-trainer` и нажмите **Submit**.
5. Скопируйте появившийся ключ (начинается с `gsk_...`) — он показывается один раз — и вставьте в `.env` как `GROQ_API_KEY=gsk_...`.

**Вариант Б — Google Gemini (бесплатно через Google AI Studio):**
1. Откройте [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) и войдите в Google-аккаунт.
2. Нажмите синюю кнопку **Create API key**.
3. Выберите **Create API key in new project**.
4. Нажмите **Copy** рядом со сгенерированным ключом (`AIza...`) и запишите его в `.env` как `GEMINI_API_KEY=AIza...`.

### 5.3. Создание Telegram-бота и подключение Webhook
1. Откройте Telegram и найдите официального бота **[@BotFather](https://t.me/BotFather)** (с синей галочкой верификации).
2. Нажмите **Запустить** (`/start`), затем отправьте `/newbot`.
3. Введите отображаемое имя бота, например: `Kalibr AI — Тренажёр навыков`.
4. Введите уникальный `username`, оканчивающийся на `bot`, например: `kalibr_skill_trainer_bot`.
5. Скопируйте выданный HTTP API токен (вида `1234567890:AAH...`) и укажите в `.env`:
   - `TELEGRAM_BOT_TOKEN=1234567890:AAH...`
   - `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME=kalibr_skill_trainer_bot` (без символа `@`).
6. Придумайте секретную строку для защиты вебхука (например, `kalibr_tg_secret_2026`) и запишите её в `TELEGRAM_WEBHOOK_SECRET`.
7. **Для локального запуска** выполните `npm run bot:dev` — бот сразу начнёт отвечать кнопками без настройки вебхука.
8. **После деплоя на Vercel** откройте в вашем приложении раздел **«Интеграции и Бот» (`/integrations`)** и нажмите кнопку **«Подключить Webhook к текущему домену»** (либо система вызовет `setWebhook` автоматически).

### 5.4. Деплой веб-приложения и Telegram-бота на Vercel
1. Откройте [https://vercel.com/new](https://vercel.com/new) и войдите через свой GitHub-аккаунт (`javdatproweb-ops`).
2. В списке **Import Git Repository** найдите репозиторий `ai-skill-trainer` и нажмите **Import**.
3. Раскройте секцию **Environment Variables** и по очереди добавьте переменные из `.env`:
   - `DATABASE_URL` (pooled-строка из Neon)
   - `DATABASE_URL_UNPOOLED` (direct-строка из Neon)
   - `JWT_SECRET` (любая случайная строка от 32 символов)
   - `GROQ_API_KEY` и/или `GEMINI_API_KEY`
   - `TELEGRAM_BOT_TOKEN`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`
   - `NEXT_PUBLIC_APP_URL` (после первого деплоя укажите ваш домен вида `https://ai-skill-trainer-xxx.vercel.app`)
4. Нажмите кнопку **Deploy** и дождитесь завершения сборки (~1 минута).
5. Откройте опубликованный сайт → перейдите на вкладку **«Интеграции и Бот»** → нажмите **«Активировать Telegram Webhook»**. Готово: и веб-тренажёр, и Telegram-бот работают в облаке 24/7!
