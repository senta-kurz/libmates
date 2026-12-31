import { db } from "@/lib/db";
import { recordStudyDay } from "@/lib/streaks";

/** No heartbeat for this long -> the session ends at its last heartbeat (SPECS.md §5.1). */
export const HEARTBEAT_TIMEOUT_MS = 5 * 60 * 1000;
/** How often the client sends a heartbeat while studying. */
export const HEARTBEAT_INTERVAL_MS = 60 * 1000;
/** Break lengths a user can pick, in minutes (SPECS.md §5.1). */
export const BREAK_OPTIONS = [5, 10, 15, 30] as const;
/**
 * A Community Room visit is a break without a fixed end (SPECS.md §5.3). breakEndsAt is set this far ahead only so
 * the break fields stay "both set"; the visit ends when the user leaves or stops sending heartbeats.
 */
const LOUNGE_BREAK_MAX_MS = 12 * 60 * 60 * 1000;

/** The session fields needed to tell study time from break time. */
export type SessionTimes = {
  startedAt: Date;
  breakSeconds: number;
  breakStartedAt: Date | null;
  breakEndsAt: Date | null;
  inLounge: boolean;
  stretchStartedAt: Date;
  longestStretchSeconds: number;
};

type OpenSession = SessionTimes & { id: string; userId: string };

export const sessionTimesSelect = {
  startedAt: true,
  breakSeconds: true,
  breakStartedAt: true,
  breakEndsAt: true,
  inLounge: true,
  stretchStartedAt: true,
  longestStretchSeconds: true,
} as const;

/** Seconds of the current break that have passed by `now` (0 if there is none). A break stops at breakEndsAt. */
function runningBreakSeconds(s: SessionTimes, now: Date): number {
  if (!s.breakStartedAt || !s.breakEndsAt) return 0;
  const end = Math.min(now.getTime(), s.breakEndsAt.getTime());
  return Math.max(0, (end - s.breakStartedAt.getTime()) / 1000);
}

/** True while a break is running at `now`. */
export function isOnBreak(s: SessionTimes, now = new Date()): boolean {
  return Boolean(s.breakStartedAt && s.breakEndsAt && s.breakEndsAt > now);
}

/**
 * Seconds of the current stretch without a break at `at` (0 during a break). A break moves stretchStartedAt to its
 * end, so the stretch resumes on its own when a timed break runs out (SPECS.md §5.4, "without a pause").
 */
export function stretchSeconds(s: SessionTimes, at: Date): number {
  if (isOnBreak(s, at)) return 0;
  return Math.max(0, (at.getTime() - s.stretchStartedAt.getTime()) / 1000);
}

/** The stretch ends now: fold it into the longest one. */
function closedStretch(s: SessionTimes, at: Date) {
  return Math.max(s.longestStretchSeconds, Math.round(stretchSeconds(s, at)));
}

/** Whole minutes studied by `now`: time since the start minus all breaks. */
export function studyMinutes(s: SessionTimes, now = new Date()): number {
  const seconds =
    (now.getTime() - s.startedAt.getTime()) / 1000 -
    s.breakSeconds -
    runningBreakSeconds(s, now);
  return Math.max(0, Math.floor(seconds / 60));
}

/** Book a finished (or cut short) break into breakSeconds and clear it. Also leaves the Community Room. */
function settledBreak(s: SessionTimes, now: Date) {
  return {
    breakSeconds: s.breakSeconds + Math.round(runningBreakSeconds(s, now)),
    breakStartedAt: null,
    breakEndsAt: null,
    inLounge: false,
  };
}

/** End one session at `endedAt`, free the user's seat and update the streak. Sessions under 1 minute of study are discarded. */
export async function finishSession(session: OpenSession, endedAt: Date) {
  const duration = studyMinutes(session, endedAt);
  await db.$transaction([
    duration < 1
      ? db.studySession.deleteMany({ where: { id: session.id, endedAt: null } })
      : db.studySession.updateMany({
          where: { id: session.id, endedAt: null },
          data: {
            endedAt,
            durationMinutes: duration,
            longestStretchSeconds: closedStretch(session, endedAt),
            ...settledBreak(session, endedAt),
          },
        }),
    db.seat.updateMany({
      where: { occupiedBy: session.userId },
      data: { occupiedBy: null },
    }),
  ]);
  if (duration >= 1) await recordStudyDay(session.userId, endedAt);
}

/**
 * Close every session whose client stopped sending heartbeats. A break keeps the seat: the timeout counts from
 * the later of the last heartbeat and the end of the break. A Community Room visit has no real end, so there it
 * counts from the last heartbeat. Runs lazily on library requests (no cron needed).
 */
export async function endStaleSessions(now = new Date()) {
  const cutoff = new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS);
  const stale = await db.studySession.findMany({
    where: {
      endedAt: null,
      lastHeartbeatAt: { lt: cutoff },
      OR: [
        { breakEndsAt: null },
        { breakEndsAt: { lt: cutoff } },
        { inLounge: true },
      ],
    },
    select: {
      id: true,
      userId: true,
      lastHeartbeatAt: true,
      ...sessionTimesSelect,
    },
  });
  for (const s of stale) {
    const lastSign =
      !s.inLounge && s.breakEndsAt && s.breakEndsAt > s.lastHeartbeatAt
        ? s.breakEndsAt
        : s.lastHeartbeatAt;
    await finishSession(s, lastSign);
  }
}

/** The user's live session with its seat, or null. */
export async function getOpenSession(userId: string) {
  return db.studySession.findFirst({
    where: { userId, endedAt: null },
    orderBy: { startedAt: "desc" },
    select: { id: true, userId: true, seatId: true, ...sessionTimesSelect },
  });
}

/** Start a break of `minutes` on the user's open session. Returns false if there is no session. */
export async function startBreak(
  userId: string,
  minutes: number,
  now = new Date(),
): Promise<boolean> {
  const open = await getOpenSession(userId);
  if (!open || open.inLounge) return false;
  await db.studySession.update({
    where: { id: open.id },
    data: {
      ...settledBreak(open, now), // books an earlier break that already ran out
      breakStartedAt: now,
      breakEndsAt: new Date(now.getTime() + minutes * 60_000),
      longestStretchSeconds: closedStretch(open, now),
      stretchStartedAt: new Date(now.getTime() + minutes * 60_000),
      lastHeartbeatAt: now,
    },
  });
  return true;
}

/**
 * Go to the Community Room (SPECS.md §5.3): starts a break without a fixed end (a running timed break is booked
 * first). The seat stays reserved. Returns false without a seated session.
 */
export async function enterLounge(userId: string, now = new Date()) {
  const open = await getOpenSession(userId);
  if (!open?.seatId) return false;
  if (open.inLounge) return true;
  await db.studySession.update({
    where: { id: open.id },
    data: {
      ...settledBreak(open, now),
      breakStartedAt: now,
      breakEndsAt: new Date(now.getTime() + LOUNGE_BREAK_MAX_MS),
      inLounge: true,
      longestStretchSeconds: closedStretch(open, now),
      stretchStartedAt: new Date(now.getTime() + LOUNGE_BREAK_MAX_MS),
      lastHeartbeatAt: now,
    },
  });
  return true;
}

/** End the running break early (or leave the Community Room), or tidy up one that already ran out. */
export async function endBreak(userId: string, now = new Date()) {
  const open = await getOpenSession(userId);
  if (!open?.breakStartedAt) return;
  await db.studySession.update({
    where: { id: open.id },
    data: {
      ...settledBreak(open, now),
      // Cut short: the next stretch starts now (a break that ran out already set its end as the start).
      ...(isOnBreak(open, now) ? { stretchStartedAt: now } : {}),
      lastHeartbeatAt: now,
    },
  });
}

/** Timer data for the client, as plain values (ISO strings) so it can cross the server/client boundary. */
export function timerProps(s: SessionTimes, now = new Date()) {
  const onBreak = isOnBreak(s, now);
  return {
    startedAt: s.startedAt.toISOString(),
    /** All break seconds so far, including the running break up to now. */
    breakSeconds: s.breakSeconds + (onBreak ? 0 : runningBreakSeconds(s, now)),
    breakStartedAt: onBreak ? s.breakStartedAt!.toISOString() : null,
    breakEndsAt: onBreak ? s.breakEndsAt!.toISOString() : null,
    /** In the Community Room: the break counts up instead of down. */
    inLounge: onBreak && s.inLounge,
    initialMinutes: studyMinutes(s, now),
    now: now.toISOString(),
  };
}
