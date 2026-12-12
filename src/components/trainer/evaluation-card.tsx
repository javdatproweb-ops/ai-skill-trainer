"use client";

import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  MinusCircle,
  Sparkles,
} from "lucide-react";
import { cn, formatScoreBadge } from "@/lib/utils";
import type { AnswerEvaluation } from "@/types/trainer";

export function EvaluationCard({
  evaluation,
}: {
  evaluation: AnswerEvaluation;
}) {
  const badge = formatScoreBadge(evaluation.score);

  return (
    <div
      data-testid="evaluation-card"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4 shadow-xs"
    >
      {/* Верхняя шапка с оценкой 0-100 */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Объективная AI-оценка ответа
          </div>
          <div className="mt-1 text-sm font-semibold text-foreground">
            {evaluation.verdict}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-semibold",
              badge.tone === "emerald" && "bg-success-soft text-success",
              badge.tone === "amber" && "bg-accent-soft text-accent",
              badge.tone === "rose" && "bg-danger-soft text-danger"
            )}
          >
            {badge.label}
          </span>
          <div
            data-testid="evaluation-score"
            className="flex items-baseline gap-1 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 font-mono tabular-nums"
          >
            <span className="text-xl font-bold text-foreground">
              {evaluation.score}
            </span>
            <span className="text-xs text-muted-foreground">/ 100</span>
          </div>
        </div>
      </div>

      {/* Аргументация */}
      <p className="text-sm leading-relaxed text-muted-foreground">
        {evaluation.argumentation}
      </p>

      {/* Критерии */}
      {evaluation.criteria.length > 0 && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {evaluation.criteria.map((c) => (
            <div
              key={c.name}
              className="rounded-lg border border-border bg-surface-elevated p-2.5"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{c.name}</span>
                <span className="font-mono tabular-nums text-primary">
                  {c.score}/100
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, Math.max(4, c.score))}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">
                {c.comment}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Проверка шагов методики продаж */}
      {evaluation.methodologyChecklist &&
        evaluation.methodologyChecklist.length > 0 && (
          <div className="rounded-lg border border-border bg-surface-elevated p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Проверка соблюдения структуры методики
            </div>
            <div className="space-y-1.5">
              {evaluation.methodologyChecklist.map((step) => (
                <div
                  key={`${step.code}-${step.title}`}
                  className="flex items-start gap-2 text-xs"
                >
                  {step.status === "done" ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                  ) : step.status === "partial" ? (
                    <MinusCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <span className="font-mono font-bold text-foreground">
                      [{step.code}]
                    </span>{" "}
                    <span className="font-semibold text-foreground">
                      {step.title}:
                    </span>{" "}
                    <span className="text-muted-foreground">{step.feedback}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Сильные и слабые стороны */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs font-semibold text-success">
            Сильные стороны ответа
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground list-disc pl-4">
            {evaluation.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs font-semibold text-danger">
            Зоны роста и пробелы
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground list-disc pl-4">
            {evaluation.weaknesses.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Рекомендации */}
      {evaluation.recommendations.length > 0 && (
        <div className="rounded-lg border border-border bg-primary-soft/50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Персональные рекомендации</span>
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-foreground list-disc pl-4">
            {evaluation.recommendations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Улучшенный эталонный вариант */}
      <div
        data-testid="improved-example"
        className="rounded-lg border border-primary/30 bg-surface-elevated p-3.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Эталонный улучшенный вариант ответа</span>
        </div>
        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-foreground">
          {evaluation.improvedExample}
        </p>
      </div>
    </div>
  );
}
