"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface ProgressSeriesPoint {
  label: string;
  score: number;
}

interface SkillPoint {
  skill: string;
  averageScore: number;
  attempts: number;
}

export function ProgressCharts({
  progressSeries,
  skillBreakdown,
}: {
  progressSeries: ProgressSeriesPoint[];
  skillBreakdown: SkillPoint[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Динамика баллов по тренировкам
            </h3>
            <p className="text-xs text-muted-foreground">
              Оценка AI по 100-балльной шкале за последние сессии
            </p>
          </div>
          <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
            0–100 pts
          </span>
        </div>

        <div className="h-56 w-full">
          {progressSeries.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
              Завершите первую тренировку, чтобы построить график динамики
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={progressSeries}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  stroke="currentColor"
                  opacity={0.6}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11 }}
                  stroke="currentColor"
                  opacity={0.6}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--surface)",
                    color: "var(--foreground)",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="Балл"
                  stroke="#2563EB"
                  strokeWidth={2.2}
                  fill="url(#scoreFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Владение методиками и специализациями
            </h3>
            <p className="text-xs text-muted-foreground">
              Средний балл по отработанным темам и навыкам
            </p>
          </div>
          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
            Средний балл
          </span>
        </div>

        <div className="h-56 w-full">
          {skillBreakdown.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
              Данные появятся после оценки первых ответов
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={skillBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11 }}
                  stroke="currentColor"
                  opacity={0.6}
                />
                <YAxis
                  type="category"
                  dataKey="skill"
                  width={95}
                  tick={{ fontSize: 11 }}
                  stroke="currentColor"
                  opacity={0.8}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--surface)",
                    color: "var(--foreground)",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="averageScore"
                  name="Средний балл"
                  fill="#1D4ED8"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
