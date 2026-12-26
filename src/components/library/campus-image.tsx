"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";

/** Local hours (24h) in which the campus is shown at night: from DUSK_HOUR until DAWN_HOUR. */
const DUSK_HOUR = 18;
const DAWN_HOUR = 7;

function isNight() {
  const hour = new Date().getHours();
  return hour >= DUSK_HOUR || hour < DAWN_HOUR;
}

/** Re-checks the clock every minute so an open page switches at dusk and dawn. */
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

/**
 * The campus artwork around the building, day or night by the visitor's local time. The server cannot know that
 * time, so nothing is rendered there and the right image loads only in the browser (never both).
 */
export function CampusImage({ day, night }: { day: string; night: string }) {
  const phase = useSyncExternalStore<"day" | "night" | null>(
    subscribe,
    () => (isNight() ? "night" : "day"),
    () => null,
  );
  if (!phase) return null;
  return (
    <Image
      key={phase}
      src={phase === "night" ? night : day}
      alt=""
      width={1344}
      height={831}
      draggable={false}
      className="absolute inset-0 size-full max-w-none"
    />
  );
}
