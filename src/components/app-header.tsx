import Link from "next/link";

type Tab = "desk" | "library";

/** Top bar used on app screens: logo (-> Home), optional Desk | Library toggle, coin chip. */
export function AppHeader({ coins, tab, seated = false }: { coins?: number; tab?: Tab; seated?: boolean }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/" translate="no" className="rounded-2xl bg-panel px-5 py-2 text-3xl shadow-lg transition hover:-translate-y-0.5">
        LibMates
      </Link>

      {tab && (
        <nav aria-label="View" className="flex overflow-hidden rounded-2xl bg-panel-active text-xl shadow-lg">
          {seated ? (
            <Link
              href="/library/desk"
              aria-current={tab === "desk" ? "page" : undefined}
              className={`px-5 py-2 ${tab === "desk" ? "bg-panel" : "hover:bg-panel/60"}`}
            >
              Desk
            </Link>
          ) : (
            <span role="link" aria-disabled="true" className="cursor-not-allowed px-5 py-2 text-muted" title="Pick a seat first">
              Desk<span className="sr-only"> (pick a seat first)</span>
            </span>
          )}
          <Link
            href="/library"
            aria-current={tab === "library" ? "page" : undefined}
            className={`px-5 py-2 ${tab === "library" ? "bg-panel" : "hover:bg-panel/60"}`}
          >
            Library
          </Link>
        </nav>
      )}

      {coins !== undefined && (
        <span className="rounded-full bg-panel px-4 py-2 shadow-lg" title="Coins">
          <span aria-hidden className="text-coin">●</span> <span className="tabular-nums">{coins}</span>
          <span className="sr-only"> coins</span>
        </span>
      )}
    </header>
  );
}
