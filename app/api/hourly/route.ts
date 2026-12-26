import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { now, start } from "@/utils/time";

export async function GET() {
  const events = await prisma.event.findMany({
    where: {
      // Include any event that overlaps with today
      OR: [{ ended_at: null }, { ended_at: { gt: start } }],
    },
    orderBy: { started_at: "asc" },
  });
  console.log("now", now.toDateString(), now.toLocaleTimeString());
  console.log("start", start.toDateString(), start.toLocaleTimeString());
  return NextResponse.json(
    events.map((event) => ({
      ...event,
      id: event.id.toString(),
    })),
  );
}
