import { fromZonedTime, toZonedTime } from "date-fns-tz";

const TZ = "Asia/Dhaka";

export const now = new Date();

const dhakaDate = toZonedTime(now, TZ);

export const start = fromZonedTime(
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
