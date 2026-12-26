import { getDhakaDayStart, TZ } from "@/utils/time";

export type EventType = "productive" | "personal" | "waste";

type Event = {
  id: bigint | string;
  type: EventType;
  started_at: Date | string;
  ended_at: Date | string | null;
};

export type EventSegment = {
  type: EventType;
  startMin: number;
  endMin: number;
  duration: number;
  startedAt: string;
  endedAt: string;
};

export type Hourly = {
  hour: number;
  date?: string;
  productive: number;
  personal: number;
  waste: number;
  maxEnd: number;
  segments: EventSegment[];
};

const HOUR = 3600_000;

export function eventBarchartFormatter(
  events: Event[],
  currentNow: Date = new Date(),
  customDayStart?: Date,
): Hourly[] {
  const dayStart = customDayStart ?? getDhakaDayStart(currentNow);
  const dayStartMs = dayStart.getTime();
  const dayEndMs = dayStartMs + 24 * HOUR;
  const nowMs = currentNow.getTime();

  const totals = Array.from({ length: 24 }, () => ({
    productive: 0,
    personal: 0,
    waste: 0,
  }));
  const segments: EventSegment[][] = Array.from({ length: 24 }, () => []);
  const maxEnds = Array.from({ length: 24 }, () => 0);

  for (const ev of events) {
    const startMs = Math.max(new Date(ev.started_at).getTime(), dayStartMs);
    const endMs = Math.min(
      ev.ended_at ? new Date(ev.ended_at).getTime() : nowMs,
      nowMs,
      dayEndMs,
    );

    let cursor = startMs;
    while (cursor < endMs) {
      // "dayStart" is Dhaka midnight, so the offset from it gives the local hour
      const hour = Math.floor((cursor - dayStartMs) / HOUR);
      if (hour < 0 || hour >= 24) break;

      const hourStart = dayStartMs + hour * HOUR;
      const hourEnd = hourStart + HOUR;
      const next = Math.min(hourEnd, endMs);

      const startMin = (cursor - hourStart) / 60000;
      const endMin = (next - hourStart) / 60000;
      const duration = endMin - startMin;

      if (duration > 0) {
        totals[hour][ev.type] += duration;
        segments[hour].push({
          type: ev.type,
          startMin,
          endMin,
          duration,
          startedAt: new Date(cursor).toISOString(),
          endedAt: new Date(next).toISOString(),
        });
        maxEnds[hour] = Math.max(maxEnds[hour], endMin);
      }
      cursor = next;
    }
  }

  return totals.map((m, hour) => ({
    hour,
    date: new Date(dayStartMs + hour * HOUR).toLocaleString("en-US", {
      timeZone: TZ,
    }),
    ...m,
    maxEnd: maxEnds[hour],
    segments: segments[hour].sort((a, b) => a.startMin - b.startMin),
  }));
}
