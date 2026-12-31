import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { getFriendsOverview } from "@/lib/friends";
import { getQuests } from "@/lib/quests";
import { getOpenSession } from "@/lib/sessions";
import { effectiveStreak } from "@/lib/streaks";
import { Heartbeat } from "@/components/library/heartbeat";
import { Panel } from "@/components/ui/form";
import { SignOutButton } from "@/components/sign-out-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { Avatar } from "@/components/social/avatar";
import { FriendsPanel } from "@/components/social/friends-panel";
import { NudgeToasts } from "@/components/social/nudge-toasts";
import { QuestList } from "@/components/gamification/quest-list";
import { RewardToasts } from "@/components/gamification/reward-toasts";

// Home (SPECS.md §4.1, design/Home.png).

async function HomeContent({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const [{ from }, user, overview, open, quests] = await Promise.all([
    searchParams,
    db.user.findUnique({
      where: { id: userId },
      select: {
        displayName: true,
        avatar: true,
        coins: true,
        tickets: true,
        timeZone: true,
        nudgesMuted: true,
        streak: { select: { currentStreak: true, lastStudyDate: true } },
      },
    }),
    getFriendsOverview(userId),
    getOpenSession(userId),
    getQuests(userId),
  ]);
  if (!user) redirect("/login");

  const studyingFriends = overview.friends.filter(
    (f) => f.status.kind === "studying",
  );

  // Study-room button: go back where the profile button was clicked (?from=desk|library).
  const seated = Boolean(open?.seatId);
  const roomLink =
    from === "library"
      ? { href: "/library", label: "BACK TO STUDY ROOM" }
      : seated
        ? { href: "/library/desk", label: "BACK TO DESK" }
        : { href: "/library", label: "JOIN STUDY ROOM" };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <Panel className="flex items-center gap-5">
          <Avatar name={user.displayName} src={user.avatar} size="lg" />
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="break-words text-2xl">{user.displayName}</h1>
            <div className="flex flex-wrap gap-2 text-sm">
              <span
                className="rounded-full bg-white px-3 py-1"
                title="Current streak"
              >
                <span aria-hidden>🔥</span>{" "}
                {effectiveStreak(user.streak, user.timeZone)}
                <span className="sr-only"> day streak</span>
              </span>
              <span className="rounded-full bg-white px-3 py-1" title="Coins">
                <span aria-hidden className="text-coin">
                  ●
                </span>{" "}
                {user.coins}
                <span className="sr-only"> coins</span>
              </span>
              {user.tickets > 0 && (
                <span
                  className="rounded-full bg-white px-3 py-1"
                  title="Store discount tickets"
                >
                  <span aria-hidden className="text-ticket">
                    ▰
                  </span>{" "}
                  {user.tickets}
                  <span className="sr-only"> discount tickets</span>
                </span>
              )}
            </div>
          </div>
        </Panel>
        <FriendsPanel overview={overview} nudgesMuted={user.nudgesMuted} />
      </div>

      <div className="flex flex-col gap-6">
        <Panel className="flex min-h-56 flex-col items-center justify-center gap-5 bg-[repeating-linear-gradient(90deg,#e9c08f_0_46px,#e2b582_46px_48px)] text-center">
          <Link
            href={roomLink.href}
            className="rounded-2xl bg-panel px-8 py-5 text-2xl shadow-lg transition hover:-translate-y-1 hover:shadow-xl"
          >
            {roomLink.label}
            <span aria-hidden className="block">
              →
            </span>
          </Link>
          {studyingFriends.length > 0 && (
            <div className="flex items-center gap-2 rounded-full bg-panel/90 px-3 py-1.5 shadow">
              <div className="flex -space-x-3">
                {studyingFriends.slice(0, 5).map((f) => (
                  <span key={f.id} className="rounded-full ring-2 ring-panel">
                    <Avatar name={f.displayName} src={f.avatar} size="sm" />
                  </span>
                ))}
              </div>
              <span className="text-sm">
                {studyingFriends.length}{" "}
                {studyingFriends.length === 1 ? "friend is" : "friends are"}{" "}
                studying
              </span>
            </div>
          )}
        </Panel>
        <Panel className="flex max-h-[32rem] min-h-40 flex-col gap-4">
          <h2 className="text-3xl">Quests</h2>
          <div className="-mx-2 min-h-0 overflow-y-auto px-2">
            <QuestList initial={quests} />
          </div>
        </Panel>
      </div>
      <AutoRefresh />
      {open ? <Heartbeat /> : <NudgeToasts />}
      <RewardToasts />
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main
      id="main"
      className="flex flex-1 flex-col gap-6 bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-8"
    >
      <header className="flex items-center justify-between">
        <p
          translate="no"
          className="rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg"
        >
          LibMates
        </p>
        <SignOutButton />
      </header>
      <Suspense fallback={<Panel className="h-32 max-w-md animate-pulse" />}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
