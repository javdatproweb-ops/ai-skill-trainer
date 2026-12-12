"use client";

import { Loader2, ShieldAlert, Timer } from "lucide-react";
import { useState } from "react";
import { SessionWorkspace } from "@/components/trainer/session-workspace";
import {
  INTERVIEW_DIRECTIONS,
  SALES_METHODOLOGIES,
  type DifficultyLevel,
  type SalesMethodologyId,
} from "@/lib/methodologies";
import { cn } from "@/lib/utils";
import type { TrainingSessionDTO } from "@/types/trainer";

export default function ExamPage() {
  const [track, setTrack] = useState<"sales" | "interview">("sales");
  const [methodology, setMethodology] = useState<SalesMethodologyId>("PAS");
  const [specialization, setSpecialization] = useState(
    INTERVIEW_DIRECTIONS[0].specializations[0]
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("middle");
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [questionsCount, setQuestionsCount] = useState(3);
  const [session, setSession] = useState<TrainingSessionDTO | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startExam() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          isExam: true,
          examDurationSec: durationMinutes * 60,
          methodology: track === "sales" ? methodology : undefined,
          businessSphere:
            track === "sales" ? "B2B SaaS и корпоративные продажи" : undefined,
          clientPersona: track === "sales" ? "skeptical" : undefined,
          direction:
            track === "interview" ? "Экзаменационная аттестация" : undefined,
          specialization: track === "interview" ? specialization : undefined,
          format:
            track === "sales" ? "objection_handling" : "live_interview",
          difficulty,
          questionsCount,
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить экзамен");
        return;
      }
      setSession(data.session);
    } catch {
      setError("Сервер экзамена временно недоступен");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Аттестационный режим</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Режим экзамена с таймером и без подсказок
        </h1>
      </div>

      {session ? (
        <SessionWorkspace
          session={session}
          onSessionUpdate={setSession}
          onReset={() => setSession(null)}
        />
      ) : (
        <div className="max-w-3xl rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-accent/40 bg-accent-soft/40 p-3.5 text-xs">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <div className="font-bold text-foreground">
                Правила экзаменационной сессии
              </div>
              <p className="text-muted-foreground">
                Во время экзамена кнопка тактических подсказок отключена, работает
                жёсткий таймер обратного отсчёта. По истечении времени сессия
                автоматически закрывается с формированием итоговой ведомости.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTrack("sales")}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-colors",
                track === "sales"
                  ? "border-primary bg-primary-soft"
                  : "border-border bg-surface-elevated hover:bg-muted"
              )}
            >
              <div className="text-xs font-bold">Экзамен по продажам</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Скептичный ЛПР, проверка методики и аргументации
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTrack("interview")}
              className={cn(
                "rounded-xl border p-3.5 text-left transition-colors",
                track === "interview"
                  ? "border-primary bg-primary-soft"
                  : "border-border bg-surface-elevated hover:bg-muted"
              )}
            >
              <div className="text-xs font-bold">Экзамен-собеседование</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Серия профильных вопросов с проверкой глубины
              </div>
            </button>
          </div>

          {track === "sales" ? (
            <div>
              <label
                htmlFor="exam-method"
                className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Проверяемая методика продаж
              </label>
              <select
                id="exam-method"
                value={methodology}
                onChange={(e) =>
                  setMethodology(e.target.value as SalesMethodologyId)
                }
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-xs font-medium text-foreground"
              >
                {SALES_METHODOLOGIES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label
                htmlFor="exam-spec"
                className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Специализация экзамена
              </label>
              <select
                id="exam-spec"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-xs font-medium text-foreground"
              >
                {INTERVIEW_DIRECTIONS.flatMap((d) => d.specializations).map(
                  (sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  )
                )}
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="exam-grade"
                className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Уровень (Грейд)
              </label>
              <select
                id="exam-grade"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as DifficultyLevel)
                }
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
              >
                <option value="junior">Junior</option>
                <option value="middle">Middle</option>
                <option value="senior">Senior</option>
              </select>
            </div>

            <div>
              <span className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Лимит таймера
              </span>
              <div className="flex gap-1.5">
                {[5, 10, 15].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setDurationMinutes(min)}
                    className={cn(
                      "flex-1 rounded-lg border py-2 font-mono text-xs font-bold",
                      durationMinutes === min
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface-elevated text-foreground"
                    )}
                  >
                    {min} мин
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Билетов в экзамене
              </span>
              <div className="flex gap-1.5">
                {[2, 3, 5].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionsCount(cnt)}
                    className={cn(
                      "flex-1 rounded-lg border py-2 font-mono text-xs font-bold",
                      questionsCount === cnt
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface-elevated text-foreground"
                    )}
                  >
                    {cnt}
                  </button>
                ))}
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
            data-testid="start-exam-button"
            disabled={starting}
            onClick={startExam}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {starting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Подготовка экзаменационных билетов...</span>
              </>
            ) : (
              <>
                <Timer className="h-4 w-4" aria-hidden="true" />
                <span>Начать экзамен ({durationMinutes}:00 без подсказок)</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
