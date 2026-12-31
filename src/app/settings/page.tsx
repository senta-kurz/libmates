import { Suspense } from "react";
import { ArrowIcon, SettingsIcon } from "@/components/ui/icons";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { setNudgesMuted } from "@/app/actions/nudges";
import { Panel } from "@/components/ui/form";
import { SignOutButton } from "@/components/sign-out-button";
import { NameForm } from "@/components/settings/name-form";
import { ThemePicker } from "@/components/settings/theme-picker";
import { DeleteAccountForm } from "@/components/settings/delete-account-form";

export const metadata: Metadata = { title: "Settings · LibMates" };

// Settings (SPECS.md §4.5): profile, library look, notifications, data export, account deletion, logout.

async function SettingsContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login");
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { displayName: true, email: true, theme: true, nudgesMuted: true },
  });
  if (!user) redirect("/login");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <Panel className="flex flex-col gap-4">
          <h2 className="text-2xl">Profile</h2>
          <NameForm current={user.displayName} />
          <p className="text-sm text-muted">
            Signed in as {user.email}. Avatars come with the vending machine.
          </p>
        </Panel>

        <Panel className="flex flex-col gap-4">
          <h2 className="text-2xl">Library look</h2>
          <ThemePicker current={user.theme} />
        </Panel>

        <Panel className="flex flex-col gap-4">
          <h2 className="text-2xl">Notifications</h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>Get a nudge when a friend starts studying</p>
            <form action={setNudgesMuted.bind(null, !user.nudgesMuted)}>
              <button
                aria-pressed={!user.nudgesMuted}
                className={`rounded-full px-4 py-1.5 shadow transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${user.nudgesMuted ? "bg-panel-active text-muted" : "bg-white"}`}
              >
                <span aria-hidden>{user.nudgesMuted ? "🔕" : "🔔"}</span> Nudges{" "}
                {user.nudgesMuted ? "off" : "on"}
              </button>
            </form>
          </div>
          <p className="text-sm text-muted">
            You can also mute single friends with the bell in your friends list.
          </p>
        </Panel>
      </div>

      <div className="flex flex-col gap-6">
        <Panel className="flex flex-col gap-4">
          <h2 className="text-2xl">Your data</h2>
          <p>
            Download everything LibMates stores about you as a JSON file:
            profile, friends, study sessions, quests, chat messages and coins.
            See the{" "}
            <Link href="/privacy" className="underline">
              privacy policy
            </Link>
            .
          </p>
          <a
            href="/api/account/export"
            download
            className="self-start rounded-full bg-accent px-6 py-3 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Download my data
          </a>
        </Panel>

        <Panel className="flex flex-col gap-4">
          <h2 className="text-2xl">Delete account</h2>
          <DeleteAccountForm />
        </Panel>

        <Panel className="flex items-center justify-between gap-3">
          <p>Log out on this device.</p>
          <SignOutButton />
        </Panel>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <main
      id="main"
      className="flex flex-1 flex-col gap-6 bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-8"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p
            translate="no"
            className="rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg"
          >
            LibMates
          </p>
          <h1 className="flex items-center gap-2 rounded-2xl bg-panel px-5 py-2 text-2xl shadow-lg">
            <SettingsIcon /> Settings
          </h1>
        </div>
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full bg-panel px-5 py-2.5 shadow-md transition hover:-translate-y-0.5 hover:bg-panel-active"
        >
          <ArrowIcon direction="left" /> Home
        </Link>
      </header>
      <Suspense fallback={<Panel className="h-32 max-w-md animate-pulse" />}>
        <SettingsContent />
      </Suspense>
    </main>
  );
}
