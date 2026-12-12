"use client";

import {
  ArrowRight,
  FilePlus2,
  Loader2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CLIENT_PERSONAS,
  SALES_METHODOLOGIES,
  type ClientPersonaId,
  type SalesMethodologyId,
} from "@/lib/methodologies";
import type { CustomScenarioDTO } from "@/types/trainer";

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<CustomScenarioDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [track, setTrack] = useState<"sales" | "interview">("sales");
  const [title, setTitle] = useState("");
  const [methodology, setMethodology] = useState<SalesMethodologyId>("PAS");
  const [productName, setProductName] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [clientPersona, setClientPersona] =
    useState<ClientPersonaId>("skeptical");
  const [customObjections, setCustomObjections] = useState("");

  useEffect(() => {
    let active = true;
    async function initScenarios() {
      try {
        const res = await fetch("/api/scenarios", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { scenarios?: CustomScenarioDTO[] };
          if (active) setScenarios(data.scenarios ?? []);
        }
      } catch {
        // Пусто до подключения БД
      } finally {
        if (active) setLoading(false);
      }
    }
    void initScenarios();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !productName.trim() || !productDescription.trim()) {
      setError("Заполните название сценария, продукт и описание");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          title: title.trim(),
          methodology: track === "sales" ? methodology : null,
          productName: productName.trim(),
          productDescription: productDescription.trim(),
          targetAudience: targetAudience.trim() || "ЛПР среднего и крупного бизнеса",
          clientPersona,
          customObjections:
            customObjections.trim() || "Дорого, долго внедрять, есть текущий подрядчик",
        }),
      });
      const data = (await res.json()) as {
        scenario?: CustomScenarioDTO;
        error?: string;
      };
      if (!res.ok || !data.scenario) {
        setError(data.error ?? "Не удалось сохранить сценарий");
        return;
      }
      setScenarios((prev) => [data.scenario!, ...prev]);
      setTitle("");
      setProductName("");
      setProductDescription("");
      setTargetAudience("");
      setCustomObjections("");
    } catch {
      setError("Ошибка сохранения сценария");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/scenarios?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setScenarios((prev) => prev.filter((s) => s.id !== id));
      }
    } catch {
      // Игнорируем
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Пользовательский конструктор</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Собственные тренировочные сценарии
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Опишите ваш реальный продукт, услугу, целевую аудиторию и типичные
          возражения — AI разыграет симуляцию именно по вашему бизнесу.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-2 rounded-2xl border border-border bg-surface p-5 space-y-3.5 h-fit"
        >
          <h2 className="text-sm font-bold">Новый сценарий</h2>

          <div>
            <label
              htmlFor="scenario-track"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Направление сценария
            </label>
            <select
              id="scenario-track"
              value={track}
              onChange={(e) =>
                setTrack(e.target.value as "sales" | "interview")
              }
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            >
              <option value="sales">Продажи и маркетинг</option>
              <option value="interview">Собеседование / Кейс компании</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="scenario-title"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Название сценария
            </label>
            <input
              id="scenario-title"
              data-testid="scenario-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Продажа облачной WMS директору склада"
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            />
          </div>

          {track === "sales" && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="scenario-method"
                  className="block mb-1 text-xs font-semibold text-muted-foreground"
                >
                  Методика по умолчанию
                </label>
                <select
                  id="scenario-method"
                  value={methodology}
                  onChange={(e) =>
                    setMethodology(e.target.value as SalesMethodologyId)
                  }
                  className="w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-2 text-xs text-foreground"
                >
                  {SALES_METHODOLOGIES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="scenario-persona"
                  className="block mb-1 text-xs font-semibold text-muted-foreground"
                >
                  Характер клиента
                </label>
                <select
                  id="scenario-persona"
                  value={clientPersona}
                  onChange={(e) =>
                    setClientPersona(e.target.value as ClientPersonaId)
                  }
                  className="w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-2 text-xs text-foreground"
                >
                  {CLIENT_PERSONAS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="scenario-product"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Продукт / Услуга / Должность
            </label>
            <input
              id="scenario-product"
              data-testid="scenario-product-input"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Например: SaaS-система автоматизации закупок"
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="scenario-desc"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Описание ценности, тарифов и ключевых деталей
            </label>
            <textarea
              id="scenario-desc"
              data-testid="scenario-desc-input"
              rows={3}
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              placeholder="Чек 120 000 ₽/мес, сокращает неликвид на 19%, интеграция с 1С за 5 дней..."
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="scenario-audience"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Целевая аудитория (ЛПР)
            </label>
            <input
              id="scenario-audience"
              data-testid="scenario-audience-input"
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="Операционный директор дистрибьюторской сети"
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            />
          </div>

          <div>
            <label
              htmlFor="scenario-objections"
              className="block mb-1 text-xs font-semibold text-muted-foreground"
            >
              Типичные возражения или вводные ограничения
            </label>
            <input
              id="scenario-objections"
              type="text"
              value={customObjections}
              onChange={(e) => setCustomObjections(e.target.value)}
              placeholder="«У нас самописная система в 1С, менять опасно»"
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="create-scenario-button"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Сохранить сценарий в базу</span>
          </button>
        </form>

        {/* Список сохранённых сценариев */}
        <div className="lg:col-span-3 space-y-3">
          {loading ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted-foreground">
              Загрузка сценариев...
            </div>
          ) : scenarios.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-xs text-muted-foreground">
              У вас пока нет собственных сценариев. Заполните форму слева, чтобы
              тренироваться на своих реальных продуктах и клиентах.
            </div>
          ) : (
            scenarios.map((sc) => (
              <article
                key={sc.id}
                data-testid="scenario-card"
                className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                        {sc.methodology ?? sc.track.toUpperCase()}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ЦА: {sc.targetAudience}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold">{sc.title}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(sc.id)}
                    aria-label="Удалить сценарий"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-danger-soft hover:text-danger transition-colors"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">{sc.productName}:</strong>{" "}
                  {sc.productDescription}
                </p>

                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Возражение: {sc.customObjections}
                  </span>
                  <Link
                    href={
                      sc.track === "sales"
                        ? `/sales?scenarioId=${sc.id}&methodology=${sc.methodology ?? "PAS"}`
                        : `/interview?skill=${encodeURIComponent(sc.productName)}`
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    <span>Запустить</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
