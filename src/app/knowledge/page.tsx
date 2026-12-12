"use client";

import { ArrowRight, BookOpen, CheckCircle2, Search, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  INTERVIEW_KNOWLEDGE_FRAMEWORKS,
  SALES_METHODOLOGIES,
} from "@/lib/methodologies";
import { cn } from "@/lib/utils";

export default function KnowledgeBasePage() {
  const [tab, setTab] = useState<"sales" | "interview">("sales");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("Все");

  const categories = [
    "Все",
    "Конверсия и боль",
    "Структура питча",
    "Копирайтинг и оффер",
    "Сторителлинг и кейсы",
  ];

  const filteredSales = SALES_METHODOLOGIES.filter((m) => {
    const matchCat = category === "Все" || m.category === category;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      m.id.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.russianSubtitle.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>База знаний и практических эталонов</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Теория, 12 методик продаж и фреймворки интервью
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTab("sales")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              tab === "sales"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            12 методик продаж
          </button>
          <button
            type="button"
            onClick={() => setTab("interview")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              tab === "interview"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Фреймворки собеседований
          </button>
        </div>
      </div>

      {tab === "sales" ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-surface p-3.5">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по коду методики (PAS, PASTOR, 4U...)"
                className="w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    category === cat
                      ? "bg-primary-soft text-primary font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredSales.map((m) => (
              <article
                key={m.id}
                className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-xs font-bold text-primary">
                        {m.id}
                      </span>
                      <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                        {m.category}
                      </span>
                      <h2 className="mt-1.5 text-base font-bold">{m.name}</h2>
                      <div className="text-xs text-muted-foreground">
                        {m.russianSubtitle}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-foreground">
                    {m.summary}
                  </p>

                  <div className="rounded-lg border border-border bg-surface-elevated p-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Структура шагов
                    </div>
                    {m.steps.map((s) => (
                      <div key={`${s.code}-${s.title}`} className="text-xs">
                        <span className="font-mono font-bold text-primary">
                          [{s.code}]
                        </span>{" "}
                        <span className="font-semibold">{s.title}:</span>{" "}
                        <span className="text-muted-foreground">{s.hint}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-danger/30 bg-danger-soft/30 p-2.5">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-danger">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Слабый вариант</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        {m.weakExample}
                      </p>
                    </div>
                    <div className="rounded-lg border border-success/30 bg-success-soft/30 p-2.5">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Эталон по формуле</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-foreground">
                        {m.strongExample}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="text-[11px] text-muted-foreground">
                    Применение: {m.whenToUse}
                  </span>
                  <Link
                    href={`/sales?methodology=${m.id}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    <span>Отработать</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {INTERVIEW_KNOWLEDGE_FRAMEWORKS.map((fw) => (
            <article
              key={fw.id}
              className="rounded-2xl border border-border bg-surface p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-accent">
                  {fw.tag}
                </span>
                <Link
                  href="/interview"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  К практике →
                </Link>
              </div>
              <h2 className="text-base font-bold">{fw.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {fw.summary}
              </p>
              <ul className="space-y-1.5 rounded-lg border border-border bg-surface-elevated p-3 text-xs text-foreground list-disc pl-6">
                {fw.checklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
