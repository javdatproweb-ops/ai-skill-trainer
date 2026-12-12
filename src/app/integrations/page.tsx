"use client";

import {
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Send,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface BotStatus {
  configured: boolean;
  botUsername: string;
  webhookUrl?: string | null;
  pendingUpdateCount?: number;
}

interface IntakeResult {
  shortCode: string;
  position: string;
  matchPercentage: number;
  missingSkills: string[];
  links: {
    webTrainerUrl: string;
    telegramBotUrl: string;
  };
}

export default function IntegrationsPage() {
  const [botStatus, setBotStatus] = useState<BotStatus>({
    configured: false,
    botUsername:
      process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
      "kalibr_skill_trainer_bot",
  });
  const [webhookInstalling, setWebhookInstalling] = useState(false);
  const [webhookMessage, setWebhookMessage] = useState<string | null>(null);

  // Песочница открытого API конструктора резюме
  const [position, setPosition] = useState(
    "Middle Frontend Developer (Next.js / TypeScript)"
  );
  const [matchPercentage, setMatchPercentage] = useState(64);
  const [missingSkillsText, setMissingSkillsText] = useState(
    "Server Actions & Caching, Индексы PostgreSQL, Защита от Race Conditions"
  );
  const [vacancyDescription, setVacancyDescription] = useState(
    "Разработка личного кабинета B2B-платформы на Next.js 15, оптимизация запросов к PostgreSQL (Neon), интеграция вебхуков и покрытие E2E тестами."
  );
  const [sendingIntake, setSendingIntake] = useState(false);
  const [intakeResult, setIntakeResult] = useState<IntakeResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function checkBot() {
      try {
        const res = await fetch("/api/telegram/setup", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as BotStatus;
          if (active) setBotStatus(data);
        }
      } catch {
        // До подключения сервера
      }
    }
    checkBot();
    return () => {
      active = false;
    };
  }, []);

  async function activateWebhook() {
    setWebhookInstalling(true);
    setWebhookMessage(null);
    try {
      const res = await fetch("/api/telegram/setup", { method: "POST" });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        webhookUrl?: string;
      };
      if (res.ok && data.ok) {
        setWebhookMessage(
          data.message ?? `Webhook подключён: ${data.webhookUrl ?? ""}`
        );
        setBotStatus((prev) => ({
          ...prev,
          webhookUrl: data.webhookUrl ?? prev.webhookUrl,
        }));
      } else {
        setWebhookMessage(data.error ?? "Проверьте TELEGRAM_BOT_TOKEN в .env");
      }
    } catch {
      setWebhookMessage("Не удалось связаться с маршрутом настройки вебхука");
    } finally {
      setWebhookInstalling(false);
    }
  }

  async function testResumeIntake(e: React.FormEvent) {
    e.preventDefault();
    setSendingIntake(true);
    try {
      const missingSkills = missingSkillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/v1/external/resume-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position,
          matchPercentage,
          missingSkills,
          vacancyDescription,
          candidateName: "Кандидат из конструктора резюме",
        }),
      });
      const data = (await res.json()) as IntakeResult;
      if (res.ok && data.shortCode) {
        setIntakeResult(data);
      }
    } finally {
      setSendingIntake(false);
    }
  }

  function copyText(key: string, value: string) {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Внешние каналы и открытый API</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Встроенный Telegram-бот и интеграция с конструктором резюме
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Карточка Telegram-бота */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">
                Интерактивный кнопочный Telegram-бот
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Полное управление через inline-кнопки без текстовых команд:
                выбор направления, навыка/методики, своя тема, подсказка,
                следующий вопрос и завершение с итогами.
              </p>
            </div>
            <span
              className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold ${
                botStatus.configured
                  ? "bg-success-soft text-success"
                  : "bg-accent-soft text-accent"
              }`}
            >
              {botStatus.configured ? "Токен активен" : "Ожидает токен"}
            </span>
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Webhook endpoint:</span>
              <code className="font-mono text-foreground">
                /api/telegram/webhook
              </code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Локальный запуск:</span>
              <code className="font-mono text-foreground">npm run bot:dev</code>
            </div>
            {botStatus.webhookUrl && (
              <div className="pt-1 border-t border-border text-[11px] text-success break-all">
                Активный Webhook: {botStatus.webhookUrl}
              </div>
            )}
          </div>

          {/* Визуальная демонстрация кнопочного меню бота */}
          <div className="rounded-xl border border-border bg-surface-elevated p-3.5 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Архитектура кнопочного меню в чате
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold text-center">
              <div className="rounded-md border border-primary/30 bg-primary-soft py-1.5 text-primary">
                Продажи (12 методик)
              </div>
              <div className="rounded-md border border-primary/30 bg-primary-soft py-1.5 text-primary">
                Собеседование (5 режимов)
              </div>
              <div className="rounded-md border border-border bg-surface py-1.5">
                Выбрать конкретный навык
              </div>
              <div className="rounded-md border border-border bg-surface py-1.5">
                Ввести свою тему / вакансию
              </div>
              <div className="rounded-md border border-border bg-surface py-1.5">
                Подсказка · След. вопрос
              </div>
              <div className="rounded-md border border-success/40 bg-success-soft py-1.5 text-success">
                Завершить с итогами
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={activateWebhook}
              disabled={webhookInstalling}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {webhookInstalling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Webhook className="h-3.5 w-3.5" />
              )}
              <span>Подключить Webhook для Vercel</span>
            </button>

            <a
              href={`https://t.me/${botStatus.botUsername}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-semibold hover:bg-muted transition-colors"
            >
              <span>Открыть @{botStatus.botUsername}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {webhookMessage && (
            <div className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground">
              {webhookMessage}
            </div>
          )}
        </section>

        {/* Карточка открытого API для конструктора резюме */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-bold text-accent">
              POST /api/v1/external/resume-intake
            </div>
            <h2 className="mt-1.5 text-base font-bold">
              Открытое API для внешнего конструктора резюме
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Принимает должность, % совпадения, список недостающих навыков и
              текст вакансии → выдаёт персональные короткие ссылки в веб и
              Telegram-бота.
            </p>
          </div>

          <form onSubmit={testResumeIntake} className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="intake-pos"
                  className="block mb-1 text-[11px] font-semibold text-muted-foreground"
                >
                  Должность кандидата
                </label>
                <input
                  id="intake-pos"
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="intake-match"
                  className="block mb-1 text-[11px] font-semibold text-muted-foreground"
                >
                  Совпадение (%)
                </label>
                <input
                  id="intake-match"
                  type="number"
                  min={0}
                  max={100}
                  value={matchPercentage}
                  onChange={(e) => setMatchPercentage(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="intake-skills"
                className="block mb-1 text-[11px] font-semibold text-muted-foreground"
              >
                Недостающие навыки (через запятую)
              </label>
              <input
                id="intake-skills"
                type="text"
                value={missingSkillsText}
                onChange={(e) => setMissingSkillsText(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label
                htmlFor="intake-vacancy"
                className="block mb-1 text-[11px] font-semibold text-muted-foreground"
              >
                Описание вакансии
              </label>
              <textarea
                id="intake-vacancy"
                rows={2}
                value={vacancyDescription}
                onChange={(e) => setVacancyDescription(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              data-testid="test-resume-api-button"
              disabled={sendingIntake}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {sendingIntake ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Отправить тестовый запрос и получить короткие ссылки</span>
            </button>
          </form>

          {intakeResult && (
            <div
              data-testid="resume-intake-result"
              className="rounded-xl border border-success/40 bg-success-soft/30 p-3.5 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-success">
                  <CheckCircle2 className="h-4 w-4" />
                  Персональный пакет создан ({intakeResult.shortCode})
                </span>
                <Link
                  href={`/r/${intakeResult.shortCode}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Перейти по веб-ссылке</span>
                </Link>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5">
                  <span className="truncate font-mono text-[11px]">
                    Веб: {intakeResult.links.webTrainerUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText("web", intakeResult.links.webTrainerUrl)
                    }
                    className="shrink-0 text-primary font-semibold"
                  >
                    {copiedKey === "web" ? (
                      "Скопировано"
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5">
                  <span className="truncate font-mono text-[11px]">
                    TG: {intakeResult.links.telegramBotUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText("tg", intakeResult.links.telegramBotUrl)
                    }
                    className="shrink-0 text-primary font-semibold"
                  >
                    {copiedKey === "tg" ? (
                      "Скопировано"
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
