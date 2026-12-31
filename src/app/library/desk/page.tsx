import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseDeskLayout } from "@/lib/desk";
import { getFriendsOverview } from "@/lib/friends";
import { endStaleSessions, getOpenSession, timerProps } from "@/lib/sessions";
import { AppHeader } from "@/components/app-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { DeskScene } from "@/components/library/desk-scene";
import { Heartbeat } from "@/components/library/heartbeat";
import { QuestsButton } from "@/components/gamification/quests-button";
import { RewardToasts } from "@/components/gamification/reward-toasts";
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
    db.user.findUnique({
      where: { id: userId },
      select: {
        coins: true,
        displayName: true,
        avatar: true,
        deskLayout: true,
      },
    }),
    getFriendsOverview(userId),
  ]);
  if (!open?.seatId || !user) redirect("/library");

  const studyingFriends = overview.friends.filter(
    (f) => f.status.kind === "studying",
  );

  return (
    <>
      <AppHeader user={user} tab="desk" seated />
      <h1 className="sr-only">My desk</h1>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <SessionTimer timer={timerProps(open)} />
          </div>

          <DeskScene layout={parseDeskLayout(user.deskLayout)} />
        </div>

        {/* Phones: a horizontal strip under the desk. Desktop: a column on the right that scrolls inside itself. */}
        <aside
          aria-label="Friends studying now"
          className="flex shrink-0 items-center gap-4 overflow-x-auto rounded-2xl bg-panel p-3 shadow-lg lg:h-fit lg:max-h-full lg:w-40 lg:flex-col lg:items-stretch lg:overflow-x-visible lg:overflow-y-auto lg:p-4"
        >
          <h2 className="shrink-0 text-center text-sm text-muted">
            studying now
          </h2>
          {studyingFriends.length === 0 ? (
            <p className="text-center text-sm text-muted">
              None of your friends right now.
            </p>
          ) : (
            studyingFriends.map((f) => (
              <div
                key={f.id}
                className="flex w-16 shrink-0 flex-col items-center gap-1 lg:w-auto"
              >
                <span className="relative">
                  <Avatar name={f.displayName} src={f.avatar} />
                  <span className="absolute right-0 bottom-0 size-3 rounded-full bg-[#4ecdc4] ring-2 ring-panel" />
                </span>
                <span className="max-w-full truncate text-sm">
                  {f.displayName}
                </span>
              </div>
            ))
          )}
        </aside>
      </div>

      <Heartbeat />
      {/* Phones: above the "studying now" strip under the desk. */}
      <QuestsButton className="max-lg:bottom-28" />
      <RewardToasts />
      <AutoRefresh />
    </>
  );
}

export default function DeskPage() {
  return (
    <main
      id="main"
      // Exactly one screen high: the desk view never scrolls.
      className="flex h-dvh flex-col gap-4 overflow-hidden bg-[#edb884] bg-[url(/desk/floor.svg)] bg-repeat-y p-4 sm:gap-6 sm:p-8"
      // Floor art at full width (never narrower than 1200px, so planks stay readable on phones), repeated downwards.
      style={{
        backgroundSize: "max(100%, 1200px) auto",
        backgroundPosition: "center top",
      }}
    >
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-3xl bg-panel/20" />
        }
      >
        <DeskContent />
      </Suspense>
    </main>
  );
}
