-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('productive', 'personal', 'waste');

-- CreateTable
CREATE TABLE "events" (
    "id" BIGSERIAL NOT NULL,
    "type" "EventType" NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "event_date" DATE NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);
