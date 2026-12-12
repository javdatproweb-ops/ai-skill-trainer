# CONTEXT_SNAPSHOT — Kalibr AI (`ai-skill-trainer`)

> Актуальный снимок состояния проекта по итогам полной реализации всех 6 шагов `tasks.md`.

## 1. Папка, БД и GitHub
- **Рабочая директория проекта:** `d:\Жавдат\ai-skill-trainer`
- **GitHub репозиторий:** `https://github.com/javdatproweb-ops/ai-skill-trainer` (аккаунт `javdatproweb-ops`)
- **Облачная БД Neon (Lakebase Postgres):** проект `ai-skill-trainer` (`bold-dust-39918507`, регион `aws-eu-central-1`, PostgreSQL 18).
  - Схема из 7 таблиц применена через `drizzle-kit push` (`users`, `custom_scenarios`, `resume_intakes`, `training_sessions`, `session_messages`, `learning_plans`, `telegram_sessions`).
- **Документация:** `prd.md`, `spec.md`, `tasks.md`, `README.md`.

## 2. Реализованный функционал (100% готовность к Vercel)
- **Визуальная часть и UX:** Авторский интерфейс Data-Dense Editorial Workspace (`Manrope` + `JetBrains Mono`), адаптивная навигация (Sidebar + Mobile Nav), светлая и тёмная темы (`next-themes`), личный кабинет и JWT-авторизация (`bcryptjs` + `jose`).
- **Тренажёр продаж и маркетинга (`/sales`):** Все 12 методик (`PAS`, `AIDA`, `BAB`, `4P`, `4U`, `FAB`, `ACCA`, `PASTOR`, `QUEST`, `SLAP`, `STAR`, `HSO`), 4 формата, 4 психотипа клиента, проверка каждого шага методики и демонстрация эталона.
- **Подготовка к собеседованиям (`/interview`):** 5 форматов (свободный ответ, тест с вариантами A/B/C/D, симуляция реального интервью с уточняющими вопросами, кейсы, поиск и исправление ошибок `bug_hunt`) + генерация индивидуального интервью по описанию конкретной вакансии.
- **Общий функционал:** Голосовой ввод (Web Speech API + `/api/ai/transcribe`), 100-балльная шкала оценки, Дашборд с графиками `Recharts`, История тренировок, Адаптивная сложность, Работа над ошибками (`score < 70`), Персональный AI-план обучения (`/plan`), Режим экзамена с таймером и без подсказок (`/exam`), База знаний (`/knowledge`), Свои сценарии (`/scenarios`).
- **Telegram-бот и открытое API конструктора резюме:**
  - Кнопочный бот на `inline_keyboard` без текстовых команд: `POST /api/telegram/webhook` (для Vercel) + `npm run bot:dev` (`scripts/telegram-poll.ts`).
  - Открытое API: `POST /api/v1/external/resume-intake` → короткие персональные ссылки `/r/[code]` и `https://t.me/<bot>?start=r_[code]`.

## 3. Проверки качества
- `npm run lint` (ESLint 9) — 0 ошибок.
- `npm run typecheck` (`tsc --noEmit`) — 0 ошибок.
- `npm run build` (Next.js production build) — успешно.
- `npm run test:e2e` (Playwright, 4 сквозных сценария на реальной БД Neon) — 4/4 пройдено.
