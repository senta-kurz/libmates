"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { pollQuestRewards } from "@/app/actions/quests";

const AUTO_DISMISS_MS = 10_000;

/**
 * "Quest complete … +20 coins" toasts, top right (SPECS.md §5.4 acceptance). Polls every 30 s while the tab is
 * visible; the poll also pays out quests that were just finished. Refreshes the page so the coin chip updates.
 */
export function RewardToasts({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<{ id: string; message: string }[]>([]);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const fresh = await pollQuestRewards();
        if (stopped || fresh.length === 0) return;
        setToasts((current) => [...current, ...fresh].slice(-3));
        router.refresh();
      } catch {
        // offline for a moment: the next poll tries again
      }
    };
    poll();
    const id = window.setInterval(poll, intervalMs);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [intervalMs, router]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const id = window.setTimeout(
      () => setToasts((current) => current.slice(1)),
      AUTO_DISMISS_MS,
    );
    return () => window.clearTimeout(id);
  }, [toasts]);

  return (
    <section
      aria-label="Quest rewards"
      aria-live="polite"
      className="pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-2xl bg-panel p-4 shadow-xl [color-scheme:light]"
        >
          <span aria-hidden className="text-2xl">
            🏆
          </span>
          <p className="min-w-0 flex-1 break-words">{t.message}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() =>
              setToasts((current) => current.filter((c) => c.id !== t.id))
            }
            className="rounded-full px-2 text-muted transition hover:bg-panel-active hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
          >
            ✕
          </button>
        </div>
      ))}
    </section>
  );
}
