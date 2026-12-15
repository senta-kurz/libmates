"use client";

import { useTransition } from "react";
import { removeFriend } from "@/app/actions/friends";

export function RemoveFriendButton({ friendId, name }: { friendId: string; name: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Remove ${name} from friends`}
      title="Remove friend"
      onClick={() => {
        if (!window.confirm(`Remove ${name} from your friends?`)) return;
        startTransition(() => removeFriend(friendId));
      }}
      className="rounded-full px-2 text-muted transition hover:text-ticket disabled:opacity-50 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100"
    >
      ✕
    </button>
  );
}
