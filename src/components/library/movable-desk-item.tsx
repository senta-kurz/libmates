"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import { saveDeskItemPosition } from "@/app/actions/desk";
import type { DeskPosition, MovableDeskItem } from "@/lib/desk";

type Props = {
  item: MovableDeskItem;
  label: string;
  src: string;
  w: number;
  h: number;
  /** Width in % of the table top. */
  width: number;
  initial: DeskPosition;
};

const KEY_STEP = 2;
const KEY_STEP_FAST = 8;
const SAVE_DELAY_MS = 600;

/**
 * A desk item the user can drag around the table top (mouse, touch) or move with the arrow keys.
 * Its centre always stays on the table top; the position is saved per user.
 */
export function MovableDeskItem({ item, label, src, w, h, width, initial }: Props) {
  const [pos, setPos] = useState(initial);
  const [dragging, setDragging] = useState(false);
  /** While dragging, the item moves by this pixel offset via `transform` only; left/top are set on drop. */
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; areaW: number; areaH: number; next: DeskPosition } | null>(null);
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

  function save(next: DeskPosition, delay = 0) {
    window.clearTimeout(saveTimer.current);
    const round = (n: number) => Math.round(n * 10) / 10;
    saveTimer.current = window.setTimeout(() => {
      void saveDeskItemPosition(item, { left: round(next.left), top: round(next.top) });
    }, delay);
  }

  // Safari leaves smeared trails when an element is moved through left/top. During a drag only `transform`
  // changes (the compositor moves the finished layer, nothing is repainted); the real position is set on drop.
  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const area = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!area) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, areaW: area.width, areaH: area.height, next: pos };
    setDragging(true);
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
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
    setDragging(false);
    setOffset({ x: 0, y: 0 });
    setPos(d.next);
    save(d.next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? KEY_STEP_FAST : KEY_STEP;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!delta) return;
    e.preventDefault();
    const next = clamp({ left: pos.left + delta[0], top: pos.top + delta[1] });
    setPos(next);
    save(next, SAVE_DELAY_MS);
  }

  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${label}: drag or use the arrow keys to move it`}
      title={`Drag to move the ${label.toLowerCase()}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      // No CSS filter (e.g. drop-shadow) here: browsers leave smeared trails of it behind while the item moves.
      className={`absolute touch-none rounded-lg select-none will-change-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-accent ${
        dragging ? "z-10 cursor-grabbing" : "cursor-grab"
      }`}
      // `transform`, not Tailwind's translate: reduced motion resets `translate` globally (globals.css).
      style={{
        left: `${pos.left}%`,
        top: `${pos.top}%`,
        width: `${width}%`,
        transform: `translate3d(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px), 0)${dragging ? " scale(1.04)" : ""}`,
      }}
    >
      <Image src={src} alt="" width={w} height={h} preload draggable={false} className="pointer-events-none h-auto w-full" />
    </button>
  );
}
