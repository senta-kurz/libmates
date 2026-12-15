"use client";

import { useActionState, useEffect, useRef } from "react";
import { sendFriendRequest, type SendRequestState } from "@/app/actions/friends";

export function AddFriendForm() {
  const [state, action, pending] = useActionState<SendRequestState, FormData>(sendFriendRequest, {
    status: "idle",
  });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor="add-friend" className="sr-only">
          Friend&apos;s display name
        </label>
        <input
          id="add-friend"
          name="displayName"
          placeholder="Add a friend, e.g. mia_92…"
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          className="min-w-0 flex-1 rounded-full border-2 border-panel-active bg-field px-4 py-2 outline-none placeholder:text-muted focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-accent/30"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-accent px-5 py-2 font-bold text-on-accent shadow-md transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      {state.status !== "idle" && (
        <p role="status" className={`px-2 text-sm ${state.status === "error" ? "text-ticket" : "text-ink"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
