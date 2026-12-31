"use client";

import { useActionState } from "react";
import { Button, Field, FormError } from "@/components/ui/form";
import { updateDisplayName, type SettingsState } from "@/app/settings/actions";

/** Change the display name (Settings). */
export function NameForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    updateDisplayName,
    { status: "idle" },
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field
        label="Display name"
        name="displayName"
        defaultValue={current}
        autoComplete="nickname"
        required
        minLength={2}
        maxLength={20}
        errors={
          state.status === "error" ? state.fieldErrors?.displayName : undefined
        }
        hint="2–20 characters: letters, numbers, _ . and -. Friends find you by this name."
      />
      <FormError>
        {state.status === "error" ? state.message : undefined}
      </FormError>
      <div className="flex items-center gap-3">
        <Button disabled={pending}>{pending ? "Saving…" : "Save name"}</Button>
        {state.status === "saved" && (
          <span role="status" className="text-sm">
            Saved ✓
          </span>
        )}
      </div>
    </form>
  );
}
