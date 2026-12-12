"use client";

import { CheckCircle2, Loader2, LogIn, Save, UserCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { UserProfile } from "@/types/trainer";

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [preferredTrack, setPreferredTrack] = useState<"sales" | "interview">(
    "sales"
  );
  const [adaptiveLevel, setAdaptiveLevel] = useState(2);
  const [telegramChatId, setTelegramChatId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { user?: UserProfile | null };
          if (active && data.user) {
            setUser(data.user);
            setName(data.user.name);
            setPreferredTrack(data.user.preferredTrack);
            setAdaptiveLevel(data.user.adaptiveLevel);
            setTelegramChatId(data.user.telegramChatId ?? "");
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNote(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          preferredTrack,
          adaptiveLevel,
          telegramChatId: telegramChatId.trim() || null,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: UserProfile };
        if (data.user) setUser(data.user);
        setSavedNote("Настройки личного кабинета сохранены");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
        Загрузка профиля...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg rounded-2xl border border-border bg-surface p-6 space-y-4">
        <h1 className="text-xl font-bold">Личный кабинет</h1>
        <p className="text-xs text-muted-foreground">
          Вы работаете в гостевом режиме. Войдите или зарегистрируйтесь, чтобы
          закрепить за собой прогресс, собственные сценарии и синхронизацию с
          Telegram-ботом.
        </p>
        <div className="flex gap-2.5">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Войти / Демо-профиль</span>
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-semibold"
          >
            <span>Регистрация</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Настройки аккаунта</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Личный кабинет — {user.name}
        </h1>
      </div>

      <form
        onSubmit={saveProfile}
        className="rounded-2xl border border-border bg-surface p-5 sm:p-6 space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prof-name"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Имя пользователя
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block mb-1 text-xs font-semibold text-muted-foreground">
              Email (логин)
            </label>
            <input
              type="text"
              disabled
              value={user.email}
              className="w-full rounded-xl border border-border bg-muted px-3.5 py-2 text-xs text-muted-foreground"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prof-track"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Приоритетное направление
            </label>
            <select
              id="prof-track"
              value={preferredTrack}
              onChange={(e) =>
                setPreferredTrack(e.target.value as "sales" | "interview")
              }
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs"
            >
              <option value="sales">Продажи и маркетинг</option>
              <option value="interview">Подготовка к собеседованиям</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="prof-level"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Текущий адаптивный грейд
            </label>
            <select
              id="prof-level"
              value={adaptiveLevel}
              onChange={(e) => setAdaptiveLevel(Number(e.target.value))}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs"
            >
              <option value={1}>1 — Junior (Базовый)</option>
              <option value={2}>2 — Middle (Практик)</option>
              <option value={3}>3 — Senior (Эксперт)</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="prof-tg"
            className="block mb-1 text-xs font-semibold text-muted-foreground"
          >
            Telegram Chat ID (опционально — для единой статистики с Telegram-ботом)
          </label>
          <input
            id="prof-tg"
            type="text"
            value={telegramChatId}
            onChange={(e) => setTelegramChatId(e.target.value)}
            placeholder="Например: 492817364"
            className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 font-mono text-xs"
          />
        </div>

        {savedNote && (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedNote}</span>
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Сохранить изменения</span>
          </button>
        </div>
      </form>
    </div>
  );
}
