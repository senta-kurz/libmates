"use client";

import { useSearchParams } from "next/navigation";

/** Shown on /login?deleted=1 right after an account was deleted in Settings. */
export function DeletedNotice() {
  if (useSearchParams().get("deleted") !== "1") return null;
  return (
    <p role="status" className="mb-4 rounded-2xl bg-panel px-5 py-3 shadow-lg">
      Your account and your data have been deleted. Goodbye!
    </p>
  );
}
