import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

const TZ = "Asia/Dhaka";

export async function GET() {
  const now = new Date();

  const dhakaDate = toZonedTime(now, TZ);

  const start = fromZonedTime(
    new Date(
      dhakaDate.getFullYear(),
      dhakaDate.getMonth(),
      dhakaDate.getDate(),
      0,
      0,
      0,
      0,
    ),
    TZ,
  );
  // const start = new Date(toZonedTime(now, TZ).setHours(0, 0, 0, 0));

  const events = await prisma.event.findMany({
    where: {
      // Include any event that overlaps with today
      OR: [{ ended_at: null }, { ended_at: { gt: start } }],
    },
    orderBy: { started_at: "asc" },
  });

  const minutes = Array.from({ length: 24 }, () => ({
    productive: 0,
    personal: 0,
    waste: 0,
  }));

  const HOUR = 3600_000;
  const nowMs = now.getTime();

  for (const ev of events) {
    const startMs = Math.max(ev.started_at.getTime(), start.getTime());
    const endMs = Math.min(ev.ended_at?.getTime() ?? nowMs, nowMs);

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

  return NextResponse.json(
    minutes.map((m, hour) => ({
      hour,
      date: new Date(start.getTime() + hour * 3600_000).toLocaleString(
        "en-US",
        {
          timeZone: "Asia/Dhaka",
        },
      ),
      ...m,
    })),
  );
}
