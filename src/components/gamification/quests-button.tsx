"use client";

import { useState } from "react";
import { QuestList } from "./quest-list";

/**
 * "🏆 Quests" button bottom right (SPECS.md §4.2/§4.3, design/Community Room 4.png): opens the quest overlay above
 * it. Sits left of the room's zoom buttons. `className` adjusts it per screen (e.g. lifted above the desk's
 * friends strip on phones).
 */
export function QuestsButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`fixed right-20 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-28 sm:bottom-8 [color-scheme:light] ${className}`}
    >
      {open && (
        <section
          id="quest-overlay"
          aria-label="Quests"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="max-h-[min(30rem,calc(100dvh-12rem))] w-[min(36rem,calc(100vw-6rem))] overflow-y-auto sm:w-[min(36rem,calc(100vw-9rem))] rounded-2xl bg-panel p-4 text-ink shadow-xl"
        >
          <QuestList pollMs={10_000} />
        </section>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="quest-overlay"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full bg-panel px-5 py-3 text-ink shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <span aria-hidden className="text-xl">
          🏆
        </span>
        Quests
      </button>
    </div>
  );
}
