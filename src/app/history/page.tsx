"use client";

import { ChevronDown, ChevronUp, History } from "lucide-react";
import { useEffect, useState } from "react";
import { EvaluationCard } from "@/components/trainer/evaluation-card";
import { cn, formatDateTimeRu } from "@/lib/utils";
import type { TrainingSessionDTO } from "@/types/trainer";

export default function HistoryPage() {
  const [sessions, setSessions] = useState<TrainingSessionDTO[]>([]);
  const [filterTrack, setFilterTrack] = useState<"all" | "sales" | "interview">(
    "all"
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/sessions", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            sessions?: TrainingSessionDTO[];
          };
          if (active && data.sessions) {
            setSessions(data.sessions);
            if (data.sessions.length > 0) {
              setExpandedId(data.sessions[0].id);
            }
          }
        }
      } catch {
        // Пусто до старта БД
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const visible = sessions.filter(
    (s) => filterTrack === "all" || s.track === filterTrack
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Архив и разбор ответов</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            История тренировок и экзаменов
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          {(
            [
              { id: "all", label: "Все" },
              { id: "sales", label: "Продажи" },
              { id: "interview", label: "Собеседования" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterTrack(f.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                filterTrack === f.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Загрузка истории сессий...
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Завершённых или активных сессий по выбранному фильтру пока нет.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((s) => {
            const isOpen = expandedId === s.id;
            return (
              <div
                key={s.id}
                className="rounded-2xl border border-border bg-surface overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : s.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-muted/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-primary-soft px-2 py-0.5 font-mono text-xs font-bold text-primary">
                        {s.track === "sales"
                          ? `Продажи · ${s.methodology ?? "Сценарий"}`
                          : `Интервью · ${s.specialization ?? s.direction}`}
                      </span>
                      {s.isExam && (
                        <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-accent">
                          ЭКЗАМЕН
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatDateTimeRu(s.startedAt)}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Формат: {s.format} · Грейд: {s.difficulty.toUpperCase()} ·
                      Статус:{" "}
                      {s.status === "completed" ? "Завершена" : "В процессе"}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="rounded-lg border border-border bg-surface-elevated px-3 py-1 font-mono text-sm font-bold tabular-nums">
                      {s.totalScore ?? "—"}/100
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-surface-elevated/40 p-4 sm:p-5 space-y-3">
                    {s.messages.map((m) =>
                      m.role === "evaluation" && m.evaluation ? (
                        <EvaluationCard key={m.id} evaluation={m.evaluation} />
                      ) : (
                        <div
                          key={m.id}
                          className="rounded-xl border border-border bg-surface p-3.5 text-xs"
                        >
                          <div className="font-semibold text-muted-foreground mb-1">
                            {m.role === "user"
                              ? "Ваш ответ"
                              : m.role === "hint"
                                ? "Подсказка"
                                : "Задание AI"}
                          </div>
                          <div className="whitespace-pre-line text-foreground leading-relaxed">
                            {m.content}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
