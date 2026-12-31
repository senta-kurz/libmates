import { db } from "@/lib/db";
import { isOnBreak, studyMinutes, type SessionTimes } from "@/lib/sessions";

/**
 * Quests ("challenge" in code and DB), SPECS.md §5.4. The system runs a fixed set of quests that start over on their
 * own: each template gets one quest per period (Q5: system-made only). Progress is computed from study sessions on
 * read, so it is always live; rewards are paid once, the first time anyone loads quests after the goal is reached.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Periods are counted from this Monday (UTC), so weekly quests run Monday to Monday. */
const EPOCH = Date.UTC(2026, 0, 5);
/** Expired quests are still checked this long, in case nobody loaded quests between goal and deadline. */
const LATE_CHECK_MS = 7 * DAY_MS;

type QuestType = "group_total_minutes" | "single_session_minutes";

const TEMPLATES: {
  key: string;
  title: string;
  description: string;
  type: QuestType;
  goalMinutes: number;
  periodDays: number;
  rewardCoins: number;
  rewardTickets: number;
}[] = [
  {
    key: "marathon-5h",
    title: "Study-Marathon",
    description: "study together for 5h",
    type: "group_total_minutes",
    goalMinutes: 300,
    periodDays: 7,
    rewardCoins: 20,
    rewardTickets: 1,
  },
  {
    key: "focus-buddies",
    title: "Focus buddies",
    description: "study 1h without a pause",
    type: "single_session_minutes",
    goalMinutes: 60,
    periodDays: 7,
    rewardCoins: 10,
    rewardTickets: 1,
  },
  {
    key: "marathon-3h",
    title: "Study-Marathon",
    description: "study together for 3h",
    type: "group_total_minutes",
    goalMinutes: 180,
    periodDays: 3,
    rewardCoins: 15,
    rewardTickets: 0,
  },
];

/** What the quest list shows; plain values so it can go to the client. */
export type QuestView = {
  id: string;
  title: string;
  description: string;
  type: QuestType;
  goalMinutes: number;
  deadline: string;
  rewardCoins: number;
  rewardTickets: number;
  joined: boolean;
  /** Group quests: everyone's minutes together. "Without a pause" quests: your longest stretch. */
  progressMinutes: number;
  /** You got the reward. */
  done: boolean;
  participants: number;
};

/** Make sure every template has its quest for the current period. Cheap: one insert that skips existing rows. */
async function ensureCurrentQuests(now: Date) {
  await db.challenge.createMany({
    skipDuplicates: true,
    data: TEMPLATES.map((t) => {
      const period = t.periodDays * DAY_MS;
      const index = Math.floor((now.getTime() - EPOCH) / period);
      return {
        id: `quest-${t.key}-${index}`,
        title: t.title,
        description: t.description,
        type: t.type,
        goalMinutes: t.goalMinutes,
        deadline: new Date(EPOCH + (index + 1) * period),
        rewardCoins: t.rewardCoins,
        rewardTickets: t.rewardTickets,
      };
    }),
  });
}

type Session = SessionTimes & {
  userId: string;
  endedAt: Date | null;
  durationMinutes: number | null;
};

/**
 * Study minutes of one session inside [from, to]. Breaks aren't study time. A session that only partly overlaps the
 * window counts in proportion (break times within a session aren't stored, so this is the fair estimate).
 */
export function minutesInWindow(s: Session, from: Date, to: Date, now: Date) {
  const end = s.endedAt ?? now;
  const start = Math.max(s.startedAt.getTime(), from.getTime());
  const stop = Math.min(end.getTime(), to.getTime());
  const span = end.getTime() - s.startedAt.getTime();
  if (stop <= start || span <= 0) return 0;
  const total = s.endedAt ? (s.durationMinutes ?? 0) : studyMinutes(s, now);
  return (total * (stop - start)) / span;
}

/** Longest stretch without a break, in whole minutes, studied inside [from, to]. */
export function bestStretchInWindow(
  s: Session,
  from: Date,
  to: Date,
  now: Date,
) {
  if (s.startedAt >= to) return 0;
  // Stored stretches can't be placed in time, so they count only for sessions started after joining.
  let best = s.startedAt >= from ? s.longestStretchSeconds : 0;
  if (!s.endedAt) {
    const at = new Date(Math.min(now.getTime(), to.getTime()));
    if (!isOnBreak(s, at)) {
      const start = Math.max(s.stretchStartedAt.getTime(), from.getTime());
      best = Math.max(best, (at.getTime() - start) / 1000);
    }
  }
  return Math.floor(best / 60);
}

type LoadedQuest = Awaited<ReturnType<typeof loadQuests>>[number];

async function loadQuests(now: Date) {
  return db.challenge.findMany({
    where: { deadline: { gt: new Date(now.getTime() - LATE_CHECK_MS) } },
    orderBy: { deadline: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      goalMinutes: true,
      deadline: true,
      rewardCoins: true,
      rewardTickets: true,
      completedAt: true,
      participants: {
        select: { userId: true, joinedAt: true, rewardedAt: true },
      },
    },
  });
}

/** Progress of every participant of every quest: minutes (group) or longest stretch (single). */
async function measure(quests: LoadedQuest[], now: Date) {
  const parts = quests.flatMap((q) => q.participants);
  if (parts.length === 0) return new Map<string, Map<string, number>>();
  const earliestJoin = new Date(
    Math.min(...parts.map((p) => p.joinedAt.getTime())),
  );
  const latestDeadline = new Date(
    Math.max(...quests.map((q) => q.deadline.getTime())),
  );
  const sessions: Session[] = await db.studySession.findMany({
    where: {
      userId: { in: [...new Set(parts.map((p) => p.userId))] },
      startedAt: { lt: latestDeadline },
      OR: [{ endedAt: null }, { endedAt: { gt: earliestJoin } }],
    },
    select: {
      userId: true,
      startedAt: true,
      endedAt: true,
      durationMinutes: true,
      breakSeconds: true,
      breakStartedAt: true,
      breakEndsAt: true,
      inLounge: true,
      stretchStartedAt: true,
      longestStretchSeconds: true,
    },
  });
  const byUser = new Map<string, Session[]>();
  for (const s of sessions) {
    byUser.set(s.userId, [...(byUser.get(s.userId) ?? []), s]);
  }

  const result = new Map<string, Map<string, number>>();
  for (const q of quests) {
    const perUser = new Map<string, number>();
    for (const p of q.participants) {
      const own = byUser.get(p.userId) ?? [];
      const value =
        q.type === "group_total_minutes"
          ? own.reduce(
              (sum, s) => sum + minutesInWindow(s, p.joinedAt, q.deadline, now),
              0,
            )
          : Math.max(
              0,
              ...own.map((s) =>
                bestStretchInWindow(s, p.joinedAt, q.deadline, now),
              ),
            );
      perUser.set(p.userId, Math.floor(value));
    }
    result.set(q.id, perUser);
  }
  return result;
}

/** Pay one participant: exactly once, thanks to the rewardedAt guard inside the transaction (SPECS.md §5.4). */
async function reward(q: LoadedQuest, userId: string, progress: number) {
  const now = new Date();
  await db.$transaction(async (tx) => {
    const { count } = await tx.challengeParticipant.updateMany({
      where: { challengeId: q.id, userId, rewardedAt: null },
      data: { rewardedAt: now, progress },
    });
    if (count === 0) return; // paid already (e.g. by a parallel request)
    await tx.user.update({
      where: { id: userId },
      data: {
        coins: { increment: q.rewardCoins },
        tickets: { increment: q.rewardTickets },
      },
    });
    await tx.userTransaction.create({
      data: {
        userId,
        amount: q.rewardCoins,
        reason: "quest_reward",
        refId: q.id,
      },
    });
    const tickets =
      q.rewardTickets > 0
        ? ` +${q.rewardTickets} ticket${q.rewardTickets > 1 ? "s" : ""}`
        : "";
    await tx.notification.create({
      data: {
        userId,
        type: "quest_completed",
        message: `Quest complete: ${q.title} (${q.description}) · +${q.rewardCoins} coins${tickets}`,
      },
    });
  });
}

/**
 * Pay out every quest whose goal was reached by its deadline. Group quests: all participants once the total is
 * reached. "Without a pause" quests: each participant on their own once their stretch is long enough.
 */
async function settle(
  quests: LoadedQuest[],
  progress: Map<string, Map<string, number>>,
) {
  for (const q of quests) {
    const perUser = progress.get(q.id) ?? new Map<string, number>();
    if (q.type === "group_total_minutes") {
      const total = [...perUser.values()].reduce((a, b) => a + b, 0);
      if (total < q.goalMinutes) continue;
      if (!q.completedAt) {
        await db.challenge.updateMany({
          where: { id: q.id, completedAt: null },
          data: { completedAt: new Date() },
        });
        q.completedAt = new Date();
      }
      for (const p of q.participants) {
        if (!p.rewardedAt) {
          await reward(q, p.userId, perUser.get(p.userId) ?? 0);
          p.rewardedAt = new Date();
        }
      }
    } else {
      for (const p of q.participants) {
        const best = perUser.get(p.userId) ?? 0;
        if (!p.rewardedAt && best >= q.goalMinutes) {
          await reward(q, p.userId, best);
          p.rewardedAt = new Date();
        }
      }
    }
  }
}

/** Create this period's quests, pay out finished ones and return the quests to show to `userId`. */
export async function getQuests(
  userId: string,
  now = new Date(),
): Promise<QuestView[]> {
  await ensureCurrentQuests(now);
  const quests = await loadQuests(now);
  const progress = await measure(quests, now);
  await settle(quests, progress);

  const views = quests
    .filter((q) => q.deadline > now)
    .map((q): QuestView => {
      const me = q.participants.find((p) => p.userId === userId);
      const perUser = progress.get(q.id) ?? new Map<string, number>();
      const value =
        q.type === "group_total_minutes"
          ? [...perUser.values()].reduce((a, b) => a + b, 0)
          : (perUser.get(userId) ?? 0);
      return {
        id: q.id,
        title: q.title,
        description: q.description,
        type: q.type,
        goalMinutes: q.goalMinutes,
        deadline: q.deadline.toISOString(),
        rewardCoins: q.rewardCoins,
        rewardTickets: q.rewardTickets,
        joined: Boolean(me),
        progressMinutes: Math.min(value, q.goalMinutes),
        done: Boolean(me?.rewardedAt),
        participants: q.participants.length,
      };
    })
    // A finished group quest you didn't join can't be joined any more.
    .filter(
      (v) =>
        v.joined ||
        !(
          v.type === "group_total_minutes" && v.progressMinutes >= v.goalMinutes
        ),
    );

  // Running quests you joined first, then ones to join, then finished ones.
  const rank = (v: QuestView) => (v.done ? 2 : v.joined ? 0 : 1);
  return views.sort(
    (a, b) => rank(a) - rank(b) || a.deadline.localeCompare(b.deadline),
  );
}

/** Join a quest that is still running. Only minutes after joining count. */
export async function joinQuest(userId: string, questId: string) {
  const now = new Date();
  const quest = await db.challenge.findUnique({
    where: { id: questId },
    select: { deadline: true, completedAt: true },
  });
  if (!quest || quest.deadline <= now || quest.completedAt) return false;
  await db.challengeParticipant.upsert({
    where: { challengeId_userId: { challengeId: questId, userId } },
    update: {},
    create: { challengeId: questId, userId, joinedAt: now },
  });
  return true;
}

/** Quest rewards the user hasn't seen yet, marked as seen (for the toast). Settles quests first. */
export async function takeQuestRewards(userId: string) {
  await getQuests(userId);
  const unread = await db.notification.findMany({
    where: { userId, type: "quest_completed", read: false },
    orderBy: { createdAt: "asc" },
    select: { id: true, message: true },
  });
  if (unread.length > 0) {
    await db.notification.updateMany({
      where: { id: { in: unread.map((n) => n.id) } },
      data: { read: true },
    });
  }
  return unread;
}
