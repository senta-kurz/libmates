import Image from "next/image";
import { ArrowIcon } from "@/components/ui/icons";
import type { ReactNode } from "react";
import {
  joinCommunityRoom,
  resumeStudying,
  takeSeat,
} from "@/app/actions/sessions";
import { Avatar } from "@/components/social/avatar";
import { isRetiredSeat } from "@/lib/seats";
import type { ThemeMode } from "./day-night-image";
import { DayNightImage } from "./day-night-image";

export type RoomSeat = {
  id: string;
  x: number;
  y: number;
  occupant: { id: string; displayName: string; avatar: string | null } | null;
  /** The occupant is on a break: the seat stays theirs (SPECS.md §5.1). */
  onBreak?: boolean;
  /** The occupant is in the Community Room: the seat stays reserved, they are drawn there (SPECS.md §5.3). */
  inLounge?: boolean;
};

export type LoungeVisitor = {
  id: string;
  displayName: string;
  avatar: string | null;
};

type RoomProps = {
  seats: RoomSeat[];
  /** Users in the Community Room, longest there first. */
  lounge: LoungeVisitor[];
  meId: string;
  friendIds: Set<string>;
  /** The viewer's own state: the "Join community room" button needs a seat and shows only outside the room. */
  viewer: { seated: boolean; inLounge: boolean };
  /** Day or night art (Settings). */
  theme: ThemeMode;
};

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

/**
 * All library furniture (tables, seats, shelves, counter, plants, and the group room's sofa and bean bag) is drawn
 * at this size relative to its artwork, so more tables fit the room and both rooms match.
 */
const FURNITURE_SCALE = 0.75;

/**
 * One single-person table per seat in a tidy grid: three rows (b) of four tables (a). Seat → table index
 * y * 4 + x, matching the seeded seats study-01 … study-12; retired seats have no table.
 */
const TABLES = [0.95, 2, 3.05]
  .flatMap((b) => [1.55, 2.4, 3.25, 4.1].map((a) => ({ a, b })))
  .map((t, i) => ({ ...t, i }))
  // Tables of retired seats (src/lib/seats.ts) are gone, so the room feels less crowded.
  .filter((t) => !isRetiredSeat(`study-${String(t.i + 1).padStart(2, "0")}`));
const tableAt = (index: number) => TABLES.find((t) => t.i === index);
/**
 * public/library/table-<md5 prefix>.svg: 223×195 units in the room's isometry, shown at FURNITURE_SCALE. ANCHOR = centre of its footprint between the two legs.
 */
const TABLE_ART = {
  src: "/library/table-6d64c581.svg",
  w: 223,
  h: 195,
  scale: FURNITURE_SCALE,
  anchor: { x: 100, y: 115.7 },
};
/**
 * A desk lamp on every table (public/library/lamp-off|on-<md5 prefix>.svg, shown at 0.9 × FURNITURE_SCALE), on
 * while someone sits there. It stands on the table's left end, near its front edge (clear of chair and avatar): `onTable` is that spot in the table's SVG units.
 * Both files share the lamp's drawing; the "on" one is 6.6 units taller for its glow. ANCHOR = middle of the foot.
 */
const LAMP = {
  scale: 0.9 * FURNITURE_SCALE,
  onTable: { x: 70, y: 115 },
  off: {
    src: "/library/lamp-off-0e92da3d.svg",
    w: 42,
    h: 52,
    anchor: { x: 21.3, y: 43.5 },
  },
  on: {
    src: "/library/lamp-on-868c5f5f.svg",
    w: 45,
    h: 59,
    anchor: { x: 21.3, y: 50.1 },
  },
};
/**
 * One chair (public/library/chair-<md5 prefix>.svg, 74×101 units, shown at FURNITURE_SCALE) behind every table, at
 * the seat's floor point, facing the table. ANCHOR = centre of its footprint.
 */
const CHAIR_ART = {
  src: "/library/chair-e520be85.svg",
  w: 74,
  h: 101,
  scale: FURNITURE_SCALE,
  anchor: { x: 41.5, y: 78.6 },
};
/**
 * Bookshelves (public/library/shelf-<design>-<md5 prefix>.svg, 158×270 units, shown at FURNITURE_SCALE) along the
 * closed wall sections. Design 22 runs along b (left wall), 20/21 along a (back-right wall). `anchor` = centre of
 * the shelf's footprint in its SVG. Placed by that floor point.
 */
const SHELF_ART = {
  "20": { src: "/library/shelf-20-15d67a51.svg", anchor: { x: 79, y: 212.5 } },
  "21": { src: "/library/shelf-21-ca449b09.svg", anchor: { x: 81, y: 212.5 } },
  "22": {
    src: "/library/shelf-22-f5812956.svg",
    anchor: { x: 76.5, y: 212.5 },
  },
} as const;
const SHELF_SIZE = { w: 158, h: 270 };
const SHELVES: { art: keyof typeof SHELF_ART; a: number; b: number }[] = [
  { art: "22", a: 0.13, b: 0.8 },
  { art: "21", a: 0.75, b: 0.13 },
  { art: "20", a: 1.3, b: 0.13 },
  { art: "21", a: 4.55, b: 0.13 },
];

/**
 * The library counter (public/library/counter-<md5 prefix>.svg, 349×285 units, shown at 0.9 × FURNITURE_SCALE) in
 * the room's left corner. L-shaped, about 0.8 × 0.8 tiles, open towards the left wall and the back. Placed by its front floor corner (`anchor`);
 * sorted by its centre, half a tile further back.
 */
const COUNTER = {
  src: "/library/counter-8647658f.svg",
  w: 349,
  h: 285,
  anchor: { x: 177.4, y: 283 },
  scale: 0.9 * FURNITURE_SCALE,
  a: 0.85,
  b: 3.95,
};

/**
 * Furniture in the glass group room (public/library/<name>-<design>-<md5 prefix>.svg, shown at 1×): bean bags
 * (about 70×72 units, shown at 1.25× near the back windows) and sofas (319×262, about 1.47 × 0.63 tiles). Its floor is a ∈ [2, 4], b ∈ [-2, 0]; things there
 * are drawn before the glass front wall (GLASS), so they show through it, and clipped at the top edge of the solid
 * wall at a = 4 (GROUP_ROOM_CLIP), so they can stand behind it. Anchor = floor contact (bean bags) or the centre of
 * the footprint (sofas).
 */
/** Shown at 0.75× (about 1.1 × 0.47 tiles) so both fit the small room. */
const SOFA = { w: 319, h: 262, scale: 0.75 * FURNITURE_SCALE };
/**
 * Group room contents stay left of / above the solid wall at a = 4: its top edge runs from (1211.5, 415) to
 * (1511.5, 215) in room units (wall height 200).
 */
const GROUP_ROOM_CLIP = `polygon(0 0, 100% 0, 100% ${(207 / 1141) * 100}%, ${(1211.5 / 1524) * 100}% ${(415 / 1141) * 100}%, ${(1211.5 / 1524) * 100}% 100%, 0 100%)`;
/**
 * Campus around the building (user artwork, 1344×831 px), in room units: top-left corner and size. Fitted so the
 * image's empty (formerly red) area lies under the room's floor: 0.5067 image px per room unit. Night art is the
 * same drawing in the dark palette, shown in the evening and at night (see day-night-image.tsx).
 */
const CAMPUS = {
  src: "/library/campus-42f63e8b.svg",
  nightSrc: "/library/campus-dark-37fcfbd7.svg",
  x: -503.4,
  y: -338.4,
  w: 2652.5,
  h: 1640.1,
};
/**
 * The area the room view may show: exactly the campus image, as fractions of the room's size (left/top below 0,
 * right/bottom above 1). The zoomable stage never shows anything beyond it.
 */
export const CAMPUS_BOUNDS = {
  left: CAMPUS.x / ROOM.w,
  top: CAMPUS.y / ROOM.h,
  right: (CAMPUS.x + CAMPUS.w) / ROOM.w,
  bottom: (CAMPUS.y + CAMPUS.h) / ROOM.h,
};

/** The group room's glass front wall (public/library/glass-<md5>.svg), drawn over the group room's contents. */
const GLASS = {
  src: "/library/glass-3050f372.svg",
  w: 305,
  h: 405,
  x: 909,
  y: 213.5,
};
const LOUNGE_PROPS = [
  // Sofa 30 against the left wall (a = 2), along b.
  {
    src: "/library/sofa-30-c578a265.svg",
    ...SOFA,
    anchor: { x: 160.2, y: 154.6 },
    a: 2.17,
    b: -0.75,
  },
  {
    src: "/library/beanbag-24-19b47e58.svg",
    w: 71,
    h: 71,
    anchor: { x: 32, y: 56 },
    scale: 1.25 * FURNITURE_SCALE,
    a: 2.75,
    b: -1.75,
  },
  // A second one in front of the plant.
  {
    src: "/library/beanbag-24-19b47e58.svg",
    w: 71,
    h: 71,
    anchor: { x: 32, y: 56 },
    scale: 1.25 * FURNITURE_SCALE,
    a: 2.42,
    b: -1.55,
  },
  // A tall plant in the back corner; the bean bag (above) sits against the window wall.
  {
    src: "/library/plant-34-362496b7.svg",
    w: 70,
    h: 114,
    anchor: { x: 38.7, y: 106 },
    scale: FURNITURE_SCALE,
    a: 2.12,
    b: -1.88,
  },
];

/**
 * Potted plants (public/library/plant-<design>-<md5 prefix>.svg, shown at FURNITURE_SCALE in the study room): 34 is tall grass (70×114 units),
 * 35 a low bush (64×64). Anchor = centre of the pot's base. Along the walls and in free corners of the study room.
 */
const TALL_PLANT = {
  src: "/library/plant-34-362496b7.svg",
  w: 70,
  h: 114,
  anchor: { x: 38.7, y: 106 },
  scale: FURNITURE_SCALE,
};
const BUSH_PLANT = {
  src: "/library/plant-35-2ff6dbd7.svg",
  w: 64,
  h: 64,
  anchor: { x: 32.4, y: 56 },
  scale: FURNITURE_SCALE,
};
const PLANTS = [
  { ...TALL_PLANT, a: 0.2, b: 0.2 },
  { ...TALL_PLANT, a: 0.15, b: 1.55 },
  { ...BUSH_PLANT, a: 0.15, b: 2.45 },
  { ...TALL_PLANT, a: 3.9, b: 0.15 },
];

/** The seat sits behind its table's long side (smaller a), facing the viewer. */
const SEAT_BACK = 0.42 * FURNITURE_SCALE;
/** Avatars sit at roughly table height above their floor point. */
const SIT_LIFT = 50 * FURNITURE_SCALE;
/** A free seat's "+" sits on the chair, between its seat and the top of its backrest. */
const PICK_LIFT = 34;

const tableIndex = (seat: RoomSeat) => seat.y * 4 + seat.x;

function seatFloor(seat: RoomSeat) {
  const t = tableAt(tableIndex(seat))!;
  return { a: t.a - SEAT_BACK, b: t.b };
}

/**
 * Where Community Room visitors are drawn, in order: on the bean bags, then on the open floor in the middle of the
 * room, clear of the glass wall (only a ≤ 3 is visible; the solid wall hides the rest). Beyond five visitors the
 * spots are reused, shifted a little.
 */
const LOUNGE_SPOTS = [
  { a: 2.42, b: -1.55 },
  { a: 2.75, b: -1.75 },
  { a: 2.62, b: -1.15 },
  { a: 2.95, b: -1.4 },
  { a: 2.92, b: -0.95 },
];
function loungeSpot(i: number) {
  const s = LOUNGE_SPOTS[i % LOUNGE_SPOTS.length];
  const round = Math.floor(i / LOUNGE_SPOTS.length);
  return { a: s.a + 0.06 * round, b: s.b + 0.1 * round };
}

/** Added to a seat's depth so seats sort after every piece of furniture. */
const SEATS_ON_TOP = 1000;

type Drawable = {
  depth: number;
  key: string;
  node: ReactNode;
  inGroupRoom?: boolean;
};

/**
 * The library (design/library-night.jpg): room artwork with study tables, their chairs and seats on its floor.
 * Furniture is drawn back to front (by a + b), so a table hides only what stands behind it. Seats come last, in
 * front of all furniture, so avatars and "+" buttons are never covered.
 */
export function Room({
  seats,
  lounge,
  meId,
  friendIds,
  viewer,
  theme,
}: RoomProps) {
  // A lamp is lit while someone works at its table, not while they are in the Community Room.
  const occupiedTables = new Set(
    seats.filter((s) => s.occupant && !s.inLounge).map((s) => tableIndex(s)),
  );
  const drawables: Drawable[] = [
    ...LOUNGE_PROPS.map((p, i) => ({
      depth: p.a + p.b,
      inGroupRoom: true,
      key: `lounge-${i}`,
      node: <LoungeProp key={`lounge-${i}`} {...p} />,
    })),
    ...PLANTS.map((p, i) => ({
      depth: p.a + p.b,
      key: `plant-${i}`,
      node: <LoungeProp key={`plant-${i}`} {...p} />,
    })),
    {
      depth: COUNTER.a + COUNTER.b - 1.1 * COUNTER.scale,
      key: "counter",
      node: <Counter key="counter" />,
    },
    ...SHELVES.map((s, i) => ({
      depth: s.a + s.b,
      key: `shelf-${i}`,
      node: <Shelf key={`shelf-${i}`} {...s} />,
    })),
    ...TABLES.map(({ a, b, i }) => ({
      depth: a + b,
      key: `table-${i}`,
      node: <Table key={`table-${i}`} a={a} b={b} />,
    })),
    ...TABLES.map(({ a, b, i }) => ({
      depth: a + b + 0.001,
      key: `lamp-${i}`,
      node: <Lamp key={`lamp-${i}`} a={a} b={b} on={occupiedTables.has(i)} />,
    })),
    ...TABLES.map(({ a, b, i }) => ({
      depth: a - SEAT_BACK + b,
      key: `chair-${i}`,
      node: <Chair key={`chair-${i}`} a={a - SEAT_BACK} b={b} />,
    })),
    ...seats
      .filter((s) => s.x >= 0 && s.x < 4 && tableAt(tableIndex(s)))
      .map((s) => {
        const f = seatFloor(s);
        return {
          depth: SEATS_ON_TOP + f.a + f.b,
          key: s.id,
          node: <Seat key={s.id} seat={s} meId={meId} friendIds={friendIds} />,
        };
      }),
  ].sort((x, y) => x.depth - y.depth);

  return (
    <div className="@container absolute inset-0">
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: `${(CAMPUS.x / ROOM.w) * 100}%`,
          top: `${(CAMPUS.y / ROOM.h) * 100}%`,
          width: `${(CAMPUS.w / ROOM.w) * 100}%`,
          height: `${(CAMPUS.h / ROOM.h) * 100}%`,
        }}
      >
        <DayNightImage
          mode={theme}
          day={CAMPUS.src}
          night={CAMPUS.nightSrc}
          width={1344}
          height={831}
          className="absolute inset-0 size-full max-w-none"
        />
      </div>
      <DayNightImage
        mode={theme}
        day="/library/room-29038c7f.svg"
        night="/library/room-dark-662dd965.svg"
        width={ROOM.w}
        height={ROOM.h}
        className="absolute inset-0 size-full"
      />

      <div
        className="pointer-events-none absolute inset-0"
        style={{ clipPath: GROUP_ROOM_CLIP }}
      >
        {drawables.filter((d) => d.inGroupRoom).map((d) => d.node)}
      </div>
      <Image
        src={GLASS.src}
        alt=""
        width={GLASS.w}
        height={GLASS.h}
        draggable={false}
        className="pointer-events-none absolute"
        style={{
          left: `${(GLASS.x / ROOM.w) * 100}%`,
          top: `${(GLASS.y / ROOM.h) * 100}%`,
          width: `${(GLASS.w / ROOM.w) * 100}%`,
          height: "auto",
        }}
      />
      {drawables.filter((d) => !d.inGroupRoom).map((d) => d.node)}

      {lounge.map((visitor, i) => (
        <LoungeAvatar
          key={visitor.id}
          visitor={visitor}
          spot={loungeSpot(i)}
          isMe={visitor.id === meId}
          isFriend={friendIds.has(visitor.id)}
        />
      ))}

      {/* On the group room's back wall, clear of its floor. */}
      {viewer.seated && !viewer.inLounge ? (
        <form
          action={joinCommunityRoom}
          className="absolute"
          style={{
            ...toPct({ x: 1290, y: 140 }),
            transform: "translate(-50%, -50%)",
          }}
        >
          <button className="rounded-full bg-panel px-4 py-1.5 text-sm whitespace-nowrap text-ink shadow-md transition hover:-translate-y-0.5 hover:bg-panel-active hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            Join community room <ArrowIcon />
          </button>
        </form>
      ) : (
        <p
          className="absolute rounded-2xl bg-panel px-3 py-1 text-sm whitespace-nowrap shadow"
          style={{
            ...toPct({ x: 1290, y: 140 }),
            transform: "translate(-50%, -50%)",
          }}
        >
          {viewer.inLounge
            ? "Community room · on a break"
            : "Community room · pick a seat first"}
        </p>
      )}
    </div>
  );
}

function Counter() {
  const p = iso(COUNTER.a, COUNTER.b);
  const { w, h, anchor, scale } = COUNTER;
  return (
    <Image
      src={COUNTER.src}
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

function LoungeProp({
  src,
  w,
  h,
  anchor,
  scale,
  a,
  b,
}: (typeof LOUNGE_PROPS)[number]) {
  const p = iso(a, b);
  return (
    <Image
      src={src}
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

function Shelf({ art, a, b }: (typeof SHELVES)[number]) {
  const p = iso(a, b);
  const { src, anchor } = SHELF_ART[art];
  return (
    <Image
      src={src}
      alt=""
      width={SHELF_SIZE.w}
      height={SHELF_SIZE.h}
      draggable={false}
      className="pointer-events-none absolute"
      style={{
        left: `${((p.x - anchor.x * FURNITURE_SCALE) / ROOM.w) * 100}%`,
        top: `${((p.y - anchor.y * FURNITURE_SCALE) / ROOM.h) * 100}%`,
        width: `${((SHELF_SIZE.w * FURNITURE_SCALE) / ROOM.w) * 100}%`,
        height: "auto",
      }}
    />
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

function Lamp({ a, b, on }: { a: number; b: number; on: boolean }) {
  const p = iso(a, b);
  const t = TABLE_ART;
  const foot = {
    x: p.x + (LAMP.onTable.x - t.anchor.x) * t.scale,
    y: p.y + (LAMP.onTable.y - t.anchor.y) * t.scale,
  };
  const { src, w, h, anchor } = on ? LAMP.on : LAMP.off;
  return (
    <Image
      src={src}
      alt=""
      width={w}
      height={h}
      draggable={false}
      className="pointer-events-none absolute"
      style={{
        left: `${((foot.x - anchor.x * LAMP.scale) / ROOM.w) * 100}%`,
        top: `${((foot.y - anchor.y * LAMP.scale) / ROOM.h) * 100}%`,
        width: `${((w * LAMP.scale) / ROOM.w) * 100}%`,
        height: "auto",
      }}
    />
  );
}

function Chair({ a, b }: { a: number; b: number }) {
  const p = iso(a, b);
  const { w, h, scale, anchor } = CHAIR_ART;
  return (
    <Image
      src={CHAIR_ART.src}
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

/** A Community Room visitor, sitting on the sofa, a bean bag or the floor. Not clickable. */
function LoungeAvatar({
  visitor,
  spot,
  isMe,
  isFriend,
}: {
  visitor: LoungeVisitor;
  spot: { a: number; b: number };
  isMe: boolean;
  isFriend: boolean;
}) {
  const floor = iso(spot.a, spot.b);
  const ring = isMe
    ? "ring-4 ring-accent"
    : isFriend
      ? "ring-4 ring-[#4ecdc4]"
      : "ring-2 ring-ink/40";
  return (
    <div
      className="absolute aspect-square"
      style={{
        ...toPct({ x: floor.x, y: floor.y - SIT_LIFT }),
        width: `${4.6 * FURNITURE_SCALE}%`,
        transform: "translate(-50%, -50%)",
      }}
      title={`${visitor.displayName} is in the community room`}
    >
      <span className={`block size-full rounded-full ${ring}`}>
        <Avatar name={visitor.displayName} src={visitor.avatar} size="fill" />
      </span>
      <span
        className="absolute bottom-full left-1/2 mb-1 max-w-32 truncate rounded-full bg-panel px-2 text-sm whitespace-nowrap shadow"
        style={{ transform: "translateX(-50%)" }}
      >
        {isMe ? "You" : visitor.displayName}
        <span className="sr-only"> in the community room</span>
      </span>
    </div>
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
    width: `${4.6 * FURNITURE_SCALE}%`,
    transform: "translate(-50%, -50%)",
  };

  if (!seat.occupant) {
    // Small enough that the chair stays visible around it; styled like the app's other buttons.
    const pick = {
      ...toPct({ x: floor.x, y: floor.y - PICK_LIFT }),
      width: "2.6%",
      transform: "translate(-50%, -50%)",
    };
    return (
      <form
        action={takeSeat.bind(null, seat.id)}
        className="absolute aspect-square"
        style={pick}
      >
        <button
          aria-label={`Pick ${label}`}
          title={`Pick ${label.toLowerCase()}`}
          className="flex size-full items-center justify-center rounded-full bg-panel text-[1.6cqw] leading-none text-ink shadow-md transition hover:-translate-y-0.5 hover:bg-panel-active hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span aria-hidden>+</span>
        </button>
      </form>
    );
  }

  // Away in the Community Room: the chair stays reserved, shown by a ☕ on it (the avatar is drawn in the room).
  if (seat.inLounge) {
    const reserved = {
      ...toPct({ x: floor.x, y: floor.y - PICK_LIFT }),
      width: "2.6%",
      transform: "translate(-50%, -50%)",
    };
    const mine = seat.occupant.id === meId;
    const name = mine ? "You are" : `${seat.occupant.displayName} is`;
    // Your own reserved seat takes you back from the Community Room, like "Back to studying" on the timer card.
    if (mine) {
      return (
        <form
          action={resumeStudying}
          className="absolute aspect-square"
          style={reserved}
        >
          <button
            aria-label={`Back to studying at ${label.toLowerCase()}`}
            title="Back to studying"
            className="flex size-full items-center justify-center rounded-full bg-panel text-[1.4cqw] leading-none shadow-md ring-4 ring-accent transition hover:-translate-y-0.5 hover:bg-panel-active hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span aria-hidden>☕</span>
          </button>
        </form>
      );
    }
    return (
      <div
        className="absolute flex aspect-square items-center justify-center rounded-full bg-panel text-[1.4cqw] leading-none shadow-md"
        style={reserved}
        title={`${name} in the community room`}
      >
        <span aria-hidden>☕</span>
        <span className="sr-only">
          {label}: reserved, {mine ? "you are" : name} in the community room
        </span>
      </div>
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
      title={`${seat.occupant.displayName} is ${seat.onBreak ? "on a break" : "studying here"}`}
    >
      <span
        className={`block size-full rounded-full ${ring} ${seat.onBreak ? "opacity-70" : ""}`}
      >
        <Avatar
          name={seat.occupant.displayName}
          src={seat.occupant.avatar}
          size="fill"
        />
      </span>
      {/* Name above the avatar, so it never covers the table or its lamp. */}
      <span
        className="absolute bottom-full left-1/2 mb-1 max-w-32 truncate rounded-full bg-panel px-2 text-sm whitespace-nowrap shadow"
        style={{ transform: "translateX(-50%)" }}
      >
        <span className="sr-only">{label}: </span>
        {isMe ? "You" : seat.occupant.displayName}
        <span className="sr-only">
          {seat.onBreak ? " on a break" : " studying here"}
        </span>
      </span>
      {seat.onBreak && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 flex size-[45%] items-center justify-center rounded-full bg-panel text-[1.05cqw] leading-none shadow"
        >
          ☕
        </span>
      )}
    </div>
  );
}
