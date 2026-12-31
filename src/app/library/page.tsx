import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  endStaleSessions,
  getOpenSession,
  isOnBreak,
  sessionTimesSelect,
  timerProps,
} from "@/lib/sessions";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Heartbeat } from "@/components/library/heartbeat";
import { ReplaceUrl } from "@/components/replace-url";
import { CAMPUS_BOUNDS, ROOM, Room } from "@/components/library/room";
import { ZoomableStage } from "@/components/library/zoomable-stage";
import { ChatPanel } from "@/components/social/chat-panel";
import { QuestsButton } from "@/components/gamification/quests-button";
import { RewardToasts } from "@/components/gamification/reward-toasts";
import { NudgeToasts } from "@/components/social/nudge-toasts";
import { SessionTimer } from "@/components/library/session-timer";
import { RETIRED_SEAT_IDS } from "@/lib/seats";

export const metadata: Metadata = { title: "Library · LibMates" };

// Library overview (SPECS.md §4.2): pick a free seat to start a study session.

async function LibraryContent({
  searchParams,
}: {
  searchParams: PageProps<"/library">["searchParams"];
}) {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  await endStaleSessions();
  const [{ error }, user, seats, friendships, open, lounge] = await Promise.all(
    [
      searchParams,
      db.user.findUnique({
        where: { id: userId },
        select: { coins: true, displayName: true, avatar: true, theme: true },
      }),
      db.seat.findMany({
        where: { zone: "study", id: { notIn: RETIRED_SEAT_IDS } },
        select: {
          id: true,
          x: true,
          y: true,
          occupant: { select: { id: true, displayName: true, avatar: true } },
          sessions: {
            where: { endedAt: null },
            select: sessionTimesSelect,
            take: 1,
          },
        },
      }),
      db.friendship.findMany({
        where: { status: "accepted", OR: [{ userId }, { friendId: userId }] },
        select: { userId: true, friendId: true },
      }),
      getOpenSession(userId),
      // Community Room visitors (SPECS.md §5.3), longest there first.
      db.studySession.findMany({
        where: { endedAt: null, inLounge: true, seatId: { not: null } },
        orderBy: { breakStartedAt: "asc" },
        select: {
          user: { select: { id: true, displayName: true, avatar: true } },
        },
      }),
    ],
  );
  if (!user) redirect("/login");

  const friendIds = new Set(
    friendships.map((f) => (f.userId === userId ? f.friendId : f.userId)),
  );
  const seated = Boolean(open?.seatId);
  const inLounge = Boolean(seated && open?.inLounge);
  const now = new Date();
  const roomSeats = seats.map(({ sessions, ...s }) => ({
    ...s,
    onBreak: Boolean(s.occupant && sessions[0] && isOnBreak(sessions[0], now)),
    inLounge: Boolean(s.occupant && sessions[0]?.inLounge),
  }));

  return (
    <>
      <AppHeader user={user} tab="library" seated={seated} />
      <h1 className="sr-only">Library</h1>

      <div className="pointer-events-none relative z-10 flex flex-wrap items-start gap-4 [&>*]:pointer-events-auto">
        <SessionTimer timer={open?.seatId ? timerProps(open, now) : null} />
        {error === "taken" && (
          <p
            role="alert"
            className="rounded-2xl bg-panel px-5 py-3 text-ticket shadow-lg"
          >
            Seat just taken. Pick another one!
          </p>
        )}
      </div>
      {/* Drop ?error=… so the next refresh doesn't show the alert again. */}
      {error && <ReplaceUrl href="/library" />}

      <ZoomableStage
        ratio={ROOM.w / ROOM.h}
        bounds={CAMPUS_BOUNDS}
        label="Library room: scroll or pinch to zoom, drag to move"
      >
        <Room
          seats={roomSeats}
          lounge={lounge.map((v) => v.user)}
          meId={userId}
          friendIds={friendIds}
          viewer={{ seated, inLounge }}
          theme={user.theme}
        />
      </ZoomableStage>

      {seated ? <Heartbeat /> : <NudgeToasts />}
      {/* The chat exists only in the Community Room (SPECS.md §5.3). */}
      {inLounge && <ChatPanel />}
      {/* Phones: the open chat fills the bottom of the screen. */}
      <QuestsButton className={inLounge ? "max-sm:hidden" : ""} />
      <RewardToasts />
      <AutoRefresh intervalMs={15_000} />
    </>
  );
}

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    // Exactly one screen high: the page never scrolls, the room zooms instead.
    <main
      id="main"
      className="flex h-dvh flex-col gap-4 overflow-hidden bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:gap-6 sm:p-8"
    >
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-3xl bg-panel/20" />
        }
      >
        <LibraryContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
