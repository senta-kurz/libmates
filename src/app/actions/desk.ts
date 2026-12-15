"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { MOVABLE_DESK_ITEMS, deskItemStateSchema, parseDeskLayout } from "@/lib/desk";

const inputSchema = z.object({
  item: z.enum(MOVABLE_DESK_ITEMS),
  patch: deskItemStateSchema.refine((p) => Object.keys(p).length > 0, "Nothing to save"),
});

/**
 * Save part of a desk item's state (position and/or on/off) and keep the rest.
 * No revalidation: the client already shows the new state.
 */
export async function saveDeskItem(item: string, patch: { left?: number; top?: number; on?: boolean }): Promise<boolean> {
  const userId = await getUserId();
  if (!userId) return false;
  const parsed = inputSchema.safeParse({ item, patch });
  if (!parsed.success) return false;

  const user = await db.user.findUnique({ where: { id: userId }, select: { deskLayout: true } });
  if (!user) return false;
  const layout = parseDeskLayout(user.deskLayout);
  layout[parsed.data.item] = { ...layout[parsed.data.item], ...parsed.data.patch };
  await db.user.update({ where: { id: userId }, data: { deskLayout: layout } });
  return true;
}
