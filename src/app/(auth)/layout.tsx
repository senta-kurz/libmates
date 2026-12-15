export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-gradient-to-b from-night-bg to-night-bg-2 p-4 sm:p-6">
      <div className="w-full max-w-md">
        <p translate="no" className="mb-4 inline-block rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg">
          LibMates
        </p>
        {children}
      </div>
    </main>
  );
}
