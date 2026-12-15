import { db } from "@/lib/db";
import { HEARTBEAT_TIMEOUT_MS } from "@/lib/sessions";

/** At most one nudge per friend per 2 hours (SPECS.md §5.2). */
export const NUDGE_COOLDOWN_MS = 2 * 60 * 60 * 1000;
/** Nudges older than this are no longer "just started" news and are dropped silently. */
export const NUDGE_FRESH_MS = 10 * 60 * 1000;

export type Nudge = { id: string; friend: { id: string; displayName: string; avatar: string | null } };

const liveSession = (now: Date) => ({ endedAt: null, lastHeartbeatAt: { gte: new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS) } });

/**
 * `actorId` just started a session: nudge every friend who
 * - hasn't muted nudges (globally or for this friend),
 * - isn't studying right now,
 * - hasn't been nudged about this friend in the last 2 hours.
 * Returns the number of nudges created.
 */
export async function sendStudyNudges(actorId: string, now = new Date()): Promise<number> {
  const rows = await db.friendship.findMany({
    where: { status: "accepted", OR: [{ userId: actorId }, { friendId: actorId }] },
    select: { userId: true, friendId: true, userMuted: true, friendMuted: true },
  });
  // The recipient's mute flag is the one on their side of the row.
  const candidates = rows.flatMap((r) =>
    r.userId === actorId ? (r.friendMuted ? [] : [r.friendId]) : r.userMuted ? [] : [r.userId],
  );
  if (candidates.length === 0) return 0;

  const [actor, recipients] = await Promise.all([
    db.user.findUnique({ where: { id: actorId }, select: { displayName: true } }),
    db.user.findMany({
      where: {
        id: { in: candidates },
        nudgesMuted: false,
        sessions: { none: liveSession(now) },
        notifications: {
          none: { type: "friend_started", actorId, createdAt: { gte: new Date(now.getTime() - NUDGE_COOLDOWN_MS) } },
        },
      },
      select: { id: true },
    }),
  ]);
  if (!actor || recipients.length === 0) return 0;

  await db.notification.createMany({
    data: recipients.map((r) => ({
      userId: r.id,
      actorId,
      type: "friend_started" as const,
      message: `${actor.displayName} just started studying 📚`,
      createdAt: now,
    })),
  });
  return recipients.length;
}

/**
 * Unread nudges for `userId`, marked as read. Returns only the ones worth a toast: fresh, the friend is still
 * studying, and the user isn't studying themselves (anything else is dropped silently).
 */
export async function takeNudges(userId: string, now = new Date()): Promise<Nudge[]> {
  const unread = await db.notification.findMany({
    where: { userId, type: "friend_started", read: false },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      createdAt: true,
      actor: { select: { id: true, displayName: true, avatar: true, sessions: { where: liveSession(now), take: 1, select: { id: true } } } },
    },
  });
  if (unread.length === 0) return [];

  const [, me] = await Promise.all([
    db.notification.updateMany({ where: { id: { in: unread.map((n) => n.id) } }, data: { read: true } }),
    db.user.findUnique({
      where: { id: userId },
      select: { nudgesMuted: true, sessions: { where: liveSession(now), take: 1, select: { id: true } } },
    }),
  ]);
  if (!me || me.nudgesMuted || me.sessions.length > 0) return [];

  return unread.flatMap((n) =>
    n.actor && n.actor.sessions.length > 0 && now.getTime() - n.createdAt.getTime() <= NUDGE_FRESH_MS
      ? [{ id: n.id, friend: { id: n.actor.id, displayName: n.actor.displayName, avatar: n.actor.avatar } }]
      : [],
  );
}
