import { addDays, addMonths, endOfMonth, format, startOfMonth, startOfWeek } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { EventType } from "@/utils/event-barchart-formatter";
import { TZ } from "@/utils/time";

export type ReportRange = "daily" | "weekly" | "monthly";

export type SerializedEvent = {
  id: string;
  type: EventType;
  started_at: string;
  ended_at: string | null;
  event_date: string;
};

export type ReportTotals = {
  productive: number;
  personal: number;
  waste: number;
  total: number;
};

export type ReportBucket = ReportTotals & {
  date: string; // YYYY-MM-DD in Asia/Dhaka
  label: string; // Short X-axis label
  fullLabel: string; // Tooltip/table label
};

export type ReportResponse = {
  range: ReportRange;
  date: string; // Anchor YYYY-MM-DD in Asia/Dhaka
  periodLabel: string;
  periodStartDate: string; // YYYY-MM-DD inclusive
  periodEndDate: string; // YYYY-MM-DD inclusive
  totals: ReportTotals;
  buckets: ReportBucket[];
  events?: SerializedEvent[];
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 3600_000;

export function getDhakaDateString(date: Date = new Date()): string {
  const zoned = toZonedTime(date, TZ);
  return format(zoned, "yyyy-MM-dd");
}

export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const test = new Date(Date.UTC(y, m - 1, d));
  return (
    test.getUTCFullYear() === y &&
    test.getUTCMonth() === m - 1 &&
    test.getUTCDate() === d
  );
}

/** Returns a local-field Date representing midnight of `dateStr` in Asia/Dhaka calendar space (for date-fns arithmetic). */
export function toDhakaCalendarDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/** Converts a YYYY-MM-DD Dhaka date into its UTC start instant. */
export function getDhakaUtcStart(dateStr: string): Date {
  return fromZonedTime(toDhakaCalendarDate(dateStr), TZ);
}

export function shiftAnchorDate(dateStr: string, range: ReportRange, delta: number): string {
  const cal = toDhakaCalendarDate(dateStr);
  if (range === "daily") return format(addDays(cal, delta), "yyyy-MM-dd");
  if (range === "weekly") return format(addDays(cal, delta * 7), "yyyy-MM-dd");
  return format(addMonths(cal, delta), "yyyy-MM-dd");
}

export function getReportPeriod(range: ReportRange, anchorDateStr: string) {
  const anchorCal = toDhakaCalendarDate(anchorDateStr);

  if (range === "daily") {
    const startUtc = getDhakaUtcStart(anchorDateStr);
    const endUtc = new Date(startUtc.getTime() + DAY_MS);
    return {
      startDateStr: anchorDateStr,
      endDateStr: anchorDateStr,
      numDays: 1,
      startUtc,
      endUtc,
      periodLabel: format(anchorCal, "EEEE, MMM d, yyyy"),
    };
  }

  if (range === "weekly") {
    const weekStartCal = startOfWeek(anchorCal, { weekStartsOn: 6 }); // 1 for Sunday, 6 for Saturday
    const weekEndCal = addDays(weekStartCal, 6);
    const startDateStr = format(weekStartCal, "yyyy-MM-dd");
    const endDateStr = format(weekEndCal, "yyyy-MM-dd");
    const startUtc = getDhakaUtcStart(startDateStr);
    const endUtc = new Date(startUtc.getTime() + 7 * DAY_MS);
    const sameYear = weekStartCal.getFullYear() === weekEndCal.getFullYear();
    const periodLabel = sameYear
      ? `${format(weekStartCal, "MMM d")} – ${format(weekEndCal, "MMM d, yyyy")}`
      : `${format(weekStartCal, "MMM d, yyyy")} – ${format(weekEndCal, "MMM d, yyyy")}`;

    return {
      startDateStr,
      endDateStr,
      numDays: 7,
      startUtc,
      endUtc,
      periodLabel,
    };
  }

  // monthly
  const monthStartCal = startOfMonth(anchorCal);
  const monthEndCal = endOfMonth(anchorCal);
  const numDays = monthEndCal.getDate();
  const startDateStr = format(monthStartCal, "yyyy-MM-dd");
  const endDateStr = format(monthEndCal, "yyyy-MM-dd");
  const startUtc = getDhakaUtcStart(startDateStr);
  const endUtc = new Date(startUtc.getTime() + numDays * DAY_MS);

  return {
    startDateStr,
    endDateStr,
    numDays,
    startUtc,
    endUtc,
    periodLabel: format(monthStartCal, "MMMM yyyy"),
  };
}

type EventLike = {
  type: EventType;
  started_at: Date | string;
  ended_at: Date | string | null;
};

export function aggregateEventsByDay(
  events: EventLike[],
  periodStartUtc: Date,
  numDays: number,
  range: ReportRange,
  now: Date = new Date(),
): { buckets: ReportBucket[]; totals: ReportTotals } {
  const startMs = periodStartUtc.getTime();
  const endMs = startMs + numDays * DAY_MS;
  const nowMs = now.getTime();
  const startCal = toZonedTime(periodStartUtc, TZ);

  const buckets: ReportBucket[] = Array.from({ length: numDays }, (_, i) => {
    const cal = addDays(startCal, i);
    const date = format(cal, "yyyy-MM-dd");
    return {
      date,
      label: range === "weekly" ? format(cal, "EEE") : format(cal, "d"),
      fullLabel: format(cal, "EEE, MMM d, yyyy"),
      productive: 0,
      personal: 0,
      waste: 0,
      total: 0,
    };
  });

  const totals: ReportTotals = { productive: 0, personal: 0, waste: 0, total: 0 };

  for (const ev of events) {
    const evStart = Math.max(new Date(ev.started_at).getTime(), startMs);
    const evEnd = Math.min(
      ev.ended_at ? new Date(ev.ended_at).getTime() : nowMs,
      nowMs,
      endMs,
    );

    let cursor = evStart;
    while (cursor < evEnd) {
      const dayIdx = Math.floor((cursor - startMs) / DAY_MS);
      if (dayIdx < 0 || dayIdx >= numDays) break;

      const dayEnd = startMs + (dayIdx + 1) * DAY_MS;
      const next = Math.min(dayEnd, evEnd);
      const minutes = (next - cursor) / 60000;

      if (minutes > 0) {
        buckets[dayIdx][ev.type] += minutes;
        buckets[dayIdx].total += minutes;
        totals[ev.type] += minutes;
        totals.total += minutes;
      }
      cursor = next;
    }
  }

  return { buckets, totals };
}
