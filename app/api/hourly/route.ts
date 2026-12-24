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
      0 ,0, 0, 0,
    ),
    TZ,
  );
  // const start = new Date(toZonedTime(now, TZ).setHours(0, 0, 0, 0));

  const events = await prisma.event.findMany({
    where: { started_at: { gte: start } },
    orderBy: { started_at: "asc" },
  });

  const minutes = Array.from({ length: 24 }, () => ({
    productive: 0,
    personal: 0,
    waste: 0,
  }));
  for (const ev of events) {
    const startMs = Math.max(ev.started_at.getTime(), start.getTime());
    const endMs = ev.ended_at ? ev.ended_at.getTime() : Date.now();
    if (endMs <= startMs) continue;

    let cursor = startMs;
    while (cursor < endMs) {
      const nextHour = Math.min(new Date(cursor).getTime() + 3600_000, endMs);
      const date = new Date(toZonedTime(new Date(cursor), TZ));
      const slot = minutes[date.getHours() % 24];
      slot[ev.type] += (nextHour - cursor) / 60000;
      cursor = nextHour;
    }
  }

  console.log(
    "start:",
    start.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
    }),
  );
  console.log(
    "start:",
    new Date(start.getTime() + 0 * 3600_000).toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
    }),
  );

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
