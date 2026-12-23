"use client";
import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

type Event = { id: string; type: string; started_at: string; ended_at: string | null; event_date: string };

const TYPES = ["productive", "personal", "waste"] as const;
const COLORS: Record<string, string> = { productive: "#22c55e", personal: "#9ca3af", waste: "#ef4444" };

export default function Home() {
  const [active, setActive] = useState<Event | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); }, []);

  const load = async () => {
    const a = await fetch("/api/events/active").then((r) => r.json());
    setActive(a);
    const all = await fetch("/api/events").then((r) => r.json()).catch(() => []);
    // fallback: fetch today events via same endpoint? We'll just use active
  };

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const press = async (type: string) => {
    const res = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) });
    const ev = await res.json();
    setActive(ev);
  };

  const elapsed = active ? Math.floor((now - new Date(active.started_at).getTime()) / 1000) : 0;

  // build 24 bars
  const bars = Array.from({ length: 24 }, (_, h) => ({ hour: h, productive: 0, personal: 0, waste: 0 }));

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Time Tracker</h1>
      <div className="mb-4">
        <p>Active: {active ? `${active.type} - ${elapsed}s` : "none"}</p>
      </div>
      <div className="flex gap-2 mb-6">
        {TYPES.map((t) => (
          <button key={t} onClick={() => press(t)} className="px-4 py-2 rounded text-white" style={{ background: COLORS[t] }}>
            {t}
          </button>
        ))}
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars}>
            <XAxis dataKey="hour" />
            <YAxis domain={[0, 60]} />
            <Tooltip />
            {TYPES.map((t) => (
              <Bar key={t} dataKey={t} stackId="a" fill={COLORS[t]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </main>
  );
}
