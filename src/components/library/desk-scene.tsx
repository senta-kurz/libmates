import Image from "next/image";
import type { DeskLayout, MovableDeskItem as MovableKey } from "@/lib/desk";
import { MovableDeskItem } from "./movable-desk-item";

// Artwork size in SVG units (public/desk/table.svg, public/desk/shadow.svg).
const TABLE = { w: 1231, h: 675, topH: 494 };
const SHADOW = { w: 1137, h: 404 };
/** Shadow bottom sits a little below the leg ends, as in design/desk 1.png. */
const SHADOW_BOTTOM = 692;

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

/**
 * A movable item on the table top. `left`/`top` = default centre in % of the table top, `width` = % of the table width.
 * Line thickness: an item drawn at table scale has `width` = w / 1231 * 100. If it is shown bigger, its SVG strokes
 * were divided by that factor (see the comment at the top of the SVG) so its lines match the table. Changing
 * `width` means rescaling the strokes again.
 */
type DeskItem = {
  key: MovableKey;
  label: string;
  src: string;
  w: number;
  h: number;
  width: number;
  left: number;
  top: number;
  /** Switchable item: `src` is the "on" picture, this the "off" one. Starts on. */
  srcOff?: string;
};

const ITEMS: DeskItem[] = [
  {
    key: "laptop",
    label: "Laptop",
    src: "/desk/laptop.svg",
    w: 241,
    h: 265,
    width: 24,
    left: 27,
    top: 47,
  },
  {
    key: "lamp",
    label: "Lamp",
    src: "/desk/lamp-on.svg",
    srcOff: "/desk/lamp-off.svg",
    w: 136,
    h: 129,
    width: 18,
    left: 50,
    top: 22,
  },
];

/**
 * The user's desk seen from above (design/desk 1.png): floor shadow, table, items on the table top.
 * Fills the space it gets (flex-1) and scales the scene to fit both its width and height, so the page never scrolls.
 */
export function DeskScene({ layout = {} }: { layout?: DeskLayout }) {
  return (
    <div
      className="flex min-h-0 flex-1 items-center justify-center"
      style={{ containerType: "size" }}
    >
      <div
        className="relative"
        style={{
          aspectRatio: `${TABLE.w} / ${SHADOW_BOTTOM}`,
          width: `min(100cqw, 100cqh * ${TABLE.w / SHADOW_BOTTOM}, 64rem)`,
        }}
      >
        <Image
          src="/desk/shadow.svg"
          alt=""
          width={SHADOW.w}
          height={SHADOW.h}
          className="absolute h-auto"
          style={{
            left: pct((TABLE.w - SHADOW.w) / 2, TABLE.w),
            width: pct(SHADOW.w, TABLE.w),
            top: pct(SHADOW_BOTTOM - SHADOW.h, SHADOW_BOTTOM),
          }}
        />
        <Image
          src="/desk/table.svg"
          alt=""
          width={TABLE.w}
          height={TABLE.h}
          preload
          className="absolute inset-x-0 top-0 h-auto w-full"
        />

        {/* Items are positioned inside the table top (the only interactive part of the scene). */}
        <div
          className="absolute inset-x-0 top-0"
          style={{ height: pct(TABLE.topH, SHADOW_BOTTOM) }}
        >
          {ITEMS.map((item) => (
            <MovableDeskItem
              key={item.key}
              item={item.key}
              label={item.label}
              src={item.src}
              w={item.w}
              h={item.h}
              width={item.width}
              initial={{ left: layout[item.key]?.left ?? item.left, top: layout[item.key]?.top ?? item.top }}
              toggle={item.srcOff ? { srcOff: item.srcOff, initialOn: layout[item.key]?.on ?? true } : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
