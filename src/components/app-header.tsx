import Link from "next/link";
import { leaveSeat } from "@/app/actions/sessions";
import { Avatar } from "@/components/social/avatar";
import { CoinIcon } from "@/components/gamification/coin-icon";

type Tab = "desk" | "library";

type AppHeaderProps = {
  user: { displayName: string; avatar: string | null; coins: number };
  tab?: Tab;
  seated?: boolean;
};

/** Top bar on app screens: logo + profile button (-> Home), Desk | Library toggle, End session + coin chip. */
export function AppHeader({ user, tab, seated = false }: AppHeaderProps) {
  return (
    // Floats above zoomed room art; only its panels catch the pointer, the gaps let wheel/drag through.
    <header className="pointer-events-none relative z-10 flex flex-wrap items-center justify-between gap-3 [&>*]:pointer-events-auto">
      <div className="flex items-center gap-3">
        <p
          translate="no"
          className="flex h-14 items-center rounded-2xl bg-panel px-5 text-3xl shadow-lg"
        >
          LibMates
        </p>
        <Link
          href={tab ? `/?from=${tab}` : "/"}
          className="flex h-14 items-center gap-2 rounded-full bg-panel pr-5 pl-2 shadow-lg transition hover:-translate-y-0.5 hover:bg-panel-active"
        >
          <Avatar name={user.displayName} src={user.avatar} size="sm" />
          Profile
        </Link>
      </div>

      {tab && (
        <nav
          aria-label="View"
          className="flex h-14 overflow-hidden rounded-2xl bg-panel-active text-xl shadow-lg"
        >
          {seated ? (
            <Link
              href="/library/desk"
              aria-current={tab === "desk" ? "page" : undefined}
              className={`flex items-center px-5 ${tab === "desk" ? "bg-panel" : "hover:bg-panel/60"}`}
            >
              Desk
            </Link>
          ) : (
            <span
              role="link"
              aria-disabled="true"
              className="flex cursor-not-allowed items-center px-5 text-muted"
              title="Pick a seat first"
            >
              Desk<span className="sr-only"> (pick a seat first)</span>
            </span>
          )}
          <Link
            href="/library"
            aria-current={tab === "library" ? "page" : undefined}
            className={`flex items-center px-5 ${tab === "library" ? "bg-panel" : "hover:bg-panel/60"}`}
          >
            Library
          </Link>
        </nav>
      )}

      <div className="flex items-center gap-3">
        {seated && (
          <form action={leaveSeat}>
            <button className="h-14 rounded-full bg-panel px-5 shadow-lg transition hover:-translate-y-0.5 hover:bg-panel-active">
              End session
            </button>
          </form>
        )}
        <span
          className="flex h-14 items-center gap-1.5 rounded-full bg-panel px-5 shadow-lg"
          title="Coins"
        >
          <CoinIcon /> <span className="tabular-nums">{user.coins}</span>
          <span className="sr-only"> coins</span>
        </span>
      </div>
    </header>
  );
}
