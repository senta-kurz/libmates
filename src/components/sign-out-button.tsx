"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="rounded-full bg-panel px-5 py-2.5 shadow-md transition hover:-translate-y-0.5 hover:bg-panel-active"
    >
      Log out
    </button>
  );
}
