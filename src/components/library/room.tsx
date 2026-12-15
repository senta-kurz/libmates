import { takeSeat } from "@/app/actions/sessions";
import { Avatar } from "@/components/social/avatar";

export type RoomSeat = {
  id: string;
  x: number;
  y: number;
  occupant: { id: string; displayName: string; avatar: string | null } | null;
};

type RoomProps = { seats: RoomSeat[]; meId: string; friendIds: Set<string> };

/**
 * Placeholder library room (no final art yet): wooden floor, study tables with 4 seats each, lounge corner.
 * Real illustrations can replace the styling later; seat data and actions stay the same.
 */
export function Room({ seats, meId, friendIds }: RoomProps) {
  const tables = new Map<number, RoomSeat[]>();
  for (const s of seats) tables.set(s.y, [...(tables.get(s.y) ?? []), s]);
  const rows = [...tables.entries()].sort(([a], [b]) => a - b).map(([, row]) => row.sort((a, b) => a.x - b.x));

  return (
    <div className="relative rounded-3xl border-8 border-[#5b4636] bg-[repeating-linear-gradient(90deg,#e9c08f_0_46px,#e2b582_46px_48px)] p-6 shadow-2xl sm:p-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_16rem]">
        <section aria-label="Study area" className="flex flex-col gap-12">
          {rows.map((row, i) => (
            <Table key={i} seats={row} meId={meId} friendIds={friendIds} />
          ))}
        </section>

        <section
          aria-label="Lounge"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border-4 border-dashed border-[#9c6436]/40 bg-teal/15 p-6 text-center"
        >
          <span aria-hidden className="text-5xl">🛋️</span>
          <p className="rounded-2xl bg-panel px-4 py-2 text-sm shadow">Community room · opens in week 3</p>
        </section>
      </div>
    </div>
  );
}

function Table({ seats, meId, friendIds }: { seats: RoomSeat[]; meId: string; friendIds: Set<string> }) {
  const top = seats.slice(0, Math.ceil(seats.length / 2));
  const bottom = seats.slice(Math.ceil(seats.length / 2));
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-6 sm:gap-12">
        {top.map((s) => (
          <Seat key={s.id} seat={s} meId={meId} friendIds={friendIds} />
        ))}
      </div>
      <div
        aria-hidden
        className="flex h-14 w-full max-w-md items-center justify-around rounded-xl border-b-8 border-[#9c6436] bg-[#c68a52] text-2xl shadow-lg"
      >
        <span>💻</span>
        <span>📚</span>
        <span>💡</span>
      </div>
      <div className="flex gap-6 sm:gap-12">
        {bottom.map((s) => (
          <Seat key={s.id} seat={s} meId={meId} friendIds={friendIds} />
        ))}
      </div>
    </div>
  );
}

function Seat({ seat, meId, friendIds }: { seat: RoomSeat; meId: string; friendIds: Set<string> }) {
  const label = `Seat ${seat.id.replace("study-", "")}`;

  if (!seat.occupant) {
    return (
      <form action={takeSeat.bind(null, seat.id)}>
        <button
          aria-label={`Pick ${label}`}
          className="flex size-20 flex-col items-center justify-center rounded-full bg-accent text-sm leading-tight font-bold text-on-accent shadow-lg transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          PICK
          <br />
          SEAT
        </button>
      </form>
    );
  }

  const isMe = seat.occupant.id === meId;
  const isFriend = friendIds.has(seat.occupant.id);
  const ring = isMe ? "ring-4 ring-accent" : isFriend ? "ring-4 ring-teal" : "";

  return (
    <div className="flex w-20 flex-col items-center gap-1" title={`${seat.occupant.displayName} is studying here`}>
      <span className={`rounded-full ${ring}`}>
        <Avatar name={seat.occupant.displayName} src={seat.occupant.avatar} size="lg" />
      </span>
      <span className="max-w-20 truncate rounded-full bg-panel px-2 text-sm shadow">
        <span className="sr-only">{label}: </span>
        {isMe ? "You" : seat.occupant.displayName}
        <span className="sr-only"> studying here</span>
      </span>
    </div>
  );
}
