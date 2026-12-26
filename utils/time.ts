import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const TZ = "Asia/Dhaka";

export function getDhakaDayStart(date: Date = new Date()): Date {
  const dhakaDate = toZonedTime(date, TZ);

  return fromZonedTime(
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
}

export const now = new Date();

export const start = getDhakaDayStart(now);


// const start = new Date(toZonedTime(now, TZ).setHours(0, 0, 0, 0));
