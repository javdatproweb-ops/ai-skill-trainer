"use client";

import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { QuizOption, TrainingSessionDTO } from "@/types/trainer";
import { EvaluationCard } from "./evaluation-card";
import { VoiceInputButton } from "./voice-input-button";

interface SessionWorkspaceProps {
  session: TrainingSessionDTO;
  onSessionUpdate: (updated: TrainingSessionDTO) => void;
  onReset: () => void;
}

export function SessionWorkspace({
  session,
  onSessionUpdate,
  onReset,
}: SessionWorkspaceProps) {
  const [answerText, setAnswerText] = useState("");
  const [selectedQuiz, setSelectedQuiz] = useState<QuizOption["id"] | null>(null);
  const [usedVoice, setUsedVoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(
    session.isExam && session.examDurationSec ? session.examDurationSec : null
  );
  const autoFinishedRef = useRef(false);

  const completeSession = useCallback(async () => {
    if (finishing || session.status === "completed") return;
    setFinishing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${session.id}/complete`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setErrorMsg(data.error ?? "Не удалось завершить сессию");
        return;
      }
      onSessionUpdate(data.session);
    } catch {
      setErrorMsg("Ошибка соединения при завершении сессии");
    } finally {
      setFinishing(false);
    }
  }, [finishing, onSessionUpdate, session.id, session.status]);

  // Таймер обратного отсчёта в режиме экзамена
  useEffect(() => {
    if (!session.isExam || !session.examDurationSec || session.status === "completed") {
      return;
    }
    const startedMs = new Date(session.startedAt).getTime();
    const totalSec = session.examDurationSec;

    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedMs) / 1000);
      const left = Math.max(0, totalSec - elapsed);
      setRemainingSec(left);
      if (left === 0 && !autoFinishedRef.current) {
        autoFinishedRef.current = true;
        void completeSession();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [
    completeSession,
    session.examDurationSec,
    session.isExam,
    session.startedAt,
    session.status,
  ]);

  // Находим последний вопрос от ассистента для рендера вариантов теста
  const lastAssistantMessage = [...session.messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const activeQuizOptions = lastAssistantMessage?.quizOptions ?? null;

  async function submitAnswer(e: React.FormEvent) {
    e.preventDefault();
    const payloadText =
      activeQuizOptions && selectedQuiz
        ? `Вариант ${selectedQuiz}: ${
            activeQuizOptions.find((o) => o.id === selectedQuiz)?.text ?? ""
          }${answerText.trim() ? ` — Комментарий: ${answerText.trim()}` : ""}`
        : answerText.trim();

    if (!payloadText) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${session.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer: payloadText,
          selectedOption: selectedQuiz,
          inputMode: activeQuizOptions
            ? "quiz"
            : usedVoice
              ? "voice"
              : "text",
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setErrorMsg(data.error ?? "Не удалось отправить ответ");
        return;
      }
      setAnswerText("");
      setSelectedQuiz(null);
      setUsedVoice(false);
      onSessionUpdate(data.session);
    } catch {
      setErrorMsg("Сбой соединения с сервером оценки");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestHint() {
    if (session.isExam || loadingHint) return;
    setLoadingHint(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${session.id}/hint`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionDTO;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setErrorMsg(data.error ?? "Подсказка недоступна");
        return;
      }
      onSessionUpdate(data.session);
    } catch {
      setErrorMsg("Ошибка загрузки подсказки");
    } finally {
      setLoadingHint(false);
    }
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-4">
      {/* Верхняя панель статуса сессии */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold text-primary">
            {session.track === "sales"
              ? `Продажи · ${session.methodology ?? "Сценарий"}`
              : `Интервью · ${session.specialization ?? session.direction}`}
          </span>
          <span className="rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Шаг {Math.min(session.currentStep, session.questionsCount)} из{" "}
            {session.questionsCount}
          </span>
          <span className="rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium uppercase text-muted-foreground">
            {session.difficulty}
          </span>
          {session.clientPersona && (
            <span className="rounded-md bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
              Клиент: {session.clientPersona}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {session.isExam && remainingSec !== null && (
            <div
              data-testid="exam-timer"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold tabular-nums",
                remainingSec <= 60
                  ? "border-danger bg-danger-soft text-danger"
                  : "border-accent bg-accent-soft text-accent"
              )}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatTimer(remainingSec)}</span>
            </div>
          )}

          {session.status === "active" && (
            <button
              type="button"
              onClick={completeSession}
              disabled={finishing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <Flag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{finishing ? "Подсчёт..." : "Завершить с итогами"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Новая настройка</span>
          </button>
        </div>
      </div>

      {/* Лента диалога и разборов */}
      <div className="space-y-3">
        {session.messages.map((msg) => {
          if (msg.role === "evaluation" && msg.evaluation) {
            return <EvaluationCard key={msg.id} evaluation={msg.evaluation} />;
          }

          if (msg.role === "hint") {
            return (
              <div
                key={msg.id}
                data-testid="session-hint"
                className="rounded-xl border border-accent/40 bg-accent-soft/40 p-3.5 text-xs leading-relaxed text-foreground"
              >
                <div className="font-semibold text-accent mb-1">
                  Тактическая подсказка AI-наставника
                </div>
                <div className="whitespace-pre-line">{msg.content}</div>
              </div>
            );
          }

          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={cn(
                "rounded-xl border p-4",
                isUser
                  ? "ml-4 sm:ml-12 border-primary/30 bg-primary-soft/40"
                  : "mr-4 sm:mr-12 border-border bg-surface"
              )}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isUser
                    ? `Ваш ответ ${msg.inputMode === "voice" ? "(голос)" : ""}`
                    : session.track === "sales"
                      ? "AI-Клиент / Сценарий задания"
                      : "AI-Интервьюер / Задание"}
                </span>
                {msg.topicTag && (
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {msg.topicTag}
                  </span>
                )}
              </div>
              <div className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {msg.content}
              </div>
            </div>
          );
        })}
      </div>

      {/* Итоговая ведомость завершённой сессии */}
      {session.status === "completed" && (
        <div
          data-testid="session-summary"
          className="rounded-xl border-2 border-primary/40 bg-surface p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-success" aria-hidden="true" />
              <div>
                <h3 className="text-base font-bold">
                  {session.isExam
                    ? "Ведомость сдачи экзамена"
                    : "Итоги тренировочной сессии"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {session.summary?.verdict ??
                    "Результаты сохранены в вашу историю и учтены в адаптивной сложности."}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-right font-mono tabular-nums">
              <div className="text-[11px] text-muted-foreground">Итоговый балл</div>
              <div className="text-2xl font-bold text-primary">
                {session.totalScore ?? session.summary?.averageScore ?? 0}/100
              </div>
            </div>
          </div>

          {session.summary && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-surface-elevated p-3">
                <div className="text-xs font-semibold text-success">
                  Подтверждённые навыки
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground list-disc pl-4">
                  {session.summary.keyStrengths.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-border bg-surface-elevated p-3">
                <div className="text-xs font-semibold text-accent">
                  Фокус на следующую тренировку
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground list-disc pl-4">
                  {session.summary.growthZones.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
            <span className="text-xs text-muted-foreground">
              Рекомендуемый следующий уровень:{" "}
              <strong className="font-mono uppercase text-foreground">
                {session.summary?.nextDifficulty ?? session.difficulty}
              </strong>
            </span>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <span>Запустить новую тренировку</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Форма ввода ответа (если сессия активна) */}
      {session.status === "active" && (
        <form
          onSubmit={submitAnswer}
          className="rounded-xl border border-border bg-surface p-4 space-y-3"
        >
          {activeQuizOptions && activeQuizOptions.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">
                Выберите правильный вариант ответа:
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {activeQuizOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedQuiz(opt.id)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-lg border p-3 text-left text-xs transition-colors",
                      selectedQuiz === opt.id
                        ? "border-primary bg-primary-soft text-foreground font-semibold"
                        : "border-border bg-surface-elevated text-foreground hover:bg-muted"
                    )}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface font-mono text-[11px] font-bold border border-border">
                      {opt.id}
                    </span>
                    <span>{opt.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="trainer-answer-input" className="sr-only">
              Ваш ответ
            </label>
            <textarea
              id="trainer-answer-input"
              data-testid="trainer-answer-input"
              rows={activeQuizOptions ? 2 : 5}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder={
                activeQuizOptions
                  ? "По желанию добавьте краткое пояснение к выбранному варианту..."
                  : session.track === "sales"
                    ? "Введите реплику клиенту, отработку возражения или продающий текст по выбранной методике..."
                    : "Введите ваш развёрнутый ответ, решение кейса или список найденных ошибок..."
              }
              className="w-full rounded-lg border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <VoiceInputButton
                disabled={submitting}
                onTranscript={(chunk) => {
                  setUsedVoice(true);
                  setAnswerText((prev) =>
                    prev.trim() ? `${prev.trim()} ${chunk}` : chunk
                  );
                }}
              />

              {!session.isExam && (
                <button
                  type="button"
                  onClick={requestHint}
                  disabled={loadingHint || submitting}
                  data-testid="hint-button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  {loadingHint ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <HelpCircle className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  )}
                  <span>Подсказка</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              data-testid="submit-answer-button"
              disabled={
                submitting ||
                (!answerText.trim() && !(activeQuizOptions && selectedQuiz))
              }
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>AI анализирует ответ...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Отправить на оценку</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
