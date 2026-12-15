"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button, Field, FormError, Panel } from "@/components/ui/form";
import { registerUser, type RegisterState } from "./actions";

export function RegisterForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<RegisterState, FormData>(registerUser, {
    status: "idle",
  });
  const [password, setPassword] = useState("");
  const [signInError, setSignInError] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);

  // Add the browser's time zone (used for streak days) on submit.
  const submit = (formData: FormData) => {
    formData.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    formAction(formData);
  };

  // Account created -> sign in straight away with the same credentials.
  useEffect(() => {
    if (state.status !== "success") return;
    signIn("credentials", { email: state.email, password, redirect: false }).then((res) => {
      if (res?.ok) {
        router.replace("/");
        router.refresh();
      } else {
        setSignInError("Your account was created, but signing in failed. Please log in.");
      }
    });
  }, [state, password, router]);

  // Validation failed -> move focus to the first invalid field.
  useEffect(() => {
    if (state.status !== "error") return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  const errors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <Panel>
      <h1 className="text-2xl">Create your account</h1>
      <form ref={formRef} action={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label="Display name" name="displayName" autoComplete="username" spellCheck={false} autoCapitalize="none" required errors={errors?.displayName} hint="This is what your friends see." />
        <Field label="Email" name="email" type="email" autoComplete="email" spellCheck={false} required errors={errors?.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          errors={errors?.password}
          hint="At least 8 characters."
        />
        <Field label="Date of birth" name="dateOfBirth" type="date" required errors={errors?.dateOfBirth} hint="LibMates is for people aged 16 and over." />

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={errors?.consent ? true : undefined}
            aria-describedby={errors?.consent ? "consent-error" : undefined}
            className="mt-1 size-4 accent-accent"
          />
          <span>
            I accept the{" "}
            <Link href="/privacy" className="underline" target="_blank">privacy policy</Link> and the{" "}
            <Link href="/terms" className="underline" target="_blank">terms</Link>.
          </span>
        </label>
        {errors?.consent && (
          <span id="consent-error" className="-mt-2 text-sm text-ticket">
            {errors.consent[0]}
          </span>
        )}

        <FormError>{state.status === "error" ? state.message : signInError}</FormError>

        <Button type="submit" disabled={pending || state.status === "success"}>
          {pending || state.status === "success" ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        Already have an account? <Link href="/login" className="underline">Log in</Link>
      </p>
    </Panel>
  );
}
