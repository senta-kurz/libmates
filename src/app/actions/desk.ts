"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/auth";
import { MOVABLE_DESK_ITEMS, deskPositionSchema, parseDeskLayout } from "@/lib/desk";

const inputSchema = z.object({ item: z.enum(MOVABLE_DESK_ITEMS), position: deskPositionSchema });

/** Save where the user put a desk item. No revalidation: the client already shows the new position. */
export async function saveDeskItemPosition(item: string, position: { left: number; top: number }): Promise<boolean> {
  const userId = await getUserId();
  if (!userId) return false;
  const parsed = inputSchema.safeParse({ item, position });
  if (!parsed.success) return false;

  const user = await db.user.findUnique({ where: { id: userId }, select: { deskLayout: true } });
  if (!user) return false;
  const layout = { ...parseDeskLayout(user.deskLayout), [parsed.data.item]: parsed.data.position };
  await db.user.update({ where: { id: userId }, data: { deskLayout: layout } });
  return true;
}
