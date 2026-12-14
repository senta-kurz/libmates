import { Suspense } from "react";
import { connection } from "next/server";
import { db } from "@/lib/db";

// Temporary setup check: proves the app can reach Supabase. Replace with the Home screen (SPECS.md §4.1).

async function DbStatus() {
  await connection(); // render per request, never at build time
  const counts = await Promise.all([db.seat.count(), db.challenge.count()]).catch((error) => {
    console.error("Database check failed:", error);
    return null;
  });

  if (!counts) {
    return (
      <p className="mt-6 rounded-xl bg-ticket/15 p-4">
        Could not reach the database. Check DATABASE_URL in .env.
      </p>
    );
  }

  const [seats, quests] = counts;
  return (
    <p className="mt-6 rounded-xl bg-timer p-4">
      Database connected: {seats} seats, {quests} quests
    </p>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-panel p-8 shadow-lg">
        <h1 className="text-4xl">LibMates</h1>
        <p className="mt-2 text-muted">setup check</p>
        <Suspense fallback={<p className="mt-6 p-4 text-muted">checking database…</p>}>
          <DbStatus />
        </Suspense>
      </div>
    </main>
  );
}
