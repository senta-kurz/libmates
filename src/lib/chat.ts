import { db } from "@/lib/db";
import { getOpenSession } from "@/lib/sessions";

/** Community Room chat (SPECS.md §5.3). */
export const MAX_MESSAGE_LENGTH = 500;
/** Messages older than this are deleted. */
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
/** The chat shows the most recent messages only. */
const PAGE_SIZE = 50;
/** One message per second at most, so nobody floods the room. */
const MIN_GAP_MS = 1_000;

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  mine: boolean;
  author: { id: string; displayName: string; avatar: string | null };
};

/**
 * Only users in the Community Room may read or write the chat. Being there is a break, so chatting never counts as
 * study time (SPECS.md §5.3).
 */
export async function canUseChat(userId: string) {
  const open = await getOpenSession(userId);
  return Boolean(open?.seatId && open.inLounge);
}

/**
 * Basic word filter (SPECS.md Q6): masks common English and German swear words, whole words only, case ignored.
 * Extend the list as moderation needs grow.
 */
const BLOCKED_WORDS = [
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "asshole",
  "cunt",
  "bastard",
  "scheisse",
  "scheiße",
  "arschloch",
  "fotze",
  "hurensohn",
  "wichser",
  "fick",
  "ficken",
  "schlampe",
];
const BLOCKED = new RegExp(
  `(?<![\\p{L}\\p{N}])(${BLOCKED_WORDS.join("|")})(?![\\p{L}\\p{N}])`,
  "giu",
);

export function filterWords(text: string) {
  return text.replace(BLOCKED, (word) => "*".repeat([...word].length));
}

/** Trim, collapse runs of blank lines, filter; null if nothing is left or it is too long. */
export function cleanBody(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const body = raw.trim().replace(/\n{3,}/g, "\n\n");
  if (!body || [...body].length > MAX_MESSAGE_LENGTH) return null;
  return filterWords(body);
}

/** Latest messages of the last 7 days, oldest first; without deleted ones and those the user reported. */
export async function listMessages(userId: string): Promise<ChatMessage[]> {
  const rows = await db.communityRoomMessage.findMany({
    where: {
      deletedAt: null,
      createdAt: { gte: new Date(Date.now() - RETENTION_MS) },
      reports: { none: { userId } },
    },
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      body: true,
      createdAt: true,
      user: { select: { id: true, displayName: true, avatar: true } },
    },
  });
  return rows.reverse().map((m) => ({
    id: m.id,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    mine: m.user.id === userId,
    author: m.user,
  }));
}

/** Store a message. Returns false if the user wrote one less than a second ago. Also drops expired messages. */
export async function postMessage(userId: string, body: string) {
  const now = new Date();
  const last = await db.communityRoomMessage.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (last && now.getTime() - last.createdAt.getTime() < MIN_GAP_MS)
    return false;
  await db.$transaction([
    db.communityRoomMessage.create({ data: { userId, body } }),
    db.communityRoomMessage.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - RETENTION_MS) } },
    }),
  ]);
  return true;
}

/** Soft-delete one of the user's own messages. Returns false if it isn't theirs. */
export async function deleteOwnMessage(userId: string, messageId: string) {
  const { count } = await db.communityRoomMessage.updateMany({
    where: { id: messageId, userId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  return count > 0;
}

/** Report someone else's message: hidden for the reporter from now on, flagged for moderation. */
export async function reportMessage(userId: string, messageId: string) {
  const message = await db.communityRoomMessage.findUnique({
    where: { id: messageId },
    select: { userId: true },
  });
  if (!message || message.userId === userId) return false;
  await db.$transaction([
    db.communityRoomMessageReport.upsert({
      where: { messageId_userId: { messageId, userId } },
      update: {},
      create: { messageId, userId },
    }),
    db.communityRoomMessage.update({
      where: { id: messageId },
      data: { reported: true },
    }),
  ]);
  return true;
}
