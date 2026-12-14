"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { heartbeat } from "@/app/actions/sessions";

/** Mounted while the user has a running session: tells the server "still studying" every minute. */
export function Heartbeat({ intervalMs = 60_000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    const beat = async () => {
      try {
        const alive = await heartbeat();
        if (!alive && !stopped) router.refresh(); // session ended server-side -> show the new state
      } catch {
        // offline for a moment: the next beat tries again
      }
    };
    const id = window.setInterval(beat, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && beat();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, intervalMs]);

  return null;
}
