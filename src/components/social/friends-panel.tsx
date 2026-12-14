import { acceptFriendRequest, dismissFriendRequest } from "@/app/actions/friends";
import { formatStudyTime, type FriendsOverview } from "@/lib/friends";
import { Panel } from "@/components/ui/form";
import { Avatar } from "./avatar";
import { AddFriendForm } from "./add-friend-form";
import { RemoveFriendButton } from "./remove-friend-button";

/** Friends panel on Home (SPECS.md §4.1, design/Home.png). */
export function FriendsPanel({ overview }: { overview: FriendsOverview }) {
  const { friends, incoming, outgoing } = overview;

  return (
    <Panel className="flex flex-col gap-5">
      <h2 className="text-3xl">Friends</h2>

      {incoming.length > 0 && (
        <section aria-label="Friend requests" className="flex flex-col gap-2 rounded-xl bg-white/70 p-3">
          <h3 className="text-sm text-muted">Friend requests</h3>
          {incoming.map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              <Avatar name={r.displayName} src={r.avatar} size="sm" />
              <span className="flex-1 truncate">{r.displayName}</span>
              <form action={acceptFriendRequest.bind(null, r.id)}>
                <button className="rounded-full bg-accent px-4 py-1.5 text-sm shadow transition hover:-translate-y-0.5">
                  Accept
                </button>
              </form>
              <form action={dismissFriendRequest.bind(null, r.id)}>
                <button className="rounded-full bg-panel-active px-4 py-1.5 text-sm transition hover:-translate-y-0.5">
                  Decline
                </button>
              </form>
            </div>
          ))}
        </section>
      )}

      {friends.length === 0 ? (
        <p className="text-muted">No friends yet. Add someone by their display name below.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {friends.map((f) => {
            const studying = f.status.kind === "studying";
            return (
              <li key={f.id} className="group flex items-center gap-3">
                <Avatar name={f.displayName} src={f.avatar} dimmed={!studying} />
                <span className={`flex-1 truncate text-lg ${studying ? "" : "text-muted"}`}>{f.displayName}</span>
                <span className={`hidden whitespace-nowrap text-sm sm:inline ${studying ? "" : "text-muted"}`}>
                  {f.status.kind === "studying" ? `studying for ${formatStudyTime(f.status.minutes)}` : "offline"}
                </span>
                <span
                  className={`min-w-24 shrink-0 whitespace-nowrap text-right ${studying ? "" : "text-muted grayscale"}`}
                  title={`${f.streak} day streak`}
                >
                  🔥 {f.streak} {f.streak === 1 ? "day" : "days"}
                </span>
                <RemoveFriendButton friendId={f.id} name={f.displayName} />
              </li>
            );
          })}
        </ul>
      )}

      {outgoing.length > 0 && (
        <section aria-label="Sent requests" className="flex flex-col gap-2">
          <h3 className="text-sm text-muted">Waiting for answer</h3>
          {outgoing.map((r) => (
            <div key={r.id} className="flex items-center gap-3 text-muted">
              <Avatar name={r.displayName} src={r.avatar} size="sm" dimmed />
              <span className="flex-1 truncate">{r.displayName}</span>
              <form action={dismissFriendRequest.bind(null, r.id)}>
                <button className="text-sm underline hover:text-ticket">Cancel</button>
              </form>
            </div>
          ))}
        </section>
      )}

      <AddFriendForm />
    </Panel>
  );
}
