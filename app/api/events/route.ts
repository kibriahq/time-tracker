import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toZonedTime } from "date-fns-tz";

const TZ = "Asia/Dhaka";
const TYPES = ["productive", "personal", "waste"] as const;
type EventType = (typeof TYPES)[number];

export async function POST(req: Request) {
  let body: { type?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const type = body?.type as EventType | undefined;
  if (typeof type !== "string" || type.trim() === "" || !TYPES.includes(type)) {
    return NextResponse.json(
      { error: `Invalid type: must be one of ${TYPES.join(", ")}` },
      { status: 400 },
    );
  }
  const now = new Date();
  // stop previous active
  const active = await prisma.event.findFirst({ where: { ended_at: null }, orderBy: { started_at: "desc" } });
  if (active) {
    // same button pressed again: return ongoing
    if (active.type === type) {
      return NextResponse.json({
        ...active,
        id: active.id.toString(),
      });
    }
    await prisma.event.update({ where: { id: active.id }, data: { ended_at: now } });
  }
  const ev = await prisma.event.create({
    data: { type, started_at: now, event_date: toZonedTime(now, TZ) },
  });
  return NextResponse.json({ ...ev, id: ev.id.toString() });
}

export async function GET() {
  const active = await prisma.event.findFirst({ where: { ended_at: null }, orderBy: { started_at: "desc" } });
  return NextResponse.json(active ? { ...active, id: active.id.toString() } : null);
}
