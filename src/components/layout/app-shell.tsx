"use client";

import {
  AlertTriangle,
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  FilePlus2,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Timer,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { UserProfile } from "@/types/trainer";
import { ThemeToggle } from "./theme-toggle";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  group: "core" | "growth" | "system";
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Дашборд и прогресс",
    shortLabel: "Дашборд",
    icon: LayoutDashboard,
    group: "core",
  },
  {
    href: "/sales",
    label: "Продажи и маркетинг",
    shortLabel: "Продажи",
    icon: TrendingUp,
    group: "core",
  },
  {
    href: "/interview",
    label: "Собеседования",
    shortLabel: "Интервью",
    icon: Briefcase,
    group: "core",
  },
  {
    href: "/exam",
    label: "Режим экзамена",
    shortLabel: "Экзамен",
    icon: Timer,
    group: "growth",
  },
  {
    href: "/mistakes",
    label: "Работа над ошибками",
    shortLabel: "Ошибки",
    icon: AlertTriangle,
    group: "growth",
  },
  {
    href: "/plan",
    label: "AI-план обучения",
    shortLabel: "План",
    icon: Compass,
    group: "growth",
  },
  {
    href: "/scenarios",
    label: "Свои сценарии",
    shortLabel: "Сценарии",
    icon: FilePlus2,
    group: "growth",
  },
  {
    href: "/knowledge",
    label: "База знаний (12 методик)",
    shortLabel: "Знания",
    icon: BookOpen,
    group: "system",
  },
  {
    href: "/history",
    label: "История тренировок",
    shortLabel: "История",
    icon: History,
    group: "system",
  },
  {
    href: "/integrations",
    label: "Telegram-бот и API резюме",
    shortLabel: "Бот и API",
    icon: Bot,
    group: "system",
  },
];

const LEVEL_NAMES: Record<number, string> = {
  1: "Junior · Базовый",
  2: "Middle · Практик",
  3: "Senior · Эксперт",
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  const isAuthRoute = pathname === "/login" || pathname === "/register";

  useEffect(() => {
    let active = true;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { user?: UserProfile | null };
          if (active) {
            setUser(data.user ?? null);
          }
        }
      } catch {
        // В автономном визуальном режиме до подключения API остаёмся в гостевом профиле
      } finally {
        if (active) {
          setLoadingUser(false);
        }
      }
    }
    loadMe();
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/login");
      router.refresh();
    } catch {
      router.push("/login");
    }
  }

  if (isAuthRoute) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-mono text-sm font-bold">
              K·AI
            </span>
            <div>
              <span className="text-base font-bold tracking-tight">Kalibr AI</span>
              <span className="block text-xs text-muted-foreground">
                Тренажёр продаж и собеседований
              </span>
            </div>
          </Link>
          <ThemeToggle />
        </header>
        <main>{children}</main>
      </div>
    );
  }

  const mobileNav = NAV_ITEMS.slice(0, 5);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Боковая навигация для ПК */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col border-r border-border bg-surface">
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground font-mono text-xs font-bold tracking-wider">
              K·AI
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight leading-none">Kalibr AI</div>
              <div className="mt-1 text-[11px] text-muted-foreground leading-none">
                Профессиональный тренажёр
              </div>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Основная навигация">
          <div>
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Направления
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === "core").map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary-soft text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Развитие и контроль
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === "growth").map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary-soft text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Справочник и каналы
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === "system").map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary-soft text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Адаптивный грейд</span>
              <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-foreground">
              {LEVEL_NAMES[user?.adaptiveLevel ?? 2]}
            </div>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 py-2">
              <Link href="/profile" className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-foreground">
                  {user.name}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Выйти из аккаунта"
                aria-label="Выйти из аккаунта"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-danger transition-colors"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{loadingUser ? "..." : "Войти"}</span>
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Кабинет</span>
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Основная рабочая область */}
      <div className="flex-1 flex flex-col min-w-0 pb-18 lg:pb-0">
        {/* Мобильная шапка */}
        <header className="flex lg:hidden h-14 items-center justify-between border-b border-border bg-surface px-4 sticky top-0 z-30">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-primary text-primary-foreground font-mono text-xs font-bold">
              K
            </span>
            <span className="text-sm font-bold tracking-tight">Kalibr AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/knowledge"
              className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              База знаний
            </Link>
            <Link
              href={user ? "/profile" : "/login"}
              className="rounded-md bg-primary-soft px-2.5 py-1.5 text-xs font-semibold text-primary"
            >
              {user ? user.name.split(" ")[0] : "Войти"}
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Нижняя мобильная навигация */}
      <nav
        aria-label="Мобильная навигация"
        className="fixed bottom-0 inset-x-0 z-30 flex lg:hidden items-center justify-around border-t border-border bg-surface/95 backdrop-blur px-1 py-1.5"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center rounded-md px-2 py-1 text-[11px] font-medium min-w-[60px]",
                active ? "text-primary font-semibold" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4 mb-0.5" aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
