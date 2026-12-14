/** Calendar day "YYYY-MM-DD" of `date` in the given IANA time zone. */
export function localDay(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10); // unknown time zone -> UTC
  }
}

/** Shift a "YYYY-MM-DD" day by `days` (can be negative). */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A "YYYY-MM-DD" day as a Date at UTC midnight (how @db.Date columns are stored). */
export function dayToDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** Whole minutes between two dates, never negative. */
export function minutesBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60_000));
}
