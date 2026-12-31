"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fetchQuests, joinQuest } from "@/app/actions/quests";
import type { QuestView } from "@/lib/quests";

const HOUR_MS = 60 * 60 * 1000;

function timeLeft(deadline: string) {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms >= 24 * HOUR_MS) {
    const days = Math.ceil(ms / (24 * HOUR_MS));
    return `${days} ${days === 1 ? "day" : "days"} left`;
  }
  return ms >= HOUR_MS ? `${Math.ceil(ms / HOUR_MS)} h left` : "< 1 h left";
}

function hours(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h}h` : `${h}h ${m}min`;
}

/**
 * The quest list (SPECS.md §5.4, design/Home.png): progress bar and time left for quests you joined, a Join Quest
 * button for the others. Polls while the tab is visible, so progress updates live.
 */
export function QuestList({
  initial,
  pollMs = 15_000,
}: {
  /** From the server render; without it the list loads on mount. */
  initial?: QuestView[];
  pollMs?: number;
}) {
  const router = useRouter();
  const [quests, setQuests] = useState<QuestView[] | null>(initial ?? null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const fresh = await fetchQuests();
        if (!stopped) setQuests(fresh);
      } catch {
        // offline for a moment: the next poll tries again
      }
    };
    if (!initial) poll();
    const id = window.setInterval(poll, pollMs);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [initial, pollMs]);

  const join = (id: string) =>
    startTransition(async () => {
      setQuests(await joinQuest(id));
      router.refresh();
    });

  if (quests === null) return <p className="text-muted">Loading quests…</p>;
  if (quests.length === 0)
    return <p className="text-muted">No quests right now. Check back soon!</p>;

  return (
    <ul className="flex flex-col gap-3">
      {quests.map((q) => (
        <li
          key={q.id}
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-panel-active px-4 py-3"
        >
          <div className="min-w-40 flex-1">
            <h3 className="text-lg">{q.title}</h3>
            <p className="text-sm">{q.description}</p>
          </div>

          {q.joined && (
            <div className="flex w-40 flex-col gap-1">
              <div
                role="progressbar"
                aria-label={`${q.title} progress`}
                aria-valuemin={0}
                aria-valuemax={q.goalMinutes}
                aria-valuenow={q.progressMinutes}
                className="h-4 overflow-hidden rounded-full bg-panel shadow-inner"
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500"
                  style={{
                    width: `${(q.progressMinutes / q.goalMinutes) * 100}%`,
                  }}
                />
              </div>
              <span className="text-sm text-muted">
                {q.type === "group_total_minutes"
                  ? `${hours(q.progressMinutes)} of ${hours(q.goalMinutes)}`
                  : `best ${hours(q.progressMinutes)} of ${hours(q.goalMinutes)}`}
              </span>
            </div>
          )}

          <span className="text-sm text-muted" suppressHydrationWarning>
            {q.done ? "Done ✓" : timeLeft(q.deadline)}
          </span>

          {q.joined ? (
            <div
              className="flex flex-col items-end gap-1 text-lg"
              aria-label="Reward"
            >
              <span>
                <span aria-hidden className="text-coin">
                  ●
                </span>{" "}
                <span className="text-accent">+{q.rewardCoins}</span>
                <span className="sr-only"> coins</span>
              </span>
              {q.rewardTickets > 0 && (
                <span>
                  <span aria-hidden className="text-ticket">
                    ▰
                  </span>{" "}
                  <span className="text-ticket">+{q.rewardTickets}</span>
                  <span className="sr-only"> discount ticket</span>
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => join(q.id)}
              title={`Reward: ${q.rewardCoins} coins${q.rewardTickets ? ` + ${q.rewardTickets} ticket` : ""}`}
              className="rounded-full bg-accent px-4 py-1.5 text-ink shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:translate-y-0 disabled:opacity-60"
            >
              Join Quest
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
