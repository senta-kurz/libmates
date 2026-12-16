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

/** Keep the zoom within limits and the scaled content covering the whole viewport (no empty edges). */
function clampView(v: View, size: Size): View {
  const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.s));
  return {
    s,
    x: Math.min(0, Math.max(size.w * (1 - s), v.x)),
    y: Math.min(0, Math.max(size.h * (1 - s), v.y)),
  };
}

/** Zoom by `factor` around the viewport point (qx, qy), so the spot under the cursor stays put. */
function zoomAround(
  v: View,
  factor: number,
  qx: number,
  qy: number,
  size: Size,
): View {
  const s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.s * factor));
  const k = s / v.s;
  return clampView({ s, x: qx - (qx - v.x) * k, y: qy - (qy - v.y) * k }, size);
}

/**
 * Fills the space it gets and shows `children` (a stage with the given aspect ratio) fitted inside.
 * The page itself never scrolls (it must be `overflow-hidden`; the zoomed stage spills over to the window edge):
 * mouse wheel / trackpad pinch / two-finger pinch zoom (1×–2.5×), dragging pans
 * while zoomed, and the +/−/fit buttons do the same for keyboard users. Zooming resizes the stage (layout), so
 * the SVG artwork is drawn sharp at every zoom level instead of a scaled-up bitmap; panning only changes
 * `transform`, so moving the stage never repaints it (no Safari trails).
 */
export function ZoomableStage({
  ratio,
  label,
  children,
}: {
  ratio: number;
  label: string;
  children: ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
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
        zoomAround(v, factor, e.clientX - r.left, e.clientY - r.top, {
          w: r.width,
          h: r.height,
        }),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Window resized: keep the view valid.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setView((v) => clampView(v, size())),
    );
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
          const zoomed = zoomAround(v, factor, mid.x, mid.y, size());
          return clampView(
            { ...zoomed, x: zoomed.x + dx, y: zoomed.y + dy },
            size(),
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
    setView((v) => zoomAround(v, factor, sz.w / 2, sz.h / 2, sz));
  }

  const zoomed = view.s > MIN_ZOOM + 0.001;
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
          disabled={view.s >= MAX_ZOOM}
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
          onClick={() => setView({ s: 1, x: 0, y: 0 })}
          className={`${buttonClass} text-base`}
        >
          ⤢
        </button>
      </div>
    </div>
  );
}
