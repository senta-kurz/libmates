"use client";

import { useEffect, useState } from "react";

function format(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")} h ${String(m).padStart(2, "0")} min`;
}

/** The green "current session" card (design/desk 1.png). `initialMinutes` comes from the server to avoid hydration drift. */
export function SessionTimer({ startedAt, initialMinutes }: { startedAt?: string; initialMinutes: number }) {
  const [minutes, setMinutes] = useState(initialMinutes);

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const id = window.setInterval(() => {
      setMinutes(Math.max(0, Math.floor((Date.now() - start) / 60_000)));
    }, 10_000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  return (
    <div className="rounded-2xl bg-timer px-5 py-3 shadow-lg" role="timer" aria-live="off">
      <p className="text-sm">current study session</p>
      <p className="text-4xl tabular-nums">{format(startedAt ? minutes : 0)}</p>
    </div>
  );
}
