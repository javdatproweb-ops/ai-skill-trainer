"use client";

import {
  BookOpen,
  FilePlus2,
  Loader2,
  Play,
  Sliders,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SessionWorkspace } from "@/components/trainer/session-workspace";
import {
  BUSINESS_SPHERES,
  CLIENT_PERSONAS,
  DIFFICULTY_LABELS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
  type ClientPersonaId,
  type DifficultyLevel,
  type SalesFormatId,
  type SalesMethodologyId,
} from "@/lib/methodologies";
import { cn } from "@/lib/utils";
import type { CustomScenarioDTO, TrainingSessionDTO } from "@/types/trainer";

function SalesTrainerInner() {
  const searchParams = useSearchParams();
  const initialMethod =
    (searchParams.get("methodology") as SalesMethodologyId | null) ?? "PAS";
  const initialScenarioId = searchParams.get("scenarioId") ?? "";

  const [methodology, setMethodology] = useState<SalesMethodologyId>(
    SALES_METHODOLOGIES.some((m) => m.id === initialMethod)
      ? initialMethod
      : "PAS"
  );
  const [businessSphere, setBusinessSphere] = useState(BUSINESS_SPHERES[0]);
  const [customSphere, setCustomSphere] = useState("");
  const [difficultyMode, setDifficultyMode] = useState<
    DifficultyLevel | "adaptive"
  >("adaptive");
  const [format, setFormat] = useState<SalesFormatId>("client_dialog");
  const [clientPersona, setClientPersona] =
    useState<ClientPersonaId>("skeptical");
  const [questionsCount, setQuestionsCount] = useState(3);
  const [scenarios, setScenarios] = useState<CustomScenarioDTO[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] =
    useState(initialScenarioId);

  const [session, setSession] = useState<TrainingSessionDTO | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedMethodSpec =
    SALES_METHODOLOGIES.find((m) => m.id === methodology) ??
    SALES_METHODOLOGIES[0];

  useEffect(() => {
    let active = true;
    async function loadScenarios() {
      try {
        const res = await fetch("/api/scenarios?track=sales");
        if (res.ok) {
          const data = (await res.json()) as { scenarios?: CustomScenarioDTO[] };
          if (active && data.scenarios) {
            setScenarios(data.scenarios);
          }
        }
      } catch {
        // Игнорируем ошибку до старта БД
      }
    }
    loadScenarios();
    return () => {
      active = false;
    };
  }, []);

  async function startSalesSession() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "sales",
          methodology,
          businessSphere: customSphere.trim() || businessSphere,
          difficulty: difficultyMode,
          format,
          clientPersona,
          questionsCount,
          scenarioId: selectedScenarioId || undefined,
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить тренировку продаж");
        return;
      }
      setSession(data.session);
    } catch {
      setError("Сервер генерации заданий временно недоступен");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Направление 1 · Продажи и маркетинг</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Тренажёр по 12 методикам продаж и копирайтинга
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Свой сценарий продукта</span>
          </Link>
          <Link
            href="/knowledge"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Шпаргалка по методикам</span>
          </Link>
        </div>
      </div>

      {session ? (
        <SessionWorkspace
          session={session}
          onSessionUpdate={setSession}
          onReset={() => setSession(null)}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Левая панель параметров (2 колонки) */}
          <div className="lg:col-span-2 space-y-5 rounded-2xl border border-border bg-surface p-5">
            {/* Выбор 1 из 12 методик */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  1. Выберите методику (12 формул)
                </label>
                <span className="font-mono text-xs text-primary font-semibold">
                  Выбрано: {methodology}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {SALES_METHODOLOGIES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`method-${m.id}`}
                    onClick={() => setMethodology(m.id)}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition-colors",
                      methodology === m.id
                        ? "border-primary bg-primary-soft text-foreground"
                        : "border-border bg-surface-elevated hover:bg-muted"
                    )}
                  >
                    <div className="font-mono text-xs font-bold text-primary">
                      {m.id}
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                      {m.russianSubtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Формат тренировки */}
            <div>
              <label className="block mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                2. Формат тренировки
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {SALES_FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`sales-format-${f.id}`}
                    onClick={() => setFormat(f.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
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

            {/* Характер клиента */}
            <div>
              <label className="block mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                3. Характер AI-клиента
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {CLIENT_PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`persona-${p.id}`}
                    onClick={() => setClientPersona(p.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      clientPersona === p.id
                        ? "border-primary bg-primary-soft"
                        : "border-border bg-surface-elevated hover:bg-muted"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{p.title}</span>
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground border border-border">
                        {p.badge}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      {p.behavior}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Сфера бизнеса, сценарий и уровень сложности */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="business-sphere"
                  className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  4. Сфера бизнеса
                </label>
                <select
                  id="business-sphere"
                  value={businessSphere}
                  onChange={(e) => setBusinessSphere(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-foreground"
                >
                  {BUSINESS_SPHERES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customSphere}
                  onChange={(e) => setCustomSphere(e.target.value)}
                  placeholder="Или впишите свою нишу / продукт..."
                  className="mt-2 w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground"
                />
              </div>

              <div>
                <label
                  htmlFor="sales-difficulty"
                  className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  5. Сложность и количество раундов
                </label>
                <select
                  id="sales-difficulty"
                  value={difficultyMode}
                  onChange={(e) =>
                    setDifficultyMode(
                      e.target.value as DifficultyLevel | "adaptive"
                    )
                  }
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-foreground"
                >
                  <option value="adaptive">
                    Адаптивная (по вашим прошлым результатам)
                  </option>
                  {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                    (lvl) => (
                      <option key={lvl} value={lvl}>
                        {DIFFICULTY_LABELS[lvl].title}
                      </option>
                    )
                  )}
                </select>

                <div className="mt-2 flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs">
                  <span className="text-muted-foreground">Шагов в сессии:</span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuestionsCount(n)}
                        className={cn(
                          "rounded px-2 py-0.5 font-mono text-xs font-bold",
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

            {/* Пользовательский сценарий (если созданы) */}
            {scenarios.length > 0 && (
              <div>
                <label
                  htmlFor="custom-scenario-select"
                  className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Либо используйте ваш собственный сценарий продукта
                </label>
                <select
                  id="custom-scenario-select"
                  value={selectedScenarioId}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
                >
                  <option value="">Стандартная генерация AI по сфере</option>
                  {scenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.title} — {sc.productName} ({sc.targetAudience})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <div className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
                {error}
              </div>
            )}

            <button
              type="button"
              data-testid="start-sales-session"
              disabled={starting}
              onClick={startSalesSession}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {starting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>AI формирует клиентский кейс...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Начать тренировку по методике {methodology}</span>
                </>
              )}
            </button>
          </div>

          {/* Правая карточка структуры выбранной методики */}
          <aside className="rounded-2xl border border-border bg-surface p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Sliders className="h-4 w-4" aria-hidden="true" />
              <span>Памятка по выбранной методике</span>
            </div>

            <div>
              <h2 className="text-base font-bold">{selectedMethodSpec.name}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {selectedMethodSpec.summary}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Обязательные шаги ответа
              </div>
              {selectedMethodSpec.steps.map((st) => (
                <div
                  key={`${st.code}-${st.title}`}
                  className="rounded-lg border border-border bg-surface-elevated p-2.5"
                >
                  <div className="text-xs font-bold">
                    <span className="font-mono text-primary">[{st.code}]</span>{" "}
                    {st.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {st.hint}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-border bg-surface-elevated p-3">
              <div className="text-[11px] font-bold text-success">
                Пример сильной формулировки
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {selectedMethodSpec.strongExample}
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function SalesTrainerPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Загрузка тренажёра продаж...
        </div>
      }
    >
      <SalesTrainerInner />
    </Suspense>
  );
}
