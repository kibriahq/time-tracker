"use client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, type BarShapeProps } from "recharts";
import type { EventType, Hourly } from "@/utils/event-barchart-formatter";
import { TZ } from "@/utils/time";

export const TYPES: readonly EventType[] = ["productive", "personal", "waste"];
export const COLORS: Record<EventType, string> = { productive: "#22c55e", personal: "#9ca3af", waste: "#ef4444" };
export const LABELS: Record<EventType, string> = { productive: "Productive", personal: "Personal", waste: "Waste" };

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

type EventBarChartProps = {
  data: Hourly[];
  className?: string;
};

export default function EventBarChart({ data, className = "h-64" }: EventBarChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <XAxis
            dataKey="hour"
            tickFormatter={(h) => {
              const period = h >= 12 ? "PM" : "AM";
              const hour = h % 12 || 12;

              return `${hour} ${period}`;
            }}
          />
          <Tooltip
            content={TimelineTooltip}
            cursor={{ fill: "rgba(107, 114, 128, 0.15)" }}
          />
          <YAxis domain={[0, 60]} />
          <Bar dataKey="maxEnd" shape={TimelineBarShape} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
