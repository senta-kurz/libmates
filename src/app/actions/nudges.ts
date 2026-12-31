"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { takeNudges, type Nudge } from "@/lib/nudges";

/** Polled by the toast stack (SPECS.md §5.2: nudge within 30 s). */
export async function pollNudges(): Promise<Nudge[]> {
  const userId = await getUserId();
  if (!userId) return [];
  return takeNudges(userId);
}

/** Turn all nudges off or on. Turning them off also drops nudges that are still waiting. */
export async function setNudgesMuted(muted: boolean) {
  const userId = await getUserId();
  if (!userId) return;
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { nudgesMuted: muted } }),
    ...(muted
      ? [db.notification.updateMany({ where: { userId, type: "friend_started", read: false }, data: { read: true } })]
      : []),
  ]);
  revalidatePath("/", "layout"); // Home and Settings show the switch
}

/** Mute or unmute nudges from one friend. The flag sits on my side of the friendship row. */
export async function setFriendNudgesMuted(friendId: string, muted: boolean) {
  const userId = await getUserId();
  if (!userId) return;
  await db.$transaction([
    db.friendship.updateMany({ where: { userId, friendId, status: "accepted" }, data: { userMuted: muted } }),
    db.friendship.updateMany({ where: { userId: friendId, friendId: userId, status: "accepted" }, data: { friendMuted: muted } }),
    ...(muted
      ? [db.notification.updateMany({ where: { userId, actorId: friendId, type: "friend_started", read: false }, data: { read: true } })]
      : []),
  ]);
  revalidatePath("/");
}
