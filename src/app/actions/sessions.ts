"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import {
  BREAK_OPTIONS,
  endBreak,
  endStaleSessions,
  enterLounge,
  finishSession,
  getOpenSession,
  startBreak,
} from "@/lib/sessions";
import { sendStudyNudges } from "@/lib/nudges";
import { isRetiredSeat } from "@/lib/seats";

async function requireUserId() {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  return userId;
}

/** Take a free study seat and start a session (SPECS.md §5.1). Moving seats keeps the running session. */
export async function takeSeat(seatId: string) {
  const userId = await requireUserId();
  await endStaleSessions();

  const seat = await db.seat.findUnique({
    where: { id: seatId },
    select: { zone: true, occupiedBy: true },
  });
  if (!seat || seat.zone !== "study" || isRetiredSeat(seatId))
    redirect("/library");
  if (seat.occupiedBy === userId) redirect("/library/desk");

  const open = await getOpenSession(userId);
  // Picking a seat from the Community Room ends the visit: back to studying.
  if (open?.inLounge) await endBreak(userId);

  // Claim atomically: only succeeds if the seat is still free (first one wins).
  const claimed = await db.$transaction(
    async (tx): Promise<"started" | "moved" | false> => {
      await tx.seat.updateMany({
        where: { occupiedBy: userId },
        data: { occupiedBy: null },
      });
      const { count } = await tx.seat.updateMany({
        where: { id: seatId, occupiedBy: null },
        data: { occupiedBy: userId },
      });
      if (count === 0) return false;
      if (open) {
        await tx.studySession.update({
          where: { id: open.id },
          data: { seatId, lastHeartbeatAt: new Date() },
        });
        return "moved";
      }
      await tx.studySession.create({ data: { userId, seatId } });
      return "started";
    },
  );

  if (!claimed) {
    // Put the user back on their old seat if they were moving.
    if (open?.seatId) {
      await db.seat.updateMany({
        where: { id: open.seatId, occupiedBy: null },
        data: { occupiedBy: userId },
      });
    }
    redirect("/library?error=taken");
  }

  // A new session nudges friends (SPECS.md §5.2). Runs after the response so taking a seat stays fast.
  if (claimed === "started") {
    after(() =>
      sendStudyNudges(userId).catch((error) =>
        console.error("sendStudyNudges failed:", error),
      ),
    );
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

/** Pause the timer for a fixed time (SPECS.md §5.1). The seat stays yours; the timer resumes on its own. */
export async function takeBreak(minutes: number): Promise<boolean> {
  const userId = await getUserId();
  if (!userId || !(BREAK_OPTIONS as readonly number[]).includes(minutes))
    return false;
  const ok = await startBreak(userId, minutes);
  if (ok) revalidatePath("/library");
  return ok;
}

/** Go to the Community Room: a break until the user leaves it; the seat stays theirs (SPECS.md §5.3). */
export async function joinCommunityRoom() {
  const userId = await requireUserId();
  await endStaleSessions();
  await enterLounge(userId);
  revalidatePath("/library");
  redirect("/library");
}

/** End the break early (or leave the Community Room) and go back to studying. */
export async function resumeStudying(): Promise<void> {
  const userId = await getUserId();
  if (!userId) return;
  await endBreak(userId);
  revalidatePath("/library");
}
