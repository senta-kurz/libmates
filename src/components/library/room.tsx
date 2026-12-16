import Image from "next/image";
import { takeSeat } from "@/app/actions/sessions";
import { Avatar } from "@/components/social/avatar";

export type RoomSeat = {
  id: string;
  x: number;
  y: number;
  occupant: { id: string; displayName: string; avatar: string | null } | null;
};

type RoomProps = { seats: RoomSeat[]; meId: string; friendIds: Set<string> };

/** public/library/room-<md5 prefix>.svg in SVG units. The file name carries a content hash so a new room drawing is never hidden by a cached old one: rename it when the art changes. */
export const ROOM = { w: 1524, h: 1141 };

/**
 * Isometric floor coordinates of room.svg: one floor tile is 150×100 units. `a` runs down-right, `b` down-left,
 * starting at the back corner of the main room. The main room is a ∈ [0, 5], b ∈ [0, 4]; the glass room behind it
 * (top right) is a ∈ [2, 4], b ∈ [-2, 0].
 */
function iso(a: number, b: number) {
  return { x: 611.5 + 150 * a - 150 * b, y: 215 + 100 * a + 100 * b };
}
const toPct = (p: { x: number; y: number }) => ({ left: `${(p.x / ROOM.w) * 100}%`, top: `${(p.y / ROOM.h) * 100}%` });

/** Table centres (seat.y = table index). Seats x 0/1 sit behind the table, 2/3 in front of it. */
const TABLES = [
  { a: 1.2, b: 1.2 },
  { a: 3.8, b: 1.2 },
  { a: 2.5, b: 3.2 },
];
const TABLE_HALF = { a: 0.8, b: 0.3 };
const TABLE_HEIGHT = 45;
const SEAT_OFFSET = { a: 0.4, b: 0.6 };
/** Avatars sit a bit above their floor point. */
const SIT_LIFT = 30;

function seatPoint(seat: RoomSeat) {
  const t = TABLES[seat.y];
  const side = seat.x < 2 ? -1 : 1;
  const along = seat.x % 2 === 0 ? -1 : 1;
  const p = iso(t.a + along * SEAT_OFFSET.a, t.b + side * SEAT_OFFSET.b);
  return { x: p.x, y: p.y - SIT_LIFT };
}

/**
 * The library (design/library-night.jpg): room artwork with study tables and seats on its floor.
 * Tables are placeholders until their artwork exists. Seats behind a table are drawn before it, seats in front after.
 */
export function Room({ seats, meId, friendIds }: RoomProps) {
  const placed = seats.filter((s) => s.y >= 0 && s.y < TABLES.length);
  const back = placed.filter((s) => s.x < 2);
  const front = placed.filter((s) => s.x >= 2);

  return (
    <div className="@container absolute inset-0">
      <Image
        src="/library/room-f6bf2e89.svg"
        alt=""
        width={ROOM.w}
        height={ROOM.h}
        preload
        draggable={false}
        className="absolute inset-0 size-full"
      />

      <SeatLayer seats={back} meId={meId} friendIds={friendIds} />

      <svg aria-hidden viewBox={`0 0 ${ROOM.w} ${ROOM.h}`} className="pointer-events-none absolute inset-0 size-full">
        {TABLES.map((t, i) => (
          <PlaceholderTable key={i} a={t.a} b={t.b} />
        ))}
      </svg>

      <SeatLayer seats={front} meId={meId} friendIds={friendIds} />

      <p
        className="absolute rounded-2xl bg-panel px-3 py-1 text-sm whitespace-nowrap shadow"
        style={{ ...toPct(iso(3, -1)), transform: "translate(-50%, -50%)" }}
      >
        Community room · opens in week 3
      </p>
    </div>
  );
}

/** Simple isometric wooden table top (placeholder art). */
function PlaceholderTable({ a, b }: { a: number; b: number }) {
  const lift = (p: { x: number; y: number }, h: number) => `${p.x},${p.y - h}`;
  const nw = iso(a - TABLE_HALF.a, b - TABLE_HALF.b);
  const ne = iso(a + TABLE_HALF.a, b - TABLE_HALF.b);
  const se = iso(a + TABLE_HALF.a, b + TABLE_HALF.b);
  const sw = iso(a - TABLE_HALF.a, b + TABLE_HALF.b);
  const top = TABLE_HEIGHT;
  const slab = TABLE_HEIGHT - 14;
  return (
    <g stroke="black" strokeWidth={4} strokeLinejoin="round">
      <polygon points={[nw, ne, se, sw].map((p) => lift(p, 0)).join(" ")} fill="black" fillOpacity={0.12} stroke="none" />
      <polygon points={[...[sw, se].map((p) => lift(p, top)), ...[se, sw].map((p) => lift(p, slab))].join(" ")} fill="#9c6436" />
      <polygon points={[...[se, ne].map((p) => lift(p, top)), ...[ne, se].map((p) => lift(p, slab))].join(" ")} fill="#b5743f" />
      <polygon points={[nw, ne, se, sw].map((p) => lift(p, top)).join(" ")} fill="#d79a5e" />
    </g>
  );
}

function SeatLayer({ seats, meId, friendIds }: { seats: RoomSeat[]; meId: string; friendIds: Set<string> }) {
  return (
    <>
      {seats.map((s) => (
        <Seat key={s.id} seat={s} meId={meId} friendIds={friendIds} />
      ))}
    </>
  );
}

function Seat({ seat, meId, friendIds }: { seat: RoomSeat; meId: string; friendIds: Set<string> }) {
  const label = `Seat ${seat.id.replace("study-", "")}`;
  // `transform`, not Tailwind's translate: reduced motion resets `translate` globally (globals.css).
  const place = { ...toPct(seatPoint(seat)), width: "4.6%", transform: "translate(-50%, -50%)" };

  if (!seat.occupant) {
    return (
      <form action={takeSeat.bind(null, seat.id)} className="absolute aspect-square" style={place}>
        <button
          aria-label={`Pick ${label}`}
          title={`Pick ${label.toLowerCase()}`}
          className="flex size-full items-center justify-center rounded-full border-2 border-ink/70 bg-accent text-[2.4cqw] leading-none shadow-lg transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span aria-hidden>+</span>
        </button>
      </form>
    );
  }

  const isMe = seat.occupant.id === meId;
  const isFriend = friendIds.has(seat.occupant.id);
  const ring = isMe ? "ring-4 ring-accent" : isFriend ? "ring-4 ring-[#4ecdc4]" : "ring-2 ring-ink/40";

  return (
    <div className="absolute aspect-square" style={place} title={`${seat.occupant.displayName} is studying here`}>
      <span className={`block size-full rounded-full ${ring}`}>
        <Avatar name={seat.occupant.displayName} src={seat.occupant.avatar} size="fill" />
      </span>
      <span
        className="absolute top-full left-1/2 mt-1 max-w-32 truncate rounded-full bg-panel px-2 text-sm whitespace-nowrap shadow"
        style={{ transform: "translateX(-50%)" }}
      >
        <span className="sr-only">{label}: </span>
        {isMe ? "You" : seat.occupant.displayName}
        <span className="sr-only"> studying here</span>
      </span>
    </div>
  );
}
