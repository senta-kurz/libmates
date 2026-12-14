import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { getFriendsOverview } from "@/lib/friends";
import { Panel } from "@/components/ui/form";
import { SignOutButton } from "@/components/sign-out-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { Avatar } from "@/components/social/avatar";
import { FriendsPanel } from "@/components/social/friends-panel";

// Home (SPECS.md §4.1, design/Home.png).

async function HomeContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const [user, overview] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { displayName: true, avatar: true, coins: true, tickets: true, streak: { select: { currentStreak: true } } },
    }),
    getFriendsOverview(userId),
  ]);
  if (!user) redirect("/login");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <Panel className="flex items-center gap-5">
          <Avatar name={user.displayName} src={user.avatar} size="lg" />
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl">{user.displayName}</h1>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-white px-3 py-1" title="Current streak">
                🔥 {user.streak?.currentStreak ?? 0}
              </span>
              <span className="rounded-full bg-white px-3 py-1" title="Coins">
                <span className="text-coin">●</span> {user.coins}
              </span>
              {user.tickets > 0 && (
                <span className="rounded-full bg-white px-3 py-1" title="Store discount tickets">
                  <span className="text-ticket">▰</span> {user.tickets}
                </span>
              )}
            </div>
          </div>
        </Panel>
        <FriendsPanel overview={overview} />
      </div>

      <div className="flex flex-col gap-6">
        <Panel className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
          <h2 className="text-2xl">Study room</h2>
          <p className="text-muted">The library opens in week 2.</p>
        </Panel>
        <Panel className="flex min-h-40 flex-col gap-2">
          <h2 className="text-3xl">Quests</h2>
          <p className="text-muted">Quests arrive in week 3.</p>
        </Panel>
      </div>
      <AutoRefresh />
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-6 bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <p className="rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg">LibMates</p>
        <SignOutButton />
      </header>
      <Suspense fallback={<Panel className="h-32 max-w-md animate-pulse" />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}
