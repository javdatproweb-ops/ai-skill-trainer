"use client";

import { ArrowRight, Loader2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredTrack, setPreferredTrack] = useState<"sales" | "interview">(
    "sales"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, preferredTrack }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Не удалось зарегистрировать профиль");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Сбой соединения с сервером регистрации");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-7 space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Создание персонального аккаунта</span>
          </div>
          <h1 className="mt-1.5 text-xl font-bold">Регистрация в Kalibr AI</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Персональная статистика, адаптивная сложность, AI-план обучения и
            свои сценарии.
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-3.5">
          <div>
            <label
              htmlFor="reg-name"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Ваше имя
            </label>
            <input
              id="reg-name"
              data-testid="register-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Алексей Смирнов"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Email
            </label>
            <input
              id="reg-email"
              data-testid="register-email-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alexey@company.ru"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Пароль (минимум 6 символов)
            </label>
            <input
              id="reg-password"
              data-testid="register-password-input"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="reg-track"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Основной фокус тренировок
            </label>
            <select
              id="reg-track"
              value={preferredTrack}
              onChange={(e) =>
                setPreferredTrack(e.target.value as "sales" | "interview")
              }
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            >
              <option value="sales">Продажи и маркетинг (12 методик)</option>
              <option value="interview">Подготовка к собеседованиям</option>
            </select>
          </div>

          {error && (
            <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="register-submit-button"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
            <span>Создать профиль</span>
          </button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Уже есть профиль?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:underline"
          >
            Войти
          </Link>
        </p>
      </div>
    </div>
  );
}
