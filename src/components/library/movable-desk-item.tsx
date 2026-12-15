"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import { saveDeskItem } from "@/app/actions/desk";
import type { DeskPosition, MovableDeskItem } from "@/lib/desk";

type Props = {
  item: MovableDeskItem;
  label: string;
  /** Artwork; for a switchable item this is the "on" picture. */
  src: string;
  w: number;
  h: number;
  /** Width in % of the table top. */
  width: number;
  initial: DeskPosition;
  /** Switchable items (the lamp): a click toggles between `src` and `srcOff`. */
  toggle?: { srcOff: string; initialOn: boolean };
};

const KEY_STEP = 2;
const KEY_STEP_FAST = 8;
const SAVE_DELAY_MS = 600;
/** Pointer moves below this many px count as a click, not a drag. */
const DRAG_THRESHOLD_PX = 4;

/**
 * A desk item the user can drag around the table top (mouse, touch) or move with the arrow keys.
 * Switchable items also toggle on click / Enter / Space. Position and on/off state are saved per user.
 */
export function MovableDeskItem({ item, label, src, w, h, width, initial, toggle }: Props) {
  const [pos, setPos] = useState(initial);
  const [on, setOn] = useState(toggle?.initialOn ?? true);
  const [dragging, setDragging] = useState(false);
  /** While dragging, the item moves by this pixel offset via `transform` only; left/top are set on drop. */
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; areaW: number; areaH: number; next: DeskPosition; moved: boolean } | null>(
    null,
  );
  /** Set when a drag just ended, so the click event that follows it doesn't toggle the item. */
  const suppressClick = useRef(false);
  const saveTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  /** Keep the whole item on the table top. */
  function clamp(next: DeskPosition): DeskPosition {
    const el = ref.current;
    const area = el?.parentElement?.getBoundingClientRect();
    const halfW = width / 2;
    const halfH = el && area ? (el.getBoundingClientRect().height / area.height) * 50 : 10;
    return {
      left: Math.min(100 - halfW, Math.max(halfW, next.left)),
      top: Math.min(100 - halfH, Math.max(halfH, next.top)),
    };
  }

  function savePosition(next: DeskPosition, delay = 0) {
    window.clearTimeout(saveTimer.current);
    const round = (n: number) => Math.round(n * 10) / 10;
    saveTimer.current = window.setTimeout(() => {
      void saveDeskItem(item, { left: round(next.left), top: round(next.top) });
    }, delay);
  }

  // Safari leaves smeared trails when an element is moved through left/top. During a drag only `transform`
  // changes (the compositor moves the finished layer, nothing is repainted); the real position is set on drop.
  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const area = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!area) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, areaW: area.width, areaH: area.height, next: pos, moved: false };
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      setDragging(true);
    }
    d.next = clamp({
      left: pos.left + ((e.clientX - d.x) / d.areaW) * 100,
      top: pos.top + ((e.clientY - d.y) / d.areaH) * 100,
    });
    setOffset({ x: ((d.next.left - pos.left) / 100) * d.areaW, y: ((d.next.top - pos.top) / 100) * d.areaH });
  }

  function onPointerUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.moved) return; // a click: handled by onClick
    suppressClick.current = true;
    setDragging(false);
    setOffset({ x: 0, y: 0 });
    setPos(d.next);
    savePosition(d.next);
  }

  /** Click, Enter or Space: switch the item (if it can be switched). */
  function onClick() {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (!toggle) return;
    const next = !on;
    setOn(next);
    void saveDeskItem(item, { on: next });
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? KEY_STEP_FAST : KEY_STEP;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!delta) return;
    e.preventDefault();
    const next = clamp({ left: pos.left + delta[0], top: pos.top + delta[1] });
    setPos(next);
    savePosition(next, SAVE_DELAY_MS);
  }

  const name = label.toLowerCase();

  return (
    <button
      ref={ref}
      type="button"
      aria-label={
        toggle
          ? `${label}: click to switch it ${on ? "off" : "on"}, drag or use the arrow keys to move it`
          : `${label}: drag or use the arrow keys to move it`
      }
      aria-pressed={toggle ? on : undefined}
      title={toggle ? `Click to switch the ${name} ${on ? "off" : "on"}, drag to move it` : `Drag to move the ${name}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
      onKeyDown={onKeyDown}
      // No CSS filter (e.g. drop-shadow) here: browsers leave smeared trails of it behind while the item moves.
      className={`absolute touch-none rounded-lg select-none will-change-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-accent ${
        dragging ? "z-10 cursor-grabbing" : toggle ? "cursor-pointer" : "cursor-grab"
      }`}
      // `transform`, not Tailwind's translate: reduced motion resets `translate` globally (globals.css).
      style={{
        left: `${pos.left}%`,
        top: `${pos.top}%`,
        width: `${width}%`,
        transform: `translate3d(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px), 0)${dragging ? " scale(1.04)" : ""}`,
      }}
    >
      {toggle && (
        // Warm light on the table while the lamp is on (a gradient, no filter: see above).
        <span
          aria-hidden
          className={`pointer-events-none absolute top-[38%] left-1/2 size-[260%] rounded-full bg-[radial-gradient(circle,rgb(255_244_170/0.55),rgb(255_226_130/0.25)_35%,transparent_68%)] transition-opacity duration-300 ${
            on ? "opacity-100" : "opacity-0"
          }`}
          style={{ transform: "translate(-50%, -50%)" }}
        />
      )}
      {/* Both pictures stay mounted so switching never waits for a download. */}
      <Image
        src={src}
        alt=""
        width={w}
        height={h}
        preload
        draggable={false}
        className={`pointer-events-none relative h-auto w-full ${toggle && !on ? "invisible" : ""}`}
      />
      {toggle && (
        <Image
          src={toggle.srcOff}
          alt=""
          width={w}
          height={h}
          draggable={false}
          className={`pointer-events-none absolute inset-0 h-auto w-full ${on ? "invisible" : ""}`}
        />
      )}
    </button>
  );
}
