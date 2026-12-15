import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { minutesBetween } from "@/lib/dates";
import { endStaleSessions, getOpenSession } from "@/lib/sessions";
import { leaveSeat } from "@/app/actions/sessions";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Heartbeat } from "@/components/library/heartbeat";
import { ReplaceUrl } from "@/components/replace-url";
import { Room } from "@/components/library/room";
import { SessionTimer } from "@/components/library/session-timer";

export const metadata: Metadata = { title: "Library · LibMates" };

// Library overview (SPECS.md §4.2): pick a free seat to start a study session.

async function LibraryContent({ searchParams }: { searchParams: PageProps<"/library">["searchParams"] }) {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  await endStaleSessions();
  const [{ error }, user, seats, friendships, open] = await Promise.all([
    searchParams,
    db.user.findUnique({ where: { id: userId }, select: { coins: true } }),
    db.seat.findMany({
      where: { zone: "study" },
      select: { id: true, x: true, y: true, occupant: { select: { id: true, displayName: true, avatar: true } } },
    }),
    db.friendship.findMany({
      where: { status: "accepted", OR: [{ userId }, { friendId: userId }] },
      select: { userId: true, friendId: true },
    }),
    getOpenSession(userId),
  ]);
  if (!user) redirect("/login");

  const friendIds = new Set(friendships.map((f) => (f.userId === userId ? f.friendId : f.userId)));
  const seated = Boolean(open?.seatId);
  const freeSeats = seats.filter((s) => !s.occupant).length;

  return (
    <>
      <AppHeader coins={user.coins} tab="library" seated={seated} />
      <h1 className="sr-only">Library</h1>

      <div className="flex flex-wrap items-start gap-4">
        <SessionTimer
          startedAt={open?.startedAt.toISOString()}
          initialMinutes={open ? minutesBetween(open.startedAt, new Date()) : 0}
        />
        <div className="flex flex-col gap-2 rounded-2xl bg-panel px-5 py-3 shadow-lg">
          {seated ? (
            <>
              <p>You&apos;re studying. Pick another free seat to move.</p>
              <div className="flex gap-2">
                <Link href="/library/desk" className="rounded-full bg-accent px-4 py-1.5 shadow transition hover:-translate-y-0.5">
                  Go to my desk
                </Link>
                <form action={leaveSeat}>
                  <button className="rounded-full bg-panel-active px-4 py-1.5 transition hover:-translate-y-0.5">Leave seat</button>
                </form>
              </div>
            </>
          ) : (
            <p>
              Pick a free seat to start studying.
              <br />
              <span className="text-sm text-muted">{freeSeats} {freeSeats === 1 ? "seat" : "seats"} free</span>
            </p>
          )}
        </div>
      </div>

      {error === "taken" && (
        <p role="alert" className="rounded-2xl bg-panel px-5 py-3 text-ticket shadow-lg">
          Seat just taken. Pick another one!
        </p>
      )}
      {/* Drop ?error=… so the next refresh doesn't show the alert again. */}
      {error && <ReplaceUrl href="/library" />}

      <Room seats={seats} meId={userId} friendIds={friendIds} />

      {seated && <Heartbeat />}
      <AutoRefresh intervalMs={15_000} />
    </>
  );
}

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <main id="main" className="flex flex-1 flex-col gap-6 bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-panel/20" />}>
        <LibraryContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
