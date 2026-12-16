import Image from "next/image";
import type { ReactNode } from "react";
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
const toPct = (p: { x: number; y: number }) => ({
  left: `${(p.x / ROOM.w) * 100}%`,
  top: `${(p.y / ROOM.h) * 100}%`,
});

/** Table centres on the floor (seat.y = table index). Seats x 0/1 sit behind the table (smaller a), 2/3 in front. */
const TABLES = [
  { a: 1.3, b: 1.2 },
  { a: 3.7, b: 1.2 },
  { a: 2.5, b: 3.0 },
];
/**
 * public/library/table-<md5 prefix>.svg: 223×195 units, drawn in the room's isometry with 1-unit lines. Shown at
 * 2× so its lines match the room's 2-unit lines. ANCHOR = centre of its footprint between the two legs.
 */
const TABLE_ART = {
  src: "/library/table-6d64c581.svg",
  w: 223,
  h: 195,
  scale: 2,
  anchor: { x: 100, y: 115.7 },
};
/** Seats along the table's long sides (which run along b). */
const SEAT_OFFSET = { a: 0.62, b: 0.45 };
/** Avatars sit at roughly table height above their floor point. */
const SIT_LIFT = 75;

function seatFloor(seat: RoomSeat) {
  const t = TABLES[seat.y];
  const side = seat.x < 2 ? -1 : 1;
  const along = seat.x % 2 === 0 ? -1 : 1;
  return { a: t.a + side * SEAT_OFFSET.a, b: t.b + along * SEAT_OFFSET.b };
}

type Drawable = { depth: number; key: string; node: ReactNode };

/**
 * The library (design/library-night.jpg): room artwork with study tables and seats on its floor.
 * Tables and seats are drawn back to front (by a + b), so a table hides only what stands behind it.
 */
export function Room({ seats, meId, friendIds }: RoomProps) {
  const drawables: Drawable[] = [
    ...TABLES.map((t, i) => ({
      depth: t.a + t.b,
      key: `table-${i}`,
      node: <Table key={`table-${i}`} a={t.a} b={t.b} />,
    })),
    ...seats
      .filter((s) => s.y >= 0 && s.y < TABLES.length)
      .map((s) => {
        const f = seatFloor(s);
        return {
          depth: f.a + f.b,
          key: s.id,
          node: <Seat key={s.id} seat={s} meId={meId} friendIds={friendIds} />,
        };
      }),
  ].sort((x, y) => x.depth - y.depth);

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

      {drawables.map((d) => d.node)}

      <p
        className="absolute rounded-2xl bg-panel px-3 py-1 text-sm whitespace-nowrap shadow"
        style={{ ...toPct(iso(3, -1)), transform: "translate(-50%, -50%)" }}
      >
        Community room · opens in week 3
      </p>
    </div>
  );
}

function Table({ a, b }: { a: number; b: number }) {
  const p = iso(a, b);
  const { w, h, scale, anchor } = TABLE_ART;
  return (
    <Image
      src={TABLE_ART.src}
      alt=""
      width={w}
      height={h}
      draggable={false}
      className="pointer-events-none absolute"
      style={{
        left: `${((p.x - anchor.x * scale) / ROOM.w) * 100}%`,
        top: `${((p.y - anchor.y * scale) / ROOM.h) * 100}%`,
        width: `${((w * scale) / ROOM.w) * 100}%`,
        height: "auto",
      }}
    />
  );
}

function Seat({
  seat,
  meId,
  friendIds,
}: {
  seat: RoomSeat;
  meId: string;
  friendIds: Set<string>;
}) {
  const label = `Seat ${seat.id.replace("study-", "")}`;
  // `transform`, not Tailwind's translate: reduced motion resets `translate` globally (globals.css).
  const floor = iso(seatFloor(seat).a, seatFloor(seat).b);
  const place = {
    ...toPct({ x: floor.x, y: floor.y - SIT_LIFT }),
    width: "4.6%",
    transform: "translate(-50%, -50%)",
  };

  if (!seat.occupant) {
    return (
      <form
        action={takeSeat.bind(null, seat.id)}
        className="absolute aspect-square"
        style={place}
      >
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
  const ring = isMe
    ? "ring-4 ring-accent"
    : isFriend
      ? "ring-4 ring-[#4ecdc4]"
      : "ring-2 ring-ink/40";

  return (
    <div
      className="absolute aspect-square"
      style={place}
      title={`${seat.occupant.displayName} is studying here`}
    >
      <span className={`block size-full rounded-full ${ring}`}>
        <Avatar
          name={seat.occupant.displayName}
          src={seat.occupant.avatar}
          size="fill"
        />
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
