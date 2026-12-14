import { Panel } from "@/components/ui/form";

// TODO before launch: replace with the real terms of use.
export default function TermsPage() {
  return (
    <Panel>
      <h1 className="text-2xl">Terms of use</h1>
      <p className="mt-4 text-sm">
        Draft. Be kind in the Community Room, don&apos;t share other people&apos;s personal data, and only
        create one account per person. You must be at least 16 years old to use LibMates.
      </p>
    </Panel>
  );
}
