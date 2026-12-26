import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  aggregateEventsByDay,
  getDhakaDateString,
  getReportPeriod,
  isValidDateString,
  type ReportRange,
  type ReportResponse,
  type SerializedEvent,
} from "@/utils/reports-formatter";

const RANGES: readonly ReportRange[] = ["daily", "weekly", "monthly"];

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const rawRange = searchParams.get("range") ?? "daily";
  if (!RANGES.includes(rawRange as ReportRange)) {
    return NextResponse.json(
      { error: `Invalid range: must be one of ${RANGES.join(", ")}` },
      { status: 400 },
    );
  }
  const range = rawRange as ReportRange;

  const now = new Date();
  const rawDate = searchParams.get("date") ?? getDhakaDateString(now);
  if (!isValidDateString(rawDate)) {
    return NextResponse.json(
      { error: "Invalid date: expected YYYY-MM-DD" },
      { status: 400 },
    );
  }

  const period = getReportPeriod(range, rawDate);

  const dbEvents = await prisma.event.findMany({
    where: {
      started_at: { lt: period.endUtc },
      OR: [{ ended_at: null }, { ended_at: { gt: period.startUtc } }],
    },
    orderBy: { started_at: "asc" },
  });

  const { buckets, totals } = aggregateEventsByDay(
    dbEvents,
    period.startUtc,
    period.numDays,
    range,
    now,
  );

  const payload: ReportResponse = {
    range,
    date: rawDate,
    periodLabel: period.periodLabel,
    periodStartDate: period.startDateStr,
    periodEndDate: period.endDateStr,
    totals,
    buckets,
  };

  if (range === "daily") {
    payload.events = dbEvents.map(
      (ev): SerializedEvent => ({
        id: ev.id.toString(),
        type: ev.type,
        started_at: ev.started_at.toISOString(),
        ended_at: ev.ended_at ? ev.ended_at.toISOString() : null,
        event_date: ev.event_date.toISOString(),
      }),
    );
  }

  return NextResponse.json(payload);
}
