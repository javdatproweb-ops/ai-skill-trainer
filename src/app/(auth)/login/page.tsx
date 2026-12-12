"use client";

import { ArrowRight, Loader2, ShieldCheck, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Неверный email или пароль");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Ошибка соединения с сервером авторизации");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setDemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      if (!res.ok) {
        setError("Демо-вход будет доступен после подключения БД");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Не удалось выполнить быстрый вход");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-7 space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Личный кабинет и сохранение прогресса</span>
          </div>
          <h1 className="mt-1.5 text-xl font-bold">Вход в Kalibr AI</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Войдите, чтобы сохранять историю тренировок, адаптивный грейд и
            персональный план обучения в облаке Neon.
          </p>
        </div>

        <button
          type="button"
          data-testid="demo-login-button"
          disabled={demoLoading}
          onClick={handleDemoLogin}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary-soft px-4 py-2.5 text-xs font-bold text-primary hover:bg-primary-soft/70 transition-colors"
        >
          {demoLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Zap className="h-3.5 w-3.5" />
          )}
          <span>Мгновенный вход в демо-профиль (1 клик)</span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-border" />
          <span className="mx-3 shrink text-[11px] text-muted-foreground">
            или по Email
          </span>
          <div className="flex-grow border-t border-border" />
        </div>

        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label
              htmlFor="login-email"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Email
            </label>
            <input
              id="login-email"
              data-testid="login-email-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.ru"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Пароль
            </label>
            <input
              id="login-password"
              data-testid="login-password-input"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs text-foreground"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="login-submit-button"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
            <span>Войти в аккаунт</span>
          </button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Нет аккаунта?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary hover:underline"
          >
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </div>
  );
}
