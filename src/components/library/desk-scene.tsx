import Image from "next/image";

// Artwork size in SVG units (public/desk/table.svg, public/desk/shadow.svg).
const TABLE = { w: 1231, h: 675, topH: 494 };
const SHADOW = { w: 1137, h: 404 };
/** Shadow bottom sits a little below the leg ends, as in design/desk 1.png. */
const SHADOW_BOTTOM = 692;

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

/** Placeholder desk items until their artwork exists: [emoji, left %, top % of the table top, size in cqw]. */
const ITEMS: [string, number, number, number][] = [
  ["💻", 30, 48, 14],
  ["💡", 48, 22, 10],
  ["🧴", 62, 22, 8],
  ["📖", 52, 68, 10],
];

/**
 * The user's desk seen from above (design/desk 1.png): floor shadow, table, items on the table top.
 * Fills the space it gets (flex-1) and scales the scene to fit both its width and height, so the page never scrolls.
 */
export function DeskScene() {
  return (
    <div
      aria-hidden
      className="flex min-h-0 flex-1 items-center justify-center"
      style={{ containerType: "size" }}
    >
      <div
        className="@container relative"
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

        {/* Items are positioned inside the table top. */}
        <div
          className="absolute inset-x-0 top-0"
          style={{ height: pct(TABLE.topH, SHADOW_BOTTOM) }}
        >
          {ITEMS.map(([emoji, left, top, size]) => (
            <span
              key={emoji}
              className="absolute leading-none drop-shadow-md"
              // `transform`, not Tailwind's translate: reduced motion resets `translate` globally (globals.css).
              style={{
                left: `${left}%`,
                top: `${top}%`,
                fontSize: `${size}cqw`,
                transform: "translate(-50%, -50%)",
              }}
            >
              {emoji}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
