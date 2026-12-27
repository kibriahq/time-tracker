"use client";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
} from "recharts";
import EventBarChart, { COLORS, LABELS, TYPES } from "@/components/EventBarChart";
import useAuth from "@/hooks/useAuth";
import { eventBarchartFormatter, type EventType } from "@/utils/event-barchart-formatter";
import {
  getDhakaDateString,
  getDhakaUtcStart,
  getReportPeriod,
  shiftAnchorDate,
  type ReportBucket,
  type ReportRange,
  type ReportResponse,
} from "@/utils/reports-formatter";

const RANGES: readonly { id: ReportRange; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

const fmtDuration = (minutes: number) => {
  if (minutes <= 0) return "0m";
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))}s`;
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

const fmtPct = (part: number, total: number) => {
  if (total <= 0 || part <= 0) return "0%";
  const pct = (part / total) * 100;
  return pct < 1 ? "<1%" : `${Math.round(pct)}%`;
};

type PeriodTooltipProps = {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ReportBucket }>;
};

function PeriodBarTooltip({ active, payload }: PeriodTooltipProps) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div
      style={{
        backgroundColor: "#111827",
        border: "1px solid #374151",
        borderRadius: 8,
        padding: "8px 12px",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)",
      }}
    >
      <div style={{ color: "#9ca3af", fontSize: 12, marginBottom: 6 }}>
        {row.fullLabel}
      </div>
      <div className="flex flex-col gap-1">
        {TYPES.map((t) => (
          <div
            key={t}
            className="flex items-center justify-between gap-5"
            style={{ color: "#f9fafb", fontSize: 13 }}
          >
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ background: COLORS[t] }}
              />
              <span>{LABELS[t]}</span>
            </span>
            <span className="font-mono text-xs">{fmtDuration(row[t])}</span>
          </div>
        ))}
        <div
          className="flex items-center justify-between gap-5 pt-1 mt-1"
          style={{ borderTop: "1px solid #374151", color: "#f9fafb", fontSize: 13 }}
        >
          <span style={{ color: "#9ca3af" }}>Total</span>
          <span className="font-mono text-xs">{fmtDuration(row.total)}</span>
        </div>
      </div>
    </div>
  );
}

type DistributionTooltipProps = {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: { type: EventType; name: string; value: number } }>;
  total: number;
};

function DistributionTooltip({ active, payload, total }: DistributionTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div
      style={{
        backgroundColor: "#111827",
        border: "1px solid #374151",
        borderRadius: 8,
        padding: "6px 10px",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)",
        color: "#f9fafb",
        fontSize: 12,
      }}
    >
      <span className="flex items-center gap-1.5">
        <span
          className="inline-block w-2 h-2 rounded-full shrink-0"
          style={{ background: COLORS[item.type] }}
        />
        <span>{item.name}:</span>
        <span className="font-mono">{fmtDuration(item.value)}</span>
        <span style={{ color: "#9ca3af" }}>({fmtPct(item.value, total)})</span>
      </span>
    </div>
  );
}

export default function Reports() {
  useAuth();

  const [range, setRange] = useState<ReportRange>("weekly");
  const [anchorDate, setAnchorDate] = useState<string>("");
  const [todayStr, setTodayStr] = useState<string>("");
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const today = getDhakaDateString(new Date());
    const targetDate = anchorDate || today;

    const params = new URLSearchParams({ range, date: targetDate });
    void fetch(`/api/reports?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? "Failed to load report");
        }
        return res.json() as Promise<ReportResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        setTodayStr(today);
        if (!anchorDate) setAnchorDate(today);
        setReport(data);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setTodayStr(today);
        if (!anchorDate) setAnchorDate(today);
        setError(err instanceof Error ? err.message : "Failed to load report");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range, anchorDate]);

  const effectiveAnchor = anchorDate || todayStr;
  const periodInfo = useMemo(
    () => (effectiveAnchor ? getReportPeriod(range, effectiveAnchor) : null),
    [range, effectiveAnchor],
  );

  const isCurrentPeriod = useMemo(() => {
    if (!todayStr || !periodInfo) return true;
    return periodInfo.endDateStr >= todayStr;
  }, [todayStr, periodInfo]);

  const dailyHours = useMemo(() => {
    if (range !== "daily" || !report?.events || !report.date) return [];
    const dayStart = getDhakaUtcStart(report.date);
    return eventBarchartFormatter(report.events, new Date(), dayStart);
  }, [range, report]);

  const pieData = useMemo(() => {
    if (!report) return [];
    return TYPES.map((t) => ({
      type: t,
      name: LABELS[t],
      value: report.totals[t],
      fill: COLORS[t],
    })).filter((d) => d.value > 0);
  }, [report]);

  const activeDaysCount = useMemo(() => {
    if (!report) return 0;
    return report.buckets.filter((b) => b.total > 0).length;
  }, [report]);

  const changeRange = (nextRange: ReportRange) => {
    if (nextRange === range) return;
    setLoading(true);
    setError(null);
    setRange(nextRange);
  };

  const shiftPeriod = (delta: number) => {
    if (!effectiveAnchor) return;
    setLoading(true);
    setError(null);
    setAnchorDate(shiftAnchorDate(effectiveAnchor, range, delta));
  };

  const jumpToDate = (nextDate: string, nextRange: ReportRange = range) => {
    if (!nextDate) return;
    setLoading(true);
    setError(null);
    setRange(nextRange);
    setAnchorDate(nextDate);
  };

  const totals = report?.totals ?? { productive: 0, personal: 0, waste: 0, total: 0 };
  const dailyAverage =
    range !== "daily" && activeDaysCount > 0 ? totals.total / activeDaysCount : 0;

  return (
    <main className="p-6 max-w-4xl w-full mx-auto">
      <div className="flex flex-col min-[375px]:flex-row min-[375px]:items-center min-[375px]:justify-between gap-3 mb-5">
        <h1 className="text-2xl font-bold">Reports</h1>
        <div className="inline-flex rounded-lg border border-gray-500/30 p-1 self-start">
          {RANGES.map((item) => {
            const selected = range === item.id;
            return (
              <button
                key={item.id}
                onClick={() => changeRange(item.id)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  selected
                    ? "bg-foreground text-background font-medium"
                    : "text-gray-500 hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col min-[547px]:flex-row flex-wrap items-center justify-between gap-3 mb-6 p-3 rounded-lg border border-gray-500/20">
        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftPeriod(-1)}
            disabled={!effectiveAnchor}
            className="px-2.5 py-1 text-sm rounded border border-gray-500/30 hover:bg-gray-500/10 disabled:opacity-40"
          >
            &larr; Prev
          </button>
          <span className="text-sm sm:text-base font-medium min-w-[160px] text-center">
            {report?.periodLabel ?? periodInfo?.periodLabel ?? "Loading..."}
          </span>
          <button
            onClick={() => shiftPeriod(1)}
            disabled={!effectiveAnchor || isCurrentPeriod}
            className="px-2.5 py-1 text-sm rounded border border-gray-500/30 hover:bg-gray-500/10 disabled:opacity-40"
          >
            Next &rarr;
          </button>
        </div>

        <div className="flex items-center gap-2">
          {!isCurrentPeriod && todayStr && (
            <button
              onClick={() => jumpToDate(todayStr)}
              className="px-2.5 py-1 text-xs rounded border border-gray-500/30 hover:bg-gray-500/10"
            >
              Today
            </button>
          )}
          {range === "monthly" ? (
            <input
              type="month"
              value={effectiveAnchor ? effectiveAnchor.slice(0, 7) : ""}
              max={todayStr ? todayStr.slice(0, 7) : undefined}
              onChange={(e) => {
                if (e.target.value) jumpToDate(`${e.target.value}-01`);
              }}
              className="px-2 py-1 text-sm rounded border border-gray-500/30 bg-transparent dark:scheme-dark scheme-light"
              aria-label="Select month"
            />
          ) : (
            <input
              type="date"
              value={effectiveAnchor}
              max={todayStr || undefined}
              onChange={(e) => {
                if (e.target.value) jumpToDate(e.target.value);
              }}
              className="px-2 py-1 text-sm rounded border border-gray-500/30 bg-transparent dark:scheme-dark scheme-light"
              aria-label="Select date"
            />
          )}
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-500 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {TYPES.map((t) => (
          <div key={t} className="p-3 rounded-lg border border-gray-500/20">
            <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ background: COLORS[t] }}
              />
              {LABELS[t]}
            </div>
            <div className="text-xl font-mono font-semibold">{fmtDuration(totals[t])}</div>
            <div className="text-xs text-gray-500 mt-0.5">
              {fmtPct(totals[t], totals.total)} of tracked
            </div>
          </div>
        ))}
        <div className="p-3 rounded-lg border border-gray-500/20">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-linear-to-br from-[#22c55e] via-[#9ca3af] to-[#ef4444]" />
            Total Tracked
          </div>
          <div className="text-xl font-mono font-semibold">{fmtDuration(totals.total)}</div>
          <div className="text-xs text-gray-500 mt-0.5">
            {range === "daily"
              ? "24-hour window"
              : activeDaysCount > 0
                ? `Avg ${fmtDuration(dailyAverage)} / active day`
                : "No tracked days"}
          </div>
        </div>
      </div>

      <section className="mb-6 p-4 rounded-lg border border-gray-500/20">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">
            {range === "daily"
              ? "Hourly Timeline"
              : range === "weekly"
                ? "Daily Breakdown (Week)"
                : "Daily Breakdown (Month)"}
          </h2>
          {loading && <span className="text-xs text-gray-500">Loading...</span>}
        </div>

        {range === "daily" ? (
          <EventBarChart data={dailyHours} className="h-64" />
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.buckets ?? []}>
                <XAxis
                  dataKey="label"
                  interval={range === "monthly" ? 1 : 0}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  tickFormatter={(m: number) => `${(m / 60).toFixed(0)}h`}
                  tick={{ fontSize: 12 }}
                  width={36}
                />
                <Tooltip
                  content={PeriodBarTooltip}
                  cursor={{ fill: "rgba(107, 114, 128, 0.15)" }}
                />
                {TYPES.map((t) => (
                  <Bar
                    key={t}
                    dataKey={t}
                    stackId="a"
                    fill={COLORS[t]}
                    name={LABELS[t]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="mb-6 p-4 rounded-lg border border-gray-500/20">
        <h2 className="text-sm font-semibold mb-3">Time Distribution</h2>
        {totals.total <= 0 ? (
          <div className="text-sm text-gray-500 py-6 text-center">
            No tracked events in this period.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={72}
                    paddingAngle={2}
                    isAnimationActive={false}
                  />
                  <Tooltip
                    content={(props) => (
                      <DistributionTooltip
                        active={props.active}
                        payload={
                          props.payload as ReadonlyArray<{
                            payload?: { type: EventType; name: string; value: number };
                          }>
                        }
                        total={totals.total}
                      />
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 w-full">
              <div className="flex h-3 w-full rounded overflow-hidden bg-gray-500/15 mb-4">
                {TYPES.map((t) => {
                  const pct = (totals[t] / totals.total) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={t}
                      style={{ width: `${pct}%`, background: COLORS[t] }}
                      title={`${LABELS[t]}: ${fmtDuration(totals[t])} (${fmtPct(totals[t], totals.total)})`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-col gap-2 text-sm">
                {TYPES.map((t) => (
                  <div key={t} className="flex items-center justify-between gap-4">
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block w-3 h-3 rounded-sm shrink-0"
                        style={{ background: COLORS[t] }}
                      />
                      {LABELS[t]}
                    </span>
                    <span className="font-mono text-xs sm:text-sm">
                      {fmtDuration(totals[t])}{" "}
                      <span className="text-gray-500">({fmtPct(totals[t], totals.total)})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {range !== "daily" && report && (
        <section className="p-4 rounded-lg border border-gray-500/20">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Day-by-Day Summary</h2>
            <span className="text-xs text-gray-500">Click a day to view hourly chart</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-500/20 text-left text-xs text-gray-500">
                  <th className="py-2 pr-4 font-medium">Date</th>
                  {TYPES.map((t) => (
                    <th key={t} className="py-2 px-2 font-medium text-right">
                      {LABELS[t]}
                    </th>
                  ))}
                  <th className="py-2 pl-2 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {report.buckets.map((row) => (
                  <tr
                    key={row.date}
                    onClick={() => jumpToDate(row.date, "daily")}
                    className="border-b border-gray-500/10 last:border-b-0 cursor-pointer hover:bg-gray-500/10 transition-colors"
                  >
                    <td className="py-2 pr-4 whitespace-nowrap">{row.fullLabel}</td>
                    {TYPES.map((t) => (
                      <td
                        key={t}
                        className="py-2 px-2 text-right font-mono text-xs sm:text-sm whitespace-nowrap"
                      >
                        {fmtDuration(row[t])}
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right font-mono text-xs sm:text-sm font-medium whitespace-nowrap">
                      {fmtDuration(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
