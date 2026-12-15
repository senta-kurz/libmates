"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button, Field, FormError, Panel } from "@/components/ui/form";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const form = new FormData(event.currentTarget);
    try {
      const res = await signIn("credentials", {
        email: form.get("email"),
        password: form.get("password"),
        redirect: false,
      });
      if (res?.ok) {
        router.replace("/");
        router.refresh();
        return;
      }
      setError("Email or password is incorrect.");
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setPending(false);
  }

  return (
    <Panel>
      <h1 className="text-2xl">Welcome back</h1>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <Field label="Email" name="email" type="email" autoComplete="email" spellCheck={false} required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <FormError>{error}</FormError>
        <Button type="submit" disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        New here? <Link href="/register" className="underline">Create an account</Link>
      </p>
    </Panel>
  );
}
