"use server";

import { revalidatePath } from "next/cache";
import { getUserId } from "@/lib/auth";
import {
  getQuests,
  joinQuest as join,
  takeQuestRewards,
  type QuestView,
} from "@/lib/quests";

/** The quest list, polled by the quest panels (SPECS.md §5.4: progress updates live). */
export async function fetchQuests(): Promise<QuestView[]> {
  const userId = await getUserId();
  if (!userId) return [];
  return getQuests(userId);
}

/** Join a quest; returns the updated list. */
export async function joinQuest(questId: string): Promise<QuestView[]> {
  const userId = await getUserId();
  if (!userId) return [];
  await join(userId, questId);
  revalidatePath("/");
  return getQuests(userId);
}

/** New quest rewards for the toast ("Quest complete … +20 coins"). */
export async function pollQuestRewards(): Promise<
  { id: string; message: string }[]
> {
  const userId = await getUserId();
  if (!userId) return [];
  return takeQuestRewards(userId);
}
