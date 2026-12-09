-- Additive site activity counting (T8; S8, L4, L8 «8 si»): one enum type and the `SiteActivityDay` table. Every object
-- is new, so no existing row is rewritten and nothing is deleted. Prisma generated the type, the table, the primary key,
-- and the default; it cannot express the CHECK constraint, so `schema.prisma` only documents it and this file states it.
--
-- What a row is: one calendar day in `America/Mexico_City`, one of the two anonymous pages the owner approved
-- (`LANDING_VIEW` for the landing, `CHOOSER_VIEW` for `/crear`), and how many openings that pair counted. Nothing about
-- the visitor is stored — no IP address, user agent, referrer, cookie, session, token, or slug — and there is no foreign
-- key, because a landing visit belongs to no invitation. The count is reported as «aperturas», never as «personas»: a
-- count of openings cannot be traced back to a person, and deduplication would need an identifier this table does not
-- have.
--
-- The primary key `(day, source)` is also the upsert's conflict target: one increment is
-- `INSERT … ON CONFLICT ("day", "source") DO UPDATE SET "count" = "count" + 1`, so a retry and two concurrent requests
-- both increment the same row instead of duplicating it. Its leading column serves the administrator's window read and
-- the retention delete, so the table needs no second index. Rows older than ninety days are deleted by
-- `pnpm analytics:retention`, exactly like `InvitationView`.

-- CreateEnum
-- The two pages whose openings are counted (S8): counted together and separately.
CREATE TYPE "SiteActivitySource" AS ENUM ('LANDING_VIEW', 'CHOOSER_VIEW');

-- CreateTable
-- One counted pair of a Ciudad de México calendar day and an anonymous site page.
CREATE TABLE "SiteActivityDay" (
    -- The calendar day the openings were counted in, cut in `America/Mexico_City` by the writing statement.
    "day" DATE NOT NULL,
    "source" "SiteActivitySource" NOT NULL,
    -- How many openings of that page that day. The upsert increments it; the check below keeps it non-negative.
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SiteActivityDay_pkey" PRIMARY KEY ("day", "source")
);

-- A counter is never negative: the API only increments, and a hand-written statement that would subtract below zero is
-- refused instead of storing a count no read can explain.
ALTER TABLE "SiteActivityDay"
ADD CONSTRAINT "SiteActivityDay_count_non_negative"
CHECK ("count" >= 0);
