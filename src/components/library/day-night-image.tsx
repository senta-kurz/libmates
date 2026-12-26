"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";

/** Local hours (24h) in which night artwork is shown: from DUSK_HOUR until DAWN_HOUR. */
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

type Props = {
  day: string;
  night: string;
  width: number;
  height: number;
  className?: string;
};

/**
 * Artwork in its day or night version by the visitor's local time. The server cannot know that time, so nothing is
 * rendered there and only the right image loads in the browser (never both).
 */
export function DayNightImage({ day, night, width, height, className }: Props) {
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
      width={width}
      height={height}
      draggable={false}
      className={className}
    />
  );
}
