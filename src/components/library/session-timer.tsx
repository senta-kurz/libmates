"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resumeStudying, takeBreak } from "@/app/actions/sessions";

/** Break lengths in minutes; the server accepts the same list (BREAK_OPTIONS in lib/sessions.ts). */
const BREAKS = [5, 10, 15, 30];

export type TimerData = {
  startedAt: string;
  breakSeconds: number;
  breakStartedAt: string | null;
  breakEndsAt: string | null;
  /** In the Community Room: an open-ended break, shown as time spent there. */
  inLounge: boolean;
  initialMinutes: number;
  /** Server time when the page was rendered: the first render uses it so server and client HTML match. */
  now: string;
};

const pill =
  "rounded-full bg-accent text-sm shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:translate-y-0 disabled:opacity-60 motion-reduce:hover:translate-y-0";

function formatStudy(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")} h ${String(m).padStart(2, "0")} min`;
}

/** mm:ss, or h:mm:ss from an hour on. */
function formatCountdown(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  const mmss = `${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mmss}` : mmss;
}

/**
 * The green "current study session" card (design/desk 1.png). With a running session it also offers a break of
 * 5–30 minutes: the timer stops, a countdown runs, and studying resumes on its own (SPECS.md §5.1). In the
 * Community Room it shows the time spent there and the way back to the seat (SPECS.md §5.3).
 */
export function SessionTimer({ timer }: { timer: TimerData | null }) {
  const router = useRouter();
  const [now, setNow] = useState(() =>
    timer ? new Date(timer.now).getTime() : 0,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const refreshedFor = useRef<string | null>(null);

  const breakEnds = timer?.breakEndsAt
    ? new Date(timer.breakEndsAt).getTime()
    : null;

  useEffect(() => {
    if (!timer) return;
    const first = window.setTimeout(() => setNow(Date.now()), 0); // switch from server time to the clock
    const id = window.setInterval(
      () => setNow(Date.now()),
      timer.breakEndsAt ? 1_000 : 10_000,
    );
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [timer]);

  // The break ran out: fetch the new state once (the server books the break and shows the timer again).
  useEffect(() => {
    if (
      timer?.breakEndsAt &&
      breakEnds !== null &&
      now >= breakEnds &&
      refreshedFor.current !== timer.breakEndsAt
    ) {
      refreshedFor.current = timer.breakEndsAt;
      router.refresh();
    }
  }, [now, breakEnds, timer, router]);

  if (!timer) {
    return (
      <div
        className="rounded-2xl bg-timer px-5 py-3 shadow-lg"
        role="timer"
        aria-live="off"
      >
        <p className="text-sm">current study session</p>
        <p className="text-3xl tabular-nums sm:text-4xl">{formatStudy(0)}</p>
      </div>
    );
  }

  const start = new Date(timer.startedAt).getTime();
  const breakStart = timer.breakStartedAt
    ? new Date(timer.breakStartedAt).getTime()
    : null;
  const running =
    breakStart !== null && breakEnds !== null
      ? Math.max(0, (Math.min(now, breakEnds) - breakStart) / 1000)
      : 0;
  const minutes =
    now === new Date(timer.now).getTime()
      ? timer.initialMinutes
      : Math.max(
          0,
          Math.floor(
            ((now - start) / 1000 - timer.breakSeconds - running) / 60,
          ),
        );

  const act = (action: () => Promise<unknown>) =>
    startTransition(async () => {
      await action();
      setMenuOpen(false);
      router.refresh();
    });

  if (timer.inLounge && breakStart !== null) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl bg-panel px-5 py-3 shadow-lg">
        <p className="text-sm">
          <span aria-hidden>☕</span> in the community room ·{" "}
          {formatStudy(minutes)} studied
        </p>
        <p
          className="text-3xl tabular-nums sm:text-4xl"
          role="timer"
          aria-label="Time on break"
        >
          {formatCountdown((now - breakStart) / 1000)}
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={() => act(resumeStudying)}
          className={`${pill} self-start px-4 py-1.5`}
        >
          {pending ? "Going back…" : "Back to studying"}
        </button>
      </div>
    );
  }

  if (breakEnds !== null && now < breakEnds) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl bg-panel px-5 py-3 shadow-lg">
        <p className="text-sm">
          <span aria-hidden>☕</span> on a break · {formatStudy(minutes)}{" "}
          studied
        </p>
        <p
          className="text-3xl tabular-nums sm:text-4xl"
          role="timer"
          aria-label="Break time left"
        >
          {formatCountdown((breakEnds - now) / 1000)}
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={() => act(resumeStudying)}
          className={`${pill} self-start px-4 py-1.5`}
        >
          {pending ? "Resuming…" : "Back to studying"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-timer px-5 py-3 shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <div role="timer" aria-live="off">
          <p className="text-sm">current study session</p>
          <p className="text-3xl tabular-nums sm:text-4xl">
            {formatStudy(minutes)}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="break-options"
          onClick={() => setMenuOpen((o) => !o)}
          className="mt-1 shrink-0 rounded-full bg-white/60 px-3 py-1 text-sm shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span aria-hidden>☕</span> Break
        </button>
      </div>
      {menuOpen && (
        <div
          id="break-options"
          role="group"
          aria-label="Break length"
          className="flex flex-wrap items-center gap-2"
          onKeyDown={(e) => e.key === "Escape" && setMenuOpen(false)}
        >
          <span className="text-sm">Pause for</span>
          {BREAKS.map((m) => (
            <button
              key={m}
              type="button"
              disabled={pending}
              onClick={() => act(() => takeBreak(m))}
              className={`${pill} px-3 py-1`}
            >
              {m} min
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
