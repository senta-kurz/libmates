import { z } from "zod";

/** Desk items the user can move. Their saved state lives in users.desk_layout. */
export const MOVABLE_DESK_ITEMS = ["laptop", "lamp"] as const;
export type MovableDeskItem = (typeof MOVABLE_DESK_ITEMS)[number];

/** Item centre in % of the table top. */
export type DeskPosition = { left: number; top: number };

/** Saved state of one item: position and, for switchable items, on/off. Missing fields use the defaults. */
export const deskItemStateSchema = z.object({
  left: z.number().finite().min(0).max(100).optional(),
  top: z.number().finite().min(0).max(100).optional(),
  on: z.boolean().optional(),
});
export type DeskItemState = z.infer<typeof deskItemStateSchema>;
export type DeskLayout = Partial<Record<MovableDeskItem, DeskItemState>>;

const deskLayoutSchema = z.partialRecord(z.enum(MOVABLE_DESK_ITEMS), deskItemStateSchema);

/** Read the stored JSON defensively: anything unexpected falls back to the default layout. */
export function parseDeskLayout(value: unknown): DeskLayout {
  const parsed = deskLayoutSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : {};
}
