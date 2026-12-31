import { Suspense } from "react";
import type { Metadata } from "next";
import { DeletedNotice } from "./deleted-notice";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · LibMates" };

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <DeletedNotice />
      </Suspense>
      <LoginForm />
    </>
  );
}
