# CONTEXT_SNAPSHOT — Kalibr AI (`ai-skill-trainer`)

> Этот файл обновляется по ходу реализации проекта, чтобы при достижении 60% контекстного окна сохранить все архитектурные решения, статус БД и прогресс по `tasks.md` перед вызовом `/compact`.

## 1. Папка и репозиторий
- **Рабочая директория проекта:** `d:\Жавдат\ai-skill-trainer`
- **GitHub аккаунт:** `javdatproweb-ops`
- **Целевой репозиторий:** `https://github.com/javdatproweb-ops/ai-skill-trainer`
- **Документация:** `prd.md`, `spec.md`, `tasks.md`

## 2. Архитектура
- **Стек:** Next.js 15+ (App Router, React 19, TypeScript), Tailwind CSS v4, `lucide-react`, `recharts`, `next-themes`
- **БД:** Lakebase Postgres на Neon (`drizzle-orm` + `drizzle-kit` + `@neondatabase/serverless`)
- **Авторизация:** `bcryptjs` + `jose` (`HttpOnly` cookie `kalibr_session`)
- **AI:** Серверный мультипровайдер (`GROQ_API_KEY` -> `GEMINI_API_KEY` -> `NEON_AI_GATEWAY` -> Keyless Cloud OpenAI fallback + экспертный рубрикатор)
- **Telegram-бот:** `POST /api/telegram/webhook` (кнопочный UI на `inline_keyboard`, стейт в `telegram_sessions` в Neon) + `scripts/telegram-poll.ts` для локального запуска
- **Внешнее API резюме:** `POST /api/v1/external/resume-intake` -> короткие ссылки `/r/[code]` и `https://t.me/<bot>?start=r_[code]`

## 3. Текущий статус
- Созданы `prd.md`, `spec.md`, `tasks.md`.
- Выполняется **Шаг 1 (1.1–1.5)**: Визуальная часть приложения и первый пуш в GitHub.
