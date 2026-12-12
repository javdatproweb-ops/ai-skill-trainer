"use client";

import {
  ArrowRight,
  CheckSquare,
  Compass,
  Loader2,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { LearningPlanDTO } from "@/types/trainer";

export default function LearningPlanPage() {
  const [plan, setPlan] = useState<LearningPlanDTO | null>(null);
  const [goalInput, setGoalInput] = useState(
    "Уверенно закрывать B2B-возражения по методикам PAS/PASTOR и пройти собеседование на Middle+ грейд"
  );
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/learning-plan", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { plan?: LearningPlanDTO | null };
          if (active) setPlan(data.plan ?? null);
        }
      } catch {
        // Игнорируем ошибку до старта БД
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function generatePlan() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/learning-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goalInput }),
      });
      const data = (await res.json()) as {
        plan?: LearningPlanDTO;
        error?: string;
      };
      if (!res.ok || !data.plan) {
        setError(data.error ?? "Не удалось сформировать учебный план");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Ошибка обращения к AI-планировщику");
    } finally {
      setGenerating(false);
    }
  }

  async function toggleModule(moduleId: string, completed: boolean) {
    if (!plan) return;
    try {
      const res = await fetch("/api/learning-plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id, moduleId, completed }),
      });
      if (res.ok) {
        const data = (await res.json()) as { plan?: LearningPlanDTO };
        if (data.plan) setPlan(data.plan);
      }
    } catch {
      // Игнорируем
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Индивидуальная траектория</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Персональный план обучения, сформированный AI
        </h1>
      </div>

      {/* Генератор / обновление плана */}
      <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
        <label
          htmlFor="plan-goal-input"
          className="block text-xs font-bold uppercase tracking-wider text-muted-foreground"
        >
          Ваша карьерная или коммерческая цель (AI также учтёт историю ваших ошибок)
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="plan-goal-input"
            type="text"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            className="flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
          />
          <button
            type="button"
            data-testid="generate-plan-button"
            disabled={generating}
            onClick={generatePlan}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>AI строит маршрут...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {plan ? "Пересобрать AI-план" : "Сформировать AI-план"}
                </span>
              </>
            )}
          </button>
        </div>
        {error && (
          <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Загрузка плана обучения...
        </div>
      ) : !plan ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Нажмите «Сформировать AI-план» выше — система проанализирует ваши
          результаты, слабые методики и соберёт пошаговую программу тренировок.
        </div>
      ) : (
        <div data-testid="learning-plan-view" className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-2">
            <h2 className="text-lg font-bold">{plan.title}</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {plan.goalSummary}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {plan.focusSkills.map((sk) => (
                <span
                  key={sk}
                  className="rounded-md bg-primary-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-primary"
                >
                  {sk}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            {plan.modules.map((mod, idx) => (
              <div
                key={mod.id}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-surface p-4"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleModule(mod.id, !mod.completed)}
                    aria-label={
                      mod.completed
                        ? "Отметить невыполненным"
                        : "Отметить выполненным"
                    }
                    className="mt-0.5 text-primary"
                  >
                    {mod.completed ? (
                      <CheckSquare className="h-5 w-5 text-success" />
                    ) : (
                      <Square className="h-5 w-5 text-muted-foreground" />
                    )}
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-muted-foreground">
                        Модуль 0{idx + 1}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold">
                        {mod.targetSkill}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        ~{mod.estimatedMinutes} мин · {mod.difficulty.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold">{mod.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {mod.rationale}
                    </p>
                  </div>
                </div>

                <Link
                  href={
                    mod.track === "sales"
                      ? `/sales?methodology=${encodeURIComponent(mod.targetSkill)}`
                      : `/interview?skill=${encodeURIComponent(mod.targetSkill)}`
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
                >
                  <span>Начать модуль</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
