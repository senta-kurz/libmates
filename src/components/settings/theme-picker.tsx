"use client";

import { useOptimistic, useTransition } from "react";
import { setTheme } from "@/app/settings/actions";

type Theme = "auto" | "day" | "night";

const OPTIONS: { value: Theme; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "night from 18:00 to 7:00" },
  { value: "day", label: "Day", hint: "always" },
  { value: "night", label: "Night", hint: "always" },
];

/** Day/night room art (SPECS.md §5.8): follow the local time, or always day / night. */
export function ThemePicker({ current }: { current: Theme }) {
  const [theme, setOptimistic] = useOptimistic(current);
  const [, startTransition] = useTransition();

  const pick = (value: Theme) =>
    startTransition(async () => {
      setOptimistic(value);
      await setTheme(value);
    });

  return (
    <div
      role="radiogroup"
      aria-label="Library look"
      className="flex flex-wrap gap-2"
    >
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={theme === o.value}
          onClick={() => pick(o.value)}
          className={`flex flex-col items-start rounded-2xl px-4 py-2 shadow transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
            theme === o.value ? "bg-accent" : "bg-white"
          }`}
        >
          <span>{o.label}</span>
          <span className="text-sm">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}
