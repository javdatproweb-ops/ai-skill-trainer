"use client";

import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bot,
  Briefcase,
  Compass,
  Flame,
  Gauge,
  Timer,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProgressCharts } from "@/components/charts/progress-charts";
import { formatDateTimeRu } from "@/lib/utils";
import type { DashboardAnalyticsDTO } from "@/types/trainer";

const INITIAL_DASHBOARD: DashboardAnalyticsDTO = {
  user: null,
  kpis: {
    completedSessions: 0,
    averageScore: 0,
    streakDays: 0,
    adaptiveDifficulty: "middle",
    mistakesPending: 0,
    examsPassed: 0,
  },
  progressSeries: [],
  skillBreakdown: [],
  strengths: [
    "Запустите первую тренировку, чтобы AI сформировал матрицу сильных компетенций",
  ],
  weaknesses: [
    "После оценки ответов ниже 70 баллов здесь появятся приоритетные зоны роста",
  ],
  recentSessions: [],
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardAnalyticsDTO>(INITIAL_DASHBOARD);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/analytics", { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as DashboardAnalyticsDTO;
          if (active) setData(json);
        }
      } catch {
        // В визуальном режиме до подключения API используется базовое пустое состояние
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Заголовок и быстрые направления */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-md bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold text-primary">
              <span>KALIBR AI · PROFESSIONAL SKILL SIMULATOR</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {data.user
                ? `${data.user.name}, ваш центр тренировок`
                : "AI-тренажёр профессиональных навыков"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Практикуйте 12 методик продаж и маркетинга или проходите технические и
              продуктовые собеседования в 5 форматах с голосовой подачей и оценкой по
              100-балльной шкале.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/sales"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
              <span>Тренажёр продаж (12 методик)</span>
            </Link>
            <Link
              href="/interview"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Собеседования (5 форматов)</span>
            </Link>
          </div>
        </div>

        {/* Две основные карточки направлений */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Link
            href="/sales"
            className="group rounded-xl border border-border bg-surface-elevated p-4 transition-colors hover:border-primary/50"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold text-primary">
                Направление 01
              </span>
              <ArrowRight
                className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary"
                aria-hidden="true"
              />
            </div>
            <h2 className="mt-3 text-base font-bold">
              Тренажёр продаж и маркетинга
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Методики PAS, AIDA, BAB, 4P, 4U, FAB, ACCA, PASTOR, QUEST, SLAP, STAR,
              HSO. Настройка характера клиента, отработка возражений, копирайтинг и
              демонстрация эталона.
            </p>
          </Link>

          <Link
            href="/interview"
            className="group rounded-xl border border-border bg-surface-elevated p-4 transition-colors hover:border-primary/50"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-accent-soft px-2.5 py-1 font-mono text-xs font-semibold text-accent">
                Направление 02
              </span>
              <ArrowRight
                className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary"
                aria-hidden="true"
              />
            </div>
            <h2 className="mt-3 text-base font-bold">
              Подготовка к собеседованиям + Разбор вакансии
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Свободный ответ, тестирование, живое интервью с уточняющими вопросами,
              практические кейсы, поиск ошибок в коде/архитектуре и генерация
              интервью по тексту вашей вакансии.
            </p>
          </Link>
        </div>
      </section>

      {/* Сводка KPI */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Средний балл</span>
            <Award className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {loading ? "—" : `${data.kpis.averageScore}`}
            <span className="text-xs font-normal text-muted-foreground">/100</span>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Тренировок</span>
            <TrendingUp className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {loading ? "—" : data.kpis.completedSessions}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Адаптивный уровень</span>
            <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-base font-bold uppercase">
            {data.kpis.adaptiveDifficulty}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Серия дней</span>
            <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {loading ? "—" : data.kpis.streakDays}
          </div>
        </div>

        <Link
          href="/mistakes"
          className="rounded-xl border border-border bg-surface p-3.5 hover:border-danger/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>На доработку</span>
            <AlertTriangle className="h-4 w-4 text-danger" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {loading ? "—" : data.kpis.mistakesPending}
          </div>
        </Link>

        <Link
          href="/exam"
          className="rounded-xl border border-border bg-surface p-3.5 hover:border-primary/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Экзамены</span>
            <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {loading ? "—" : data.kpis.examsPassed}
          </div>
        </Link>
      </section>

      {/* Графики прогресса */}
      <ProgressCharts
        progressSeries={data.progressSeries}
        skillBreakdown={data.skillBreakdown}
      />

      {/* Сильные / слабые стороны + Быстрые инструменты */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-success">
            Сильные стороны профиля
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
            {data.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-danger">
            Точки роста и слабые темы
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
            {data.weaknesses.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            Инструменты ускорения
          </div>
          <div className="space-y-2">
            <Link
              href="/plan"
              className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Персональный AI-план обучения
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/exam"
              className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Timer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Сдать экзамен с таймером
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/integrations"
              className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Bot className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                Telegram-бот и API резюме
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Последние тренировки */}
      <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold">Последние тренировки</h2>
            <p className="text-xs text-muted-foreground">
              Сохранённые сессии из веб-приложения и Telegram-бота
            </p>
          </div>
          <Link
            href="/history"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Вся история →
          </Link>
        </div>

        {data.recentSessions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            История пока пуста. Выберите{" "}
            <Link href="/sales" className="font-semibold text-primary underline">
              тренажёр продаж
            </Link>{" "}
            или{" "}
            <Link href="/interview" className="font-semibold text-primary underline">
              тренажёр собеседований
            </Link>
            , чтобы начать практику.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {data.recentSessions.map((item) => (
              <Link
                key={item.id}
                href={`/history?session=${item.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs hover:bg-muted/40 px-2 rounded-md transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-foreground">
                    {item.title}{" "}
                    {item.isExam && (
                      <span className="ml-1 rounded bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] text-accent">
                        ЭКЗАМЕН
                      </span>
                    )}
                  </div>
                  <div className="text-muted-foreground">
                    {item.format} · {item.difficulty.toUpperCase()} ·{" "}
                    {formatDateTimeRu(item.startedAt)}
                  </div>
                </div>
                <span className="rounded-md border border-border bg-surface-elevated px-2.5 py-1 font-mono font-bold tabular-nums">
                  {item.score}/100
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
