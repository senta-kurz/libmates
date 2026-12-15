import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { minutesBetween } from "@/lib/dates";
import { getFriendsOverview } from "@/lib/friends";
import { endStaleSessions, getOpenSession } from "@/lib/sessions";
import { leaveSeat } from "@/app/actions/sessions";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Heartbeat } from "@/components/library/heartbeat";
import { SessionTimer } from "@/components/library/session-timer";
import { Avatar } from "@/components/social/avatar";

export const metadata: Metadata = { title: "My desk · LibMates" };

// Desk view (SPECS.md §4.3, design/desk 1.png). Placeholder art until real illustrations exist.

async function DeskContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  await endStaleSessions();
  const [open, user, overview] = await Promise.all([
    getOpenSession(userId),
    db.user.findUnique({ where: { id: userId }, select: { coins: true } }),
    getFriendsOverview(userId),
  ]);
  if (!open?.seatId || !user) redirect("/library");

  const studyingFriends = overview.friends.filter((f) => f.status.kind === "studying");

  return (
    <>
      <AppHeader coins={user.coins} tab="desk" seated />
      <h1 className="sr-only">My desk</h1>

      <div className="grid flex-1 gap-6 lg:grid-cols-[1fr_10rem]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <SessionTimer startedAt={open.startedAt.toISOString()} initialMinutes={minutesBetween(open.startedAt, new Date())} />
            <form action={leaveSeat}>
              <button className="rounded-full bg-panel px-5 py-2.5 shadow-lg transition hover:-translate-y-0.5 hover:bg-panel-active">
                End session
              </button>
            </form>
          </div>

          <div aria-hidden className="relative mx-auto w-full max-w-4xl pb-24">
            <div className="grid min-h-72 grid-cols-3 items-center justify-items-center rounded-3xl border-b-[14px] border-[#9c6436] bg-[radial-gradient(circle_at_45%_30%,#f7c27a,#e89a55_60%)] p-8 text-6xl shadow-2xl sm:text-7xl">
              <span>💻</span>
              <span className="flex flex-col items-center gap-6">
                <span>💡</span>
                <span>📖</span>
              </span>
              <span>🧴</span>
            </div>
            <div className="absolute bottom-0 left-[20%] h-24 w-32 rounded-t-2xl bg-[#b5743f] shadow-lg" />
            <span className="absolute bottom-2 left-[45%] text-6xl">🎒</span>
          </div>
        </div>

        <aside aria-label="Friends studying now" className="flex h-fit flex-col gap-4 rounded-2xl bg-panel p-4 shadow-lg">
          <h2 className="text-center text-sm text-muted">studying now</h2>
          {studyingFriends.length === 0 ? (
            <p className="text-center text-sm text-muted">None of your friends right now.</p>
          ) : (
            studyingFriends.map((f) => (
              <div key={f.id} className="flex flex-col items-center gap-1">
                <span className="relative">
                  <Avatar name={f.displayName} src={f.avatar} />
                  <span className="absolute right-0 bottom-0 size-3 rounded-full bg-[#4ecdc4] ring-2 ring-panel" />
                </span>
                <span className="max-w-full truncate text-sm">{f.displayName}</span>
              </div>
            ))
          )}
        </aside>
      </div>

      <Heartbeat />
      <AutoRefresh />
    </>
  );
}

export default function DeskPage() {
  return (
    <main id="main" className="flex flex-1 flex-col gap-6 bg-[#d9945a] p-4 sm:p-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-panel/20" />}>
        <DeskContent />
      </Suspense>
    </main>
  );
}
