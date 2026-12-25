"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

const MIN_ZOOM = 1;
/** "Not too close": the room never gets bigger than this. */
const MAX_ZOOM = 2.5;
const BUTTON_STEP = 1.4;
/** Pointer moves below this many px still count as a click (e.g. on a seat). */
const DRAG_THRESHOLD_PX = 4;

type View = { s: number; x: number; y: number };
type Size = { w: number; h: number };
/** The area that may be shown, as fractions of the stage's size (e.g. left -0.3 = 30 % beyond its left edge). */
export type StageBounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};
type Limits = { ratio: number; bounds: StageBounds };

const STAGE_ONLY: StageBounds = { left: 0, top: 0, right: 1, bottom: 1 };

/** Smallest zoom at which the bounds fill the whole viewport (never below MIN_ZOOM), and the largest zoom. */
function zoomRange(size: Size, { ratio, bounds }: Limits) {
  // At zoom 1 the stage is fitted into the viewport: this wide.
  const w1 = Math.min(size.w, size.h * ratio);
  if (w1 <= 0) return { min: MIN_ZOOM, max: MAX_ZOOM };
  const min = Math.max(
    MIN_ZOOM,
    size.w / (w1 * (bounds.right - bounds.left)),
    (size.h * ratio) / (w1 * (bounds.bottom - bounds.top)),
  );
  return { min, max: Math.max(MAX_ZOOM, min) };
}

/**
 * Keep the zoom within limits and the view inside the bounds, which always fill the viewport (nothing beyond
 * their edges ever shows). Fully zoomed out the view stays centred; it only moves once zoomed in.
 */
function clampView(v: View, size: Size, limits: Limits): View {
  const { ratio, bounds } = limits;
  const range = zoomRange(size, limits);
  const s = Math.min(range.max, Math.max(range.min, v.s));
  const fixed = s <= range.min + 0.001;
  // Where the stage sits inside the zoomed box (fitted and centred, see the markup below).
  const boxW = size.w * s;
  const boxH = size.h * s;
  const w = Math.min(boxW, boxH * ratio);
  const h = w / ratio;
  const left = (boxW - w) / 2;
  const top = (boxH - h) / 2;
  const axis = (
    offset: number,
    lo: number,
    hi: number,
    viewport: number,
    box: number,
  ) =>
    Math.min(
      -lo,
      Math.max(viewport - hi, fixed ? (viewport - box) / 2 : offset),
    );
  return {
    s,
    x: axis(v.x, left + bounds.left * w, left + bounds.right * w, size.w, boxW),
    y: axis(v.y, top + bounds.top * h, top + bounds.bottom * h, size.h, boxH),
  };
}

/** Zoom by `factor` around the viewport point (qx, qy), so the spot under the cursor stays put. */
function zoomAround(
  v: View,
  factor: number,
  qx: number,
  qy: number,
  size: Size,
  limits: Limits,
): View {
  const range = zoomRange(size, limits);
  const s = Math.min(range.max, Math.max(range.min, v.s * factor));
  const k = s / v.s;
  return clampView(
    { s, x: qx - (qx - v.x) * k, y: qy - (qy - v.y) * k },
    size,
    limits,
  );
}

/**
 * Fills the space it gets and shows `children` (a stage with the given aspect ratio) fitted inside.
 * `bounds` is the area around the stage that may be shown (default: the stage itself), e.g. a background
 * that reaches beyond it. It always fills the viewport: where it is too small for the screen at zoom 1 (tall
 * phones, very wide windows) the view starts zoomed in just enough.
 * The page itself never scrolls (it must be `overflow-hidden`; the zoomed stage spills over to the window edge):
 * mouse wheel / trackpad pinch / two-finger pinch zoom (up to 2.5×), dragging pans
 * while zoomed, and the +/−/fit buttons do the same for keyboard users. Zooming resizes the stage (layout), so
 * the SVG artwork is drawn sharp at every zoom level instead of a scaled-up bitmap; panning only changes
 * `transform`, so moving the stage never repaints it (no Safari trails).
 */
export function ZoomableStage({
  ratio,
  bounds = STAGE_ONLY,
  label,
  children,
}: {
  ratio: number;
  bounds?: StageBounds;
  label: string;
  children: ReactNode;
}) {
  // Read by the event handlers set up once below.
  const limits = useRef<Limits>({ ratio, bounds });
  useEffect(() => {
    limits.current = { ratio, bounds };
  }, [ratio, bounds]);
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
  const [range, setRange] = useState({ min: MIN_ZOOM, max: MAX_ZOOM });
  const [panning, setPanning] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    pinchDist?: number;
  }>({
    startX: 0,
    startY: 0,
    moved: false,
  });
  const suppressClick = useRef(false);

  const size = (): Size => {
    const r = viewport.current?.getBoundingClientRect();
    return { w: r?.width ?? 0, h: r?.height ?? 0 };
  };

  // Wheel needs a non-passive listener so the page doesn't scroll or zoom instead.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      // Trackpad pinch arrives as a wheel event with ctrlKey and small deltas.
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      setView((v) =>
        zoomAround(
          v,
          factor,
          e.clientX - r.left,
          e.clientY - r.top,
          { w: r.width, h: r.height },
          limits.current,
        ),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Window resized: keep the view valid.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setRange(zoomRange(size(), limits.current));
      setView((v) => clampView(v, size(), limits.current));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function local(e: PointerEvent) {
    const r = viewport.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (pointers.current.size === 1) {
      g.startX = e.clientX;
      g.startY = e.clientY;
      g.moved = false;
      g.pinchDist = undefined;
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = local(e);
    pointers.current.set(e.pointerId, next);
    const g = gesture.current;

    if (pointers.current.size >= 2) {
      // Pinch: zoom around the midpoint of the first two fingers and follow their movement.
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (g.pinchDist) {
        const factor = dist / g.pinchDist;
        const dx = (next.x - prev.x) / 2;
        const dy = (next.y - prev.y) / 2;
        setView((v) => {
          const zoomed = zoomAround(
            v,
            factor,
            mid.x,
            mid.y,
            size(),
            limits.current,
          );
          return clampView(
            { ...zoomed, x: zoomed.x + dx, y: zoomed.y + dy },
            size(),
            limits.current,
          );
        });
      }
      g.pinchDist = dist;
      g.moved = true;
      return;
    }

    // One pointer: pan, but only once it moved far enough to not be a click.
    if (!g.moved) {
      if (
        Math.hypot(e.clientX - g.startX, e.clientY - g.startY) <
        DRAG_THRESHOLD_PX
      )
        return;
      g.moved = true;
      viewport.current?.setPointerCapture(e.pointerId);
      setPanning(true);
    }
    setView((v) =>
      clampView(
        { ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y },
        size(),
        limits.current,
      ),
    );
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    gesture.current.pinchDist = undefined;
    if (pointers.current.size === 0) {
      if (gesture.current.moved) suppressClick.current = true;
      setPanning(false);
    }
  }

  // A drag that started on a seat must not pick that seat when the pointer is released.
  function onClickCapture(e: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function zoomButton(factor: number) {
    const sz = size();
    setView((v) =>
      zoomAround(v, factor, sz.w / 2, sz.h / 2, sz, limits.current),
    );
  }

  const zoomed = view.s > range.min + 0.001;
  const buttonClass =
    "flex size-11 items-center justify-center rounded-full bg-panel text-xl shadow-lg transition hover:bg-panel-active disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={viewport}
        role="region"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        // No overflow clipping here: zoomed in, the room floats behind the header and is only cut off at the
        // window edge (the page itself clips). Overlays above it need `relative z-10`.
        className={`absolute inset-0 touch-none select-none ${
          panning ? "cursor-grabbing" : zoomed ? "cursor-grab" : ""
        }`}
      >
        <div
          className="absolute top-0 left-0 flex items-center justify-center will-change-transform"
          style={{
            containerType: "size",
            width: `${view.s * 100}%`,
            height: `${view.s * 100}%`,
            transform: `translate3d(${view.x}px, ${view.y}px, 0)`,
          }}
        >
          <div
            className="relative"
            style={{
              aspectRatio: String(ratio),
              width: `min(100cqw, 100cqh * ${ratio})`,
            }}
          >
            {children}
          </div>
        </div>
      </div>

      <div className="absolute right-2 bottom-2 z-10 flex flex-col gap-2">
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={view.s >= range.max - 0.001}
          onClick={() => zoomButton(BUTTON_STEP)}
          className={buttonClass}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={!zoomed}
          onClick={() => zoomButton(1 / BUTTON_STEP)}
          className={buttonClass}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Show the whole room"
          title="Show the whole room"
          disabled={!zoomed}
          onClick={() =>
            setView(clampView({ s: 0, x: 0, y: 0 }, size(), limits.current))
          }
          className={`${buttonClass} text-base`}
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
