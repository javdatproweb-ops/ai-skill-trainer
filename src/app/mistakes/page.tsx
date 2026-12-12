"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDateTimeRu } from "@/lib/utils";

interface MistakeItem {
  id: string;
  sessionId: string;
  track: "sales" | "interview";
  topicTag: string;
  question: string;
  userAnswer: string;
  score: number;
  weaknesses: string[];
  improvedExample: string;
  createdAt: string;
}

export default function MistakesPage() {
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [loading, setLoading] = useState(true);

  async function refreshMistakes() {
    setLoading(true);
    try {
      const res = await fetch("/api/analytics?mode=mistakes", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { mistakes?: MistakeItem[] };
        setItems(data.mistakes ?? []);
      }
    } catch {
      // Пустой список до подключения API
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function initLoad() {
      try {
        const res = await fetch("/api/analytics?mode=mistakes", {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { mistakes?: MistakeItem[] };
          if (active) setItems(data.mistakes ?? []);
        }
      } catch {
        // Пустой список до подключения API
      } finally {
        if (active) setLoading(false);
      }
    }
    void initLoad();
    return () => {
      active = false;
    };
  }, []);

  async function markResolved(messageId: string) {
    try {
      const res = await fetch("/api/analytics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((i) => i.id !== messageId));
      }
    } catch {
      // Игнорируем сбой
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-danger">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Точечное закрепление навыков</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Работа над ошибками и повторение слабых тем
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Сюда автоматически попадают ответы с оценкой ниже 70/100 вместе с
            эталонным разбором для повторной отработки.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshMistakes}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold hover:bg-muted transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Обновить список</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
          Анализ прошлых сессий...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-3">
          <CheckCircle2
            className="mx-auto h-8 w-8 text-success"
            aria-hidden="true"
          />
          <div className="text-sm font-bold">
            Незакрытых ошибок с баллом ниже 70 не найдено
          </div>
          <p className="mx-auto max-w-md text-xs text-muted-foreground">
            Продолжайте практику на повышенной сложности или пройдите режим
            экзамена, чтобы выявить тонкие пробелы.
          </p>
          <div className="flex justify-center gap-2.5 pt-1">
            <Link
              href="/sales"
              className="rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
            >
              Тренажёр продаж
            </Link>
            <Link
              href="/interview"
              className="rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-xs font-semibold"
            >
              Собеседования
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={item.id}
              data-testid="mistake-card"
              className="rounded-2xl border border-border bg-surface p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-danger-soft px-2.5 py-0.5 font-mono text-xs font-bold text-danger">
                    {item.score}/100
                  </span>
                  <span className="rounded-md bg-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                    {item.topicTag}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTimeRu(item.createdAt)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={
                      item.track === "sales"
                        ? `/sales?methodology=${encodeURIComponent(item.topicTag)}`
                        : `/interview?skill=${encodeURIComponent(item.topicTag)}`
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    <span>Повторить тему</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => markResolved(item.id)}
                    className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Закрыть пробел
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-border bg-surface-elevated p-3">
                  <div className="text-[11px] font-bold text-muted-foreground">
                    Задание / Вопрос
                  </div>
                  <p className="mt-1 text-xs text-foreground">{item.question}</p>
                  <div className="mt-2 text-[11px] font-bold text-danger">
                    Ваш прошлый ответ:
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.userAnswer}
                  </p>
                </div>

                <div className="rounded-lg border border-primary/30 bg-surface-elevated p-3">
                  <div className="text-[11px] font-bold text-primary">
                    Эталонное исправление от AI
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-foreground">
                    {item.improvedExample}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
