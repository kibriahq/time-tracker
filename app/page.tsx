"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, type BarShapeProps } from "recharts";
import { eventBarchartFormatter, type EventType, type Hourly } from "@/utils/event-barchart-formatter";
import { TZ } from "@/utils/time";
import useAuth from "@/hooks/useAuth";

type Event = { id: string; type: EventType; started_at: string; ended_at: string | null; event_date: string };

const TYPES: readonly EventType[] = ["productive", "personal", "waste"];
const COLORS: Record<EventType, string> = { productive: "#22c55e", personal: "#9ca3af", waste: "#ef4444" };
const LABELS: Record<EventType, string> = { productive: "Productive", personal: "Personal", waste: "Waste" };
const EMPTY_HOURS: Hourly[] = Array.from({ length: 24 }, (_, h) => ({
  hour: h,
  productive: 0,
  personal: 0,
  waste: 0,
  maxEnd: 0,
  segments: [],
}));

const fmtClock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });

const fmtSegDuration = (minutes: number) => {
  if (minutes <= 0) return "0m";
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))}s`;
  return `${minutes.toFixed(0)}m`;
};

function TimelineBarShape({ x, y, width, height, payload }: BarShapeProps) {
  const row = payload as Hourly | undefined;
  if (!row || !row.maxEnd || !row.segments.length || width <= 0 || height <= 0) {
    return null;
  }

  const baseBottom = y + height;

  return (
    <g>
      {row.segments.map((seg, i) => {
        const segTop = baseBottom - (seg.endMin / row.maxEnd) * height;
        const segBottom = baseBottom - (seg.startMin / row.maxEnd) * height;
        const segHeight = segBottom - segTop;
        if (segHeight <= 0) return null;

        return (
          <rect
            key={`${seg.startedAt}-${seg.type}-${i}`}
            x={x}
            y={segTop}
            width={width}
            height={segHeight}
            fill={COLORS[seg.type]}
          />
        );
      })}
    </g>
  );
}

type TimelineTooltipProps = {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: Hourly }>;
};

function TimelineTooltip({ active, payload }: TimelineTooltipProps) {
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
      <div style={{ color: "#9ca3af", fontSize: 12, marginBottom: 4 }}>
        {row.date ?? `${row.hour}:00`}
      </div>
      {row.segments.length === 0 ? (
        <div style={{ color: "#6b7280", fontSize: 13 }}>No events</div>
      ) : (
        <>
          <div
            className="flex items-center gap-3"
            style={{
              borderBottom: "1px solid #374151",
              paddingBottom: 6,
              marginBottom: 6,
              fontSize: 12,
              color: "#e5e7eb",
            }}
          >
            {TYPES.map((t) => (
              <span key={t} className="flex items-center gap-1 whitespace-nowrap">
                <span
                  className="inline-block w-2 h-2 rounded-sm shrink-0"
                  style={{ background: COLORS[t] }}
                />
                <span style={{ color: "#9ca3af" }}>{LABELS[t]}:</span>
                <span className="font-mono">{fmtSegDuration(row[t])}</span>
              </span>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            {row.segments.map((seg, i) => (
              <div
                key={`${seg.startedAt}-${seg.type}-${i}`}
                className="flex items-center justify-between gap-4"
                style={{ color: "#f9fafb", fontSize: 13 }}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block w-2 h-2 rounded-full shrink-0"
                    style={{ background: COLORS[seg.type] }}
                  />
                  <span>{LABELS[seg.type]}</span>
                  <span style={{ color: "#9ca3af", fontSize: 12 }}>
                    {fmtClock(seg.startedAt)} - {fmtClock(seg.endedAt)}
                  </span>
                </span>
                <span className="font-mono text-xs">{fmtSegDuration(seg.duration)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const fetchDashboardData = async () => {
  const [activeEvent, rawEvents] = await Promise.all([
    fetch("/api/events/active").then((r) => r.json()).catch(() => null),
    fetch("/api/events/today").then((r) => r.json()).catch(() => []),
  ]);
  return {
    activeEvent: activeEvent as Event | null,
    rawEvents: Array.isArray(rawEvents) ? (rawEvents as Event[]) : [],
  };
};

export default function Home() {
  const [active, setActive] = useState<Event | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [now, setNow] = useState(0);

  useAuth();

  const applyDashboardData = useCallback(
    ({ activeEvent, rawEvents }: Awaited<ReturnType<typeof fetchDashboardData>>) => {
      setNow(Date.now());
      setActive(activeEvent);
      setEvents(rawEvents);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchDashboardData().then((result) => {
      if (!cancelled) applyDashboardData(result);
    });
    const clockTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      clearInterval(clockTimer);
    };
  }, [applyDashboardData]);

  const hours = useMemo(() => {
    if (now === 0) return EMPTY_HOURS;
    const merged =
      active && !events.some((ev) => ev.id === active.id)
        ? [
            ...events.map((ev) => (ev.ended_at === null ? { ...ev, ended_at: active.started_at } : ev)),
            active,
          ]
        : events;
    return eventBarchartFormatter(merged, new Date(now));
  }, [events, active, now]);

  const press = async (type: EventType) => {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    if (!res.ok) return;
    const newEvent: Event = await res.json();
    setNow((prev) => Math.max(prev, new Date(newEvent.started_at).getTime()));
    setActive(newEvent);
    setEvents((prev) => {
      if (prev.some((ev) => ev.id === newEvent.id)) return prev;
      return [
        ...prev.map((ev) => (ev.ended_at === null ? { ...ev, ended_at: newEvent.started_at } : ev)),
        newEvent,
      ];
    });
  };

  const elapsed = active ? Math.floor((now - new Date(active.started_at).getTime()) / 1000) : 0;
  const sum = (t: EventType) => hours.reduce((s, h) => s + (Number(h[t]) || 0), 0);

  const fmtLeft = (ts: number) => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const s = Math.max(0, Math.floor((end.getTime() - ts) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const fmt = (total: number) => {
    const h = Math.floor(total / 60);
    const m = total % 60;
    return h > 0 ? `${h}h ${m.toFixed(0)}m` : `${m.toFixed(0)}m`;
  };

  const fmtActive = (total: number) => {
    const s = Math.max(0, Math.floor(total));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (s < 60) return `${sec}s`;
    if (h === 0) return `${m}m ${sec}s`;
    if (m === 0 && sec === 0) return `${h}h`;
    return `${h}h ${m}m ${sec}s`;
  };

  return (
    <main className="p-6 max-w-4xl w-full sm:w-auto mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold mb-4">Time Tracker</h1>
        <span className="flex flex-col items-center">
          <span className="text-xl font-mono">{now > 0 ? fmtLeft(now) : "--:--:--"}</span>
          <span className="text-sm text-gray-500">Time Left In Day</span>
        </span>
      </div>
      <div className="mb-4 flex items-center gap-2">
        <p>Active: {active ? `${active.type} - ${fmtActive(elapsed)}` : "none"}</p>
        <div className={`h-2 w-2 rounded-full`} style={{ background: active ? COLORS[active.type as EventType] : "none" }}></div>
      </div>
      <div className="grid grid-cols-3 sm:flex gap-2 mb-6">
        {TYPES.map((t) => (
          <button key={t} onClick={() => press(t)} className="px-4 py-2 rounded text-white capitalize text-sm" style={{ background: COLORS[t] }}>
            {t}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:flex gap-2 sm:gap-4 text-sm mb-3 sm:mb-2">
        {TYPES.map((t) => (
          <span key={t} className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded" style={{ background: COLORS[t] }} />
            {LABELS[t]} ({fmt(sum(t))})
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded bg-linear-to-br from-[#22c55e] via-[#9ca3af] to-[#ef4444]" />
          Total: {fmt(TYPES.reduce((s, t) => s + sum(t), 0))}
        </span>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={hours}>
            <XAxis dataKey="hour"
              // tickFormatter={(h) => `${h}:00`} // 24 hour format
              tickFormatter={(h) => {
                const period = h >= 12 ? "PM" : "AM";
                const hour = h % 12 || 12;

                return `${hour} ${period}`;
              }}
            />
            <Tooltip
              content={TimelineTooltip}
              // Hover highlight behind the bar (for LineChart use: { stroke: "#6b7280" })
              cursor={{ fill: "rgba(107, 114, 128, 0.15)" }}
            />
            <YAxis domain={[0, 60]} />
            <Bar dataKey="maxEnd" shape={TimelineBarShape} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </main>
  );
}