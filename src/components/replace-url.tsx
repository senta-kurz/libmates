"use client";

import { useEffect } from "react";

/** Replaces the current URL without navigating, e.g. to drop a one-off `?error=` after showing it. */
export function ReplaceUrl({ href }: { href: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", href);
  }, [href]);

  return null;
}
