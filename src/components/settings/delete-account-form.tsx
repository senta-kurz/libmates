"use client";

import { useActionState, useEffect } from "react";
import { signOut } from "next-auth/react";
import { Field, FormError } from "@/components/ui/form";
import { deleteAccount, type SettingsState } from "@/app/settings/actions";

/** Delete the account for good (SPECS.md §7). Asks for the password and an explicit confirmation. */
export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    deleteAccount,
    { status: "idle" },
  );

  // Deleted: finish signing out, then go to the login page.
  useEffect(() => {
    if (state.status !== "deleted") return;
    const id = window.setTimeout(
      () => signOut({ callbackUrl: "/login" }),
      1500,
    );
    return () => window.clearTimeout(id);
  }, [state.status]);

  if (state.status === "deleted") {
    return (
      <p role="status" className="rounded-xl bg-white px-4 py-3">
        Your account and your data have been deleted. Goodbye!
      </p>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-sm">
        This deletes your profile, friends, study sessions, streak, quests, chat
        messages and items. It can&apos;t be undone. Download your data first if
        you want to keep it.
      </p>
      <Field
        label="Your password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={errors?.password}
      />
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name="confirm"
          required
          className="mt-1 size-4 accent-ticket"
          aria-describedby={errors?.confirm ? "confirm-error" : undefined}
        />
        <span>I understand that my account will be deleted for good.</span>
      </label>
      {errors?.confirm && (
        <span id="confirm-error" className="-mt-2 text-sm text-ticket">
          {errors.confirm[0]}
        </span>
      )}
      <FormError>
        {state.status === "error" ? state.message : undefined}
      </FormError>
      <button
        disabled={pending}
        className="self-start rounded-full bg-ticket px-6 py-3 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:translate-y-0 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
