import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { Panel } from "@/components/ui/form";
import { SignOutButton } from "@/components/sign-out-button";

// Home (SPECS.md §4.1). For now: profile card only. Friends, study room preview and quests come next.

async function ProfileCard() {
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { displayName: true, coins: true, tickets: true, streak: { select: { currentStreak: true } } },
  });
  if (!user) redirect("/login");

  return (
    <Panel className="flex items-center gap-5">
      <div aria-hidden className="flex size-20 items-center justify-center rounded-full bg-panel-active text-3xl">
        {user.displayName.slice(0, 1).toUpperCase()}
      </div>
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
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-6 bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <p className="rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg">LibMates</p>
        <SignOutButton />
      </header>
      <div className="w-full max-w-md">
        <Suspense fallback={<Panel className="h-32 animate-pulse" />}>
          <ProfileCard />
        </Suspense>
      </div>
    </main>
  );
}
