import { z } from "zod";

/** Desk items the user can move. Their saved positions live in users.desk_layout. */
export const MOVABLE_DESK_ITEMS = ["laptop", "lamp"] as const;
export type MovableDeskItem = (typeof MOVABLE_DESK_ITEMS)[number];

/** Item centre in % of the table top. */
export type DeskPosition = { left: number; top: number };
export type DeskLayout = Partial<Record<MovableDeskItem, DeskPosition>>;

export const deskPositionSchema = z.object({
  left: z.number().finite().min(0).max(100),
  top: z.number().finite().min(0).max(100),
});

const deskLayoutSchema = z.partialRecord(z.enum(MOVABLE_DESK_ITEMS), deskPositionSchema);

/** Read the stored JSON defensively: anything unexpected falls back to the default layout. */
export function parseDeskLayout(value: unknown): DeskLayout {
  const parsed = deskLayoutSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : {};
}
