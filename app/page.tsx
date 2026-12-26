"use client";
import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { eventBarchartFormatter } from "@/utils/event-barchart-formatter";
import useAuth from "@/hooks/useAuth";

type Event = { id: string; type: string; started_at: string; ended_at: string | null; event_date: string };
type Hourly = {
  hour: number;
  date?: string;
  productive: number;
  personal: number;
  waste: number;
};

const TYPES = ["productive", "personal", "waste"] as const;
const COLORS: Record<string, string> = { productive: "#22c55e", personal: "#9ca3af", waste: "#ef4444" };
const LABELS: Record<string, string> = { productive: "Productive", personal: "Personal", waste: "Waste" };

export default function Home() {
  const [active, setActive] = useState<Event | null>(null);
  const [hours, setHours] = useState<Hourly[]>(() =>
    Array.from({ length: 24 }, (_, h) => ({ hour: h, productive: 0, personal: 0, waste: 0 })),
  );
  const [now, setNow] = useState(0);

  useAuth();

  useEffect(() => {
    const load = async () => {
      const a = await fetch("/api/events/active").then((r) => r.json()).catch(() => null);
      setActive(a);
      const data = await fetch("/api/hourly").then((r) => r.json()).catch(() => []);
      const formattedData = eventBarchartFormatter(data);

      if (Array.isArray(data)) {
        if (Array.isArray(formattedData) && formattedData.length === 24 && formattedData.every((h: Hourly) => typeof h.hour === "number")) {
          setHours(formattedData);
        }
      }
    };
    load();
    const refreshTimer = setInterval(load, 60 * 1000);
    const clockTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(clockTimer);
    };
  }, []);

  const press = async (type: string) => {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    setActive(await res.json());
    const load = async () => {
      const a = await fetch("/api/events/active").then((r) => r.json()).catch(() => null);
      setActive(a);
      const data = await fetch("/api/hourly").then((r) => r.json()).catch(() => []);
      if (Array.isArray(data) && data.length === 24 && data.every((h: Hourly) => typeof h.hour === "number")) {
        setHours(data);
      }
    };
    void load();
  };

  const elapsed = active ? Math.floor((now - new Date(active.started_at).getTime()) / 1000) : 0;
  const sum = (t: string) => hours.reduce((s, h) => s + (Number((h as Record<string, unknown>)[t]) || 0), 0);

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
        <div className={`h-2 w-2 rounded-full`} style={{ background: active ? COLORS[active.type] : "none" }}></div>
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
              formatter={(v) => `${Number(v).toFixed(0)}m`}
              labelFormatter={(l) => {
                const d = (hours.find((h) => h.hour === Number(l)) as Hourly | undefined)?.date;
                return d ?? `${l}:00`;
              }}
              itemSorter={(item) => TYPES.indexOf(item.dataKey as (typeof TYPES)[number])}
              contentStyle={{
                backgroundColor: "#111827",
                border: "1px solid #374151",
                borderRadius: 8,
                padding: "8px 12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.25)",
              }}
              // Title text
              labelStyle={{ color: "#9ca3af", fontSize: 12, marginBottom: 4 }}
              // Value rows
              itemStyle={{ color: "#f9fafb", fontSize: 14, padding: 0 }}
              // Hover highlight behind the bar (for LineChart use: { stroke: "#6b7280" })
              cursor={{ fill: "rgba(107, 114, 128, 0.15)" }}
            />
            <YAxis domain={[0, 60]} />
            {TYPES.map((t) => (
              <Bar key={t} dataKey={t} stackId="a" fill={COLORS[t]} name={LABELS[t]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </main>
  );
}