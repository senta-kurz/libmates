import { Panel } from "@/components/ui/form";

// TODO before launch: replace with the real privacy policy (GDPR, SPECS.md §7).
export default function PrivacyPage() {
  return (
    <Panel>
      <h1 className="text-2xl">Privacy policy</h1>
      <p className="mt-4 text-sm">
        Draft. LibMates stores your email, display name, date of birth (only to check you are 16+), study
        sessions, chat messages from the last 7 days and your in-app purchases. Data is hosted in the EU
        (Supabase, Ireland; Vercel). No ads, no third-party tracking. You can export or delete your data in
        Settings.
      </p>
    </Panel>
  );
}
