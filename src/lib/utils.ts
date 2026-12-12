import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatScoreBadge(score: number): {
  label: string;
  tone: "emerald" | "amber" | "rose";
} {
  if (score >= 80) {
    return { label: "Высокий уровень", tone: "emerald" };
  }
  if (score >= 60) {
    return { label: "Рабочий уровень", tone: "amber" };
  }
  return { label: "Требует доработки", tone: "rose" };
}

export function formatDateTimeRu(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
