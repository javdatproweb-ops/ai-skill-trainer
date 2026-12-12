"use client";

import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Play,
  Target,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SessionWorkspace } from "@/components/trainer/session-workspace";
import type { TrainingSessionDTO } from "@/types/trainer";

interface ResumeIntakePayload {
  id: string;
  shortCode: string;
  candidateName?: string | null;
  position: string;
  matchPercentage: number;
  missingSkills: string[];
  vacancyDescription: string;
  telegramBotUrl: string;
}

export default function ResumeGapLandingPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;

  const [intake, setIntake] = useState<ResumeIntakePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingSkill, setStartingSkill] = useState<string | null>(null);
  const [session, setSession] = useState<TrainingSessionDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchIntake() {
      try {
        const res = await fetch(
          `/api/v1/external/resume-intake?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as {
          intake?: ResumeIntakePayload;
          error?: string;
        };
        if (active) {
          if (res.ok && data.intake) {
            setIntake(data.intake);
          } else {
            setError(data.error ?? "Персональная ссылка не найдена");
          }
        }
      } catch {
        if (active) setError("Ошибка загрузки данных резюме");
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchIntake();
    return () => {
      active = false;
    };
  }, [code]);

  async function launchGapTraining(focusSkill?: string) {
    if (!intake) return;
    setStartingSkill(focusSkill ?? "ALL");
    setError(null);
    try {
      const targetSkills = focusSkill
        ? [focusSkill]
        : intake.missingSkills;
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "interview",
          direction: "Персональная подготовка по резюме",
          specialization: `${intake.position} — Пробелы: ${targetSkills.join(", ")}`,
          difficulty: intake.matchPercentage >= 75 ? "senior" : "middle",
          format: "live_interview",
          questionsCount: Math.min(5, Math.max(2, targetSkills.length)),
          vacancyText: `Должность: ${intake.position}. Совпадение резюме: ${intake.matchPercentage}%. Недостающие навыки для прицельной проверки: ${targetSkills.join(", ")}.\nОписание вакансии:\n${intake.vacancyDescription}`,
          resumeIntakeId: intake.id,
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить тренировку по пробелам");
        return;
      }
      setSession(data.session);
    } finally {
      setStartingSkill(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-10 text-center text-xs text-muted-foreground">
        Загрузка вашей персональной программы из конструктора резюме...
      </div>
    );
  }

  if (!intake) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-border bg-surface p-6 space-y-3 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-danger" />
        <h1 className="text-base font-bold">Ссылка не найдена</h1>
        <p className="text-xs text-muted-foreground">
          {error ?? "Проверьте корректность короткой ссылки из конструктора резюме."}
        </p>
      </div>
    );
  }

  if (session) {
    return (
      <SessionWorkspace
        session={session}
        onSessionUpdate={setSession}
        onReset={() => setSession(null)}
      />
    );
  }

  return (
    <div
      data-testid="resume-gap-landing"
      className="max-w-3xl mx-auto space-y-5"
    >
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <Target className="h-3.5 w-3.5" />
              <span>Персональный трек по итогам анализа резюме</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold">{intake.position}</h1>
            {intake.candidateName && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Кандидат: {intake.candidateName}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-right font-mono tabular-nums">
            <div className="text-[11px] text-muted-foreground">
              Совпадение с вакансией
            </div>
            <div className="text-xl font-bold text-primary">
              {intake.matchPercentage}%
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Выявленные недостающие навыки (нажмите для точечной тренировки):
          </div>
          <div className="flex flex-wrap gap-2">
            {intake.missingSkills.map((skill) => (
              <button
                key={skill}
                type="button"
                disabled={startingSkill !== null}
                onClick={() => launchGapTraining(skill)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                {startingSkill === skill ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                <span>{skill}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs text-muted-foreground whitespace-pre-line">
          <div className="font-bold text-foreground mb-1">
            Контекст целевой вакансии:
          </div>
          {intake.vacancyDescription}
        </div>

        {error && (
          <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            data-testid="start-all-gaps-button"
            disabled={startingSkill !== null}
            onClick={() => launchGapTraining()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {startingSkill === "ALL" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Начать комплексную тренировку по всем пробелам</span>
          </button>

          <a
            href={intake.telegramBotUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-3 text-xs font-semibold hover:bg-muted transition-colors"
          >
            <span>Пройти в Telegram-боте</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
