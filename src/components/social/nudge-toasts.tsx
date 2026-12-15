"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { pollNudges, setFriendNudgesMuted } from "@/app/actions/nudges";
import type { Nudge } from "@/lib/nudges";
import { Avatar } from "./avatar";

const AUTO_DISMISS_MS = 8_000;
const MAX_TOASTS = 3;

/**
 * "Mia just started studying 📚" toasts, top right (SPECS.md §5.2). Polls every 20 s while the tab is visible,
 * so a nudge shows up within 30 s. Mount only where the user is not studying.
 */
export function NudgeToasts({ intervalMs = 20_000 }: { intervalMs?: number }) {
  const [toasts, setToasts] = useState<Nudge[]>([]);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const fresh = await pollNudges();
        if (stopped || fresh.length === 0) return;
        setToasts((current) => [...current, ...fresh.filter((n) => !current.some((c) => c.id === n.id))].slice(-MAX_TOASTS));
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
  }, [intervalMs]);

  const dismiss = useCallback((id: string) => setToasts((current) => current.filter((t) => t.id !== id)), []);

  return (
    <section
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3"
    >
      {toasts.map((t) => (
        <Toast key={t.id} nudge={t} onDismiss={dismiss} />
      ))}
    </section>
  );
}

function Toast({ nudge, onDismiss }: { nudge: Nudge; onDismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  const { friend } = nudge;

  // Disappears on its own, but not while the pointer or keyboard focus is on it.
  useEffect(() => {
    if (paused) return;
    const id = window.setTimeout(() => onDismiss(nudge.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [paused, nudge.id, onDismiss]);

  return (
    <div
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex animate-toast-in flex-col gap-3 rounded-2xl bg-panel p-4 shadow-xl ring-1 ring-white/10"
    >
      <div className="flex items-center gap-3">
        <Avatar name={friend.displayName} src={friend.avatar} size="sm" />
        <p className="min-w-0 flex-1 break-words">
          {friend.displayName} just started studying <span aria-hidden>📚</span>
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => onDismiss(nudge.id)}
          className="rounded-full px-2 text-muted transition hover:text-ink"
        >
          ✕
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/library"
          onClick={() => onDismiss(nudge.id)}
          className="rounded-full bg-accent px-4 py-1.5 font-bold text-on-accent shadow transition hover:-translate-y-0.5"
        >
          Join
        </Link>
        <button
          type="button"
          onClick={() => {
            onDismiss(nudge.id);
            void setFriendNudgesMuted(friend.id, true);
          }}
          className="min-w-0 truncate rounded-full px-3 py-1.5 text-sm text-muted underline transition hover:text-ink"
        >
          Mute {friend.displayName}
        </button>
      </div>
    </div>
  );
}
