import { db } from "@/lib/db";
import {
  HEARTBEAT_TIMEOUT_MS,
  isOnBreak,
  sessionTimesSelect,
  studyMinutes,
} from "@/lib/sessions";
import { effectiveStreak } from "@/lib/streaks";

export type FriendStatus =
  { kind: "studying"; minutes: number; onBreak: boolean } | { kind: "offline" };

export type FriendSummary = {
  id: string;
  displayName: string;
  avatar: string | null;
  streak: number;
  status: FriendStatus;
  /** I muted nudges from this friend. */
  nudgesMuted: boolean;
};

export type FriendRequest = {
  id: string;
  displayName: string;
  avatar: string | null;
};

export type FriendsOverview = {
  friends: FriendSummary[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};

/** Friends (studying first, longest session first, then by name) plus open requests in both directions. */
export async function getFriendsOverview(
  userId: string,
  now = new Date(),
): Promise<FriendsOverview> {
  const liveSince = new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS);
  const person = {
    select: {
      id: true,
      displayName: true,
      avatar: true,
      timeZone: true,
      streak: { select: { currentStreak: true, lastStudyDate: true } },
      sessions: {
        where: {
          endedAt: null,
          OR: [
            { lastHeartbeatAt: { gte: liveSince } },
            { breakEndsAt: { gte: liveSince } },
          ],
        },
        orderBy: { startedAt: "desc" as const },
        take: 1,
        select: sessionTimesSelect,
      },
    },
  };

  const rows = await db.friendship.findMany({
    where: { OR: [{ userId }, { friendId: userId }] },
    include: { user: person, friend: person },
  });

  const overview: FriendsOverview = { friends: [], incoming: [], outgoing: [] };

  for (const row of rows) {
    const other = row.userId === userId ? row.friend : row.user;
    if (row.status === "pending") {
      const request = {
        id: other.id,
        displayName: other.displayName,
        avatar: other.avatar,
      };
      (row.friendId === userId ? overview.incoming : overview.outgoing).push(
        request,
      );
      continue;
    }
    const live = other.sessions[0];
    overview.friends.push({
      id: other.id,
      displayName: other.displayName,
      avatar: other.avatar,
      streak: effectiveStreak(other.streak, other.timeZone, now),
      nudgesMuted: row.userId === userId ? row.userMuted : row.friendMuted,
      status: live
        ? {
            kind: "studying",
            minutes: studyMinutes(live, now),
            onBreak: isOnBreak(live, now),
          }
        : { kind: "offline" },
    });
  }

  overview.friends.sort((a, b) => {
    const am = a.status.kind === "studying" ? a.status.minutes : -1;
    const bm = b.status.kind === "studying" ? b.status.minutes : -1;
    return bm - am || a.displayName.localeCompare(b.displayName);
  });
  overview.incoming.sort((a, b) => a.displayName.localeCompare(b.displayName));
  overview.outgoing.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return overview;
}

/** "1h 05 min" — the format used in the Home mockup. */
export function formatStudyTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, "0")} min`;
}
