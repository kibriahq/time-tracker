import { start, now } from "@/utils/time";

type EventType = "productive" | "personal" | "waste";

type Event = {
  id: bigint;
  type: EventType;
  started_at: Date;
  ended_at: Date | null;
};

export function eventBarchartFormatter(events: Event[]) {
  const minutes = Array.from({ length: 24 }, () => ({
    productive: 0,
    personal: 0,
    waste: 0,
  }));

  const HOUR = 3600_000;
  const nowMs = now.getTime();

  for (const ev of events) {
    const startMs = Math.max(
      new Date(ev.started_at).getTime(),
      start.getTime(),
    );
    const endMs = Math.min(
      ev.ended_at ? new Date(ev.ended_at).getTime() : nowMs,
      nowMs,
    );

    let cursor = startMs;
    while (cursor < endMs) {
      // "start" is Dhaka midnight, so the offset from it gives the local hour
      const hour = Math.floor((cursor - start.getTime()) / HOUR);
      const hourEnd = start.getTime() + (hour + 1) * HOUR;
      const next = Math.min(hourEnd, endMs);

      minutes[hour][ev.type] += (next - cursor) / 60000;
      cursor = next;
    }
  }

  return minutes.map((m, hour) => ({
    hour,
    date: new Date(start.getTime() + hour * 3600_000).toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
    }),
    ...m,
  }));
}
