import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const active = await prisma.event.findFirst({ where: { ended_at: null }, orderBy: { started_at: "desc" } });
  return NextResponse.json(active ? { ...active, id: active.id.toString() } : null);
}
