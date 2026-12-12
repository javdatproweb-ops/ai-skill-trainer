"use client";

import {
  Briefcase,
  FileText,
  Loader2,
  Play,
  Sparkles,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { SessionWorkspace } from "@/components/trainer/session-workspace";
import {
  DIFFICULTY_LABELS,
  INTERVIEW_DIRECTIONS,
  INTERVIEW_FORMATS,
  type DifficultyLevel,
  type InterviewFormatId,
} from "@/lib/methodologies";
import { cn } from "@/lib/utils";
import type { TrainingSessionDTO } from "@/types/trainer";

const SAMPLE_VACANCY = `Middle Fullstack / Frontend Developer (Next.js + PostgreSQL)
Задачи: разработка высоконагруженного B2B SaaS-кабинета на Next.js 15 (App Router, React 19, TypeScript), проектирование REST API, оптимизация SQL-запросов в PostgreSQL (Drizzle ORM), интеграция с внешними вебхуками и покрытие критических сценариев E2E-тестами Playwright.
Требования: уверенное понимание SSR/RSC, индексов в Postgres, JWT-авторизации и защиты от XSS/CSRF/IDOR.`;

function InterviewTrainerInner() {
  const searchParams = useSearchParams();
  const initialSpec = searchParams.get("skill") ?? "";

  const [modeTab, setModeTab] = useState<"catalog" | "vacancy">("catalog");
  const [directionId, setDirectionId] = useState(INTERVIEW_DIRECTIONS[0].id);
  const currentDir =
    INTERVIEW_DIRECTIONS.find((d) => d.id === directionId) ??
    INTERVIEW_DIRECTIONS[0];

  const [specialization, setSpecialization] = useState(
    initialSpec || currentDir.specializations[0]
  );
  const [customTopic, setCustomTopic] = useState(initialSpec);
  const [difficultyMode, setDifficultyMode] = useState<
    DifficultyLevel | "adaptive"
  >("adaptive");
  const [format, setFormat] = useState<InterviewFormatId>("live_interview");
  const [questionsCount, setQuestionsCount] = useState(3);
  const [vacancyText, setVacancyText] = useState("");

  const [session, setSession] = useState<TrainingSessionDTO | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleDirectionChange(nextId: string) {
    setDirectionId(nextId);
    const found = INTERVIEW_DIRECTIONS.find((d) => d.id === nextId);
    if (found && !customTopic.trim()) {
      setSpecialization(found.specializations[0]);
    }
  }

  async function startInterview() {
    if (modeTab === "vacancy" && vacancyText.trim().length < 25) {
      setError("Вставьте описание вакансии (минимум 25 символов)");
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "interview",
          direction: currentDir.title,
          specialization: customTopic.trim() || specialization,
          difficulty: difficultyMode,
          format,
          questionsCount,
          vacancyText: modeTab === "vacancy" ? vacancyText.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить собеседование");
        return;
      }
      setSession(data.session);
    } catch {
      setError("Сервер собеседований временно недоступен");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Направление 2 · Подготовка к собеседованиям</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Симулятор интервью в 5 форматах и подготовка по вакансии
          </h1>
        </div>

        {/* Переключатель: По специализации / По тексту вакансии */}
        {!session && (
          <div className="inline-flex rounded-xl border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setModeTab("catalog")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                modeTab === "catalog"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              По направлению и навыку
            </button>
            <button
              type="button"
              data-testid="vacancy-tab-button"
              onClick={() => setModeTab("vacancy")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                modeTab === "vacancy"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>По конкретной вакансии</span>
            </button>
          </div>
        )}
      </div>

      {session ? (
        <SessionWorkspace
          session={session}
          onSessionUpdate={setSession}
          onReset={() => setSession(null)}
        />
      ) : (
        <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-5">
          {modeTab === "vacancy" ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="vacancy-textarea"
                  className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Описание целевой вакансии
                </label>
                <button
                  type="button"
                  onClick={() => setVacancyText(SAMPLE_VACANCY)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Подставить пример вакансии</span>
                </button>
              </div>
              <textarea
                id="vacancy-textarea"
                data-testid="vacancy-textarea"
                rows={5}
                value={vacancyText}
                onChange={(e) => setVacancyText(e.target.value)}
                placeholder="Вставьте полный текст вакансии с hh.ru, LinkedIn или карьерного сайта — AI извлечёт стек, требования, грейд и проведёт целевое собеседование..."
                className="w-full rounded-xl border border-border bg-surface-elevated p-3.5 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="interview-direction"
                  className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  1. Профессиональное направление
                </label>
                <select
                  id="interview-direction"
                  value={directionId}
                  onChange={(e) => handleDirectionChange(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-xs font-medium text-foreground"
                >
                  {INTERVIEW_DIRECTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="interview-specialization"
                  className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  2. Специализация или узкий навык
                </label>
                <select
                  id="interview-specialization"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-xs font-medium text-foreground"
                >
                  {currentDir.specializations.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="Или укажите точный навык (например: Индексы PostgreSQL, Event Loop)..."
                  className="mt-2 w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>
          )}

          {/* 5 форматов тренировки */}
          <div>
            <label className="block mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Формат прохождения собеседования (5 режимов)
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {INTERVIEW_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`interview-format-${f.id}`}
                  onClick={() => setFormat(f.id)}
                  className={cn(
                    "rounded-xl border p-3.5 text-left transition-colors",
                    format === f.id
                      ? "border-primary bg-primary-soft"
                      : "border-border bg-surface-elevated hover:bg-muted"
                  )}
                >
                  <div className="text-xs font-bold text-foreground">
                    {f.title}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-muted-foreground">
                    {f.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Сложность и число вопросов */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="interview-difficulty"
                className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Уровень сложности (Грейд)
              </label>
              <select
                id="interview-difficulty"
                value={difficultyMode}
                onChange={(e) =>
                  setDifficultyMode(
                    e.target.value as DifficultyLevel | "adaptive"
                  )
                }
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-foreground"
              >
                <option value="adaptive">
                  Адаптивный грейд (автоподбор по результатам)
                </option>
                {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                  (lvl) => (
                    <option key={lvl} value={lvl}>
                      {DIFFICULTY_LABELS[lvl].title}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <span className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Количество вопросов в сессии
              </span>
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs">
                <span className="text-muted-foreground">Вопросов / шагов:</span>
                <div className="flex items-center gap-1.5">
                  {[2, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuestionsCount(n)}
                      className={cn(
                        "rounded px-2.5 py-0.5 font-mono text-xs font-bold",
                        questionsCount === n
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {error}
            </div>
          )}

          <button
            type="button"
            data-testid="start-interview-session"
            disabled={starting}
            onClick={startInterview}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {starting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>AI готовит программу интервью...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>
                  {modeTab === "vacancy"
                    ? "Сформировать индивидуальное собеседование по вакансии"
                    : "Начать тренировку собеседования"}
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export default function InterviewTrainerPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Загрузка симулятора собеседований...
        </div>
      }
    >
      <InterviewTrainerInner />
    </Suspense>
  );
}
