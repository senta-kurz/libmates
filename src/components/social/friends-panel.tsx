import {
  acceptFriendRequest,
  dismissFriendRequest,
} from "@/app/actions/friends";
import { setFriendNudgesMuted, setNudgesMuted } from "@/app/actions/nudges";
import { formatStudyTime, type FriendsOverview } from "@/lib/friends";
import { Panel } from "@/components/ui/form";
import { Avatar } from "./avatar";
import { AddFriendForm } from "./add-friend-form";
import { RemoveFriendButton } from "./remove-friend-button";

/** Friends panel on Home (SPECS.md §4.1, design/Home.png). */
export function FriendsPanel({
  overview,
  nudgesMuted,
}: {
  overview: FriendsOverview;
  nudgesMuted: boolean;
}) {
  const { friends, incoming, outgoing } = overview;

  return (
    <Panel className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-3xl">Friends</h2>
        <form action={setNudgesMuted.bind(null, !nudgesMuted)}>
          <button
            aria-pressed={!nudgesMuted}
            title="Get a nudge when a friend starts studying"
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm shadow transition hover:-translate-y-0.5 ${nudgesMuted ? "bg-panel-active text-muted" : "bg-white"}`}
          >
            <span aria-hidden>{nudgesMuted ? "🔕" : "🔔"}</span> Nudges{" "}
            {nudgesMuted ? "off" : "on"}
          </button>
        </form>
      </div>

      {incoming.length > 0 && (
        <section
          aria-label="Friend requests"
          className="flex flex-col gap-2 rounded-xl bg-white/70 p-3"
        >
          <h3 className="text-sm text-muted">Friend requests</h3>
          {incoming.map((r) => (
            <div key={r.id} className="flex items-center gap-3">
              <Avatar name={r.displayName} src={r.avatar} size="sm" />
              <span className="min-w-0 flex-1 truncate">{r.displayName}</span>
              <form action={acceptFriendRequest.bind(null, r.id)}>
                <button
                  aria-label={`Accept friend request from ${r.displayName}`}
                  className="rounded-full bg-accent px-4 py-1.5 text-sm shadow transition hover:-translate-y-0.5"
                >
                  Accept
                </button>
              </form>
              <form action={dismissFriendRequest.bind(null, r.id)}>
                <button
                  aria-label={`Decline friend request from ${r.displayName}`}
                  className="rounded-full bg-panel-active px-4 py-1.5 text-sm transition hover:-translate-y-0.5"
                >
                  Decline
                </button>
              </form>
            </div>
          ))}
        </section>
      )}

      {friends.length === 0 ? (
        <p className="text-muted">
          No friends yet. Add someone by their display name below.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {friends.map((f) => {
            const studying = f.status.kind === "studying";
            const statusText =
              f.status.kind === "studying"
                ? f.status.onBreak
                  ? `☕ on a break · ${formatStudyTime(f.status.minutes)} studied`
                  : `studying for ${formatStudyTime(f.status.minutes)}`
                : "offline";
            return (
              <li key={f.id} className="group flex items-center gap-3">
                <Avatar
                  name={f.displayName}
                  src={f.avatar}
                  dimmed={!studying}
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={`truncate text-lg ${studying ? "" : "text-muted"}`}
                  >
                    {f.displayName}
                  </span>
                  <span
                    className={`truncate text-sm sm:hidden ${studying ? "" : "text-muted"}`}
                  >
                    {statusText}
                  </span>
                </div>
                <span
                  className={`hidden whitespace-nowrap text-sm sm:inline ${studying ? "" : "text-muted"}`}
                >
                  {statusText}
                </span>
                <span
                  className={`min-w-24 shrink-0 whitespace-nowrap text-right tabular-nums ${studying ? "" : "text-muted grayscale"}`}
                  title={`${f.streak} day streak`}
                >
                  <span aria-hidden>🔥</span> {f.streak}{" "}
                  {f.streak === 1 ? "day" : "days"}
                  <span className="sr-only"> streak</span>
                </span>
                <form
                  action={setFriendNudgesMuted.bind(null, f.id, !f.nudgesMuted)}
                  className="flex"
                >
                  <button
                    aria-label={
                      f.nudgesMuted
                        ? `Unmute nudges from ${f.displayName}`
                        : `Mute nudges from ${f.displayName}`
                    }
                    title={f.nudgesMuted ? "Nudges muted" : "Mute nudges"}
                    className={`rounded-full px-1 transition hover:-translate-y-0.5 ${
                      f.nudgesMuted
                        ? "opacity-70"
                        : "grayscale pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100"
                    }`}
                  >
                    <span aria-hidden>{f.nudgesMuted ? "🔕" : "🔔"}</span>
                  </button>
                </form>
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
              <span className="min-w-0 flex-1 truncate">{r.displayName}</span>
              <form action={dismissFriendRequest.bind(null, r.id)}>
                <button
                  aria-label={`Cancel friend request to ${r.displayName}`}
                  className="text-sm underline hover:text-ticket"
                >
                  Cancel
                </button>
              </form>
            </div>
          ))}
        </section>
      )}

      <AddFriendForm />
    </Panel>
  );
}
