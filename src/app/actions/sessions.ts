"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { endStaleSessions, finishSession, getOpenSession } from "@/lib/sessions";

async function requireUserId() {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  return userId;
}

/** Take a free study seat and start a session (SPECS.md §5.1). Moving seats keeps the running session. */
export async function takeSeat(seatId: string) {
  const userId = await requireUserId();
  await endStaleSessions();

  const seat = await db.seat.findUnique({ where: { id: seatId }, select: { zone: true, occupiedBy: true } });
  if (!seat || seat.zone !== "study") redirect("/library");
  if (seat.occupiedBy === userId) redirect("/library/desk");

  const open = await getOpenSession(userId);

  // Claim atomically: only succeeds if the seat is still free (first one wins).
  const claimed = await db.$transaction(async (tx) => {
    await tx.seat.updateMany({ where: { occupiedBy: userId }, data: { occupiedBy: null } });
    const { count } = await tx.seat.updateMany({ where: { id: seatId, occupiedBy: null }, data: { occupiedBy: userId } });
    if (count === 0) return false;
    if (open) {
      await tx.studySession.update({ where: { id: open.id }, data: { seatId, lastHeartbeatAt: new Date() } });
    } else {
      await tx.studySession.create({ data: { userId, seatId } });
    }
    return true;
  });

  if (!claimed) {
    // Put the user back on their old seat if they were moving.
    if (open?.seatId) {
      await db.seat.updateMany({ where: { id: open.seatId, occupiedBy: null }, data: { occupiedBy: userId } });
    }
    redirect("/library?error=taken");
  }

  revalidatePath("/library");
  redirect("/library/desk");
}

/** End the current session and free the seat. */
export async function leaveSeat() {
  const userId = await requireUserId();
  const open = await getOpenSession(userId);
  if (open) await finishSession(open, new Date());
  revalidatePath("/library");
  redirect("/library");
}

/** Keep the session alive. Returns false if it already ended (e.g. after the laptop slept > 5 min). */
export async function heartbeat(): Promise<boolean> {
  const userId = await getUserId();
  if (!userId) return false;
  await endStaleSessions();
  const { count } = await db.studySession.updateMany({
    where: { userId, endedAt: null },
    data: { lastHeartbeatAt: new Date() },
  });
  return count > 0;
}
