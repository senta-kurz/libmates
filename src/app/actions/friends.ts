"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";

export type SendRequestState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

const nameSchema = z.string().trim().min(1, "Enter a display name.").max(40);

async function requireUserId() {
  const userId = await getUserId();
  if (!userId) throw new Error("Not signed in");
  return userId;
}

/** Send a request by display name (case-insensitive). If they already asked you, this accepts it. */
export async function sendFriendRequest(_prev: SendRequestState, formData: FormData): Promise<SendRequestState> {
  const userId = await requireUserId();
  const parsed = nameSchema.safeParse(formData.get("displayName"));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  try {
    const target = await db.user.findFirst({
      where: { displayName: { equals: parsed.data, mode: "insensitive" } },
      select: { id: true, displayName: true },
    });
    if (!target) return { status: "error", message: `No one called "${parsed.data}" found.` };
    if (target.id === userId) return { status: "error", message: "That's you! Try a friend's name." };

    const existing = await db.friendship.findFirst({
      where: {
        OR: [
          { userId, friendId: target.id },
          { userId: target.id, friendId: userId },
        ],
      },
    });

    if (existing?.status === "accepted") {
      return { status: "error", message: `You and ${target.displayName} are already friends.` };
    }
    if (existing && existing.userId === userId) {
      return { status: "error", message: `You already sent ${target.displayName} a request.` };
    }
    if (existing) {
      // They asked first -> accept instead of creating a second row.
      await db.friendship.update({
        where: { userId_friendId: { userId: target.id, friendId: userId } },
        data: { status: "accepted" },
      });
      revalidatePath("/");
      return { status: "success", message: `You and ${target.displayName} are now friends!` };
    }

    const me = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { displayName: true } });
    await db.$transaction([
      db.friendship.create({ data: { userId, friendId: target.id } }),
      db.notification.create({
        data: { userId: target.id, type: "friend_request", message: `${me.displayName} wants to be your friend.` },
      }),
    ]);
    revalidatePath("/");
    return { status: "success", message: `Request sent to ${target.displayName}.` };
  } catch (error) {
    console.error("sendFriendRequest failed:", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}

/** Accept a pending request that `requesterId` sent to me. */
export async function acceptFriendRequest(requesterId: string) {
  const userId = await requireUserId();
  await db.friendship.updateMany({
    where: { userId: requesterId, friendId: userId, status: "pending" },
    data: { status: "accepted" },
  });
  revalidatePath("/");
}

/** Decline a request sent to me, or cancel one I sent. */
export async function dismissFriendRequest(otherId: string) {
  const userId = await requireUserId();
  await db.friendship.deleteMany({
    where: {
      status: "pending",
      OR: [
        { userId: otherId, friendId: userId },
        { userId, friendId: otherId },
      ],
    },
  });
  revalidatePath("/");
}

/** Remove an accepted friendship (either direction). */
export async function removeFriend(friendId: string) {
  const userId = await requireUserId();
  await db.friendship.deleteMany({
    where: {
      status: "accepted",
      OR: [
        { userId, friendId },
        { userId: friendId, friendId: userId },
      ],
    },
  });
  revalidatePath("/");
}
