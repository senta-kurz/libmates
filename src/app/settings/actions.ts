"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  deleteAccountSchema,
  displayNameSchema,
  type FieldErrors,
} from "@/lib/validation";

export type SettingsState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; message?: string; fieldErrors?: FieldErrors };

/** Change the display name (unique, same rules as at sign-up). */
export async function updateDisplayName(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const userId = await getUserId();
  if (!userId) return { status: "error", message: "Please log in again." };
  const parsed = displayNameSchema.safeParse({
    displayName: formData.get("displayName"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  try {
    await db.user.update({
      where: { id: userId },
      data: { displayName: parsed.data.displayName },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        fieldErrors: { displayName: ["This name is already taken."] },
      };
    }
    return { status: "error", message: "Couldn't save. Please try again." };
  }
  revalidatePath("/", "layout");
  return { status: "saved" };
}

/** Day/night room art: follow the local time, or always day / night (SPECS.md §5.8). */
export async function setTheme(theme: "auto" | "day" | "night") {
  const userId = await getUserId();
  if (!userId || !["auto", "day", "night"].includes(theme)) return;
  await db.user.update({ where: { id: userId }, data: { theme } });
  revalidatePath("/", "layout");
}

/**
 * Delete the account (SPECS.md §7): removes the user with their friendships, sessions, chat messages, quests,
 * notifications and items (database cascades); coin ledger rows stay but lose their user (anonymised). Needs the
 * password again. Clears the session cookie and sends the browser to the login page.
 */
export async function deleteAccount(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const userId = await getUserId();
  if (!userId) return { status: "error", message: "Please log in again." };
  const parsed = deleteAccountSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (
    !user ||
    !(await bcrypt.compare(parsed.data.password, user.passwordHash))
  ) {
    return {
      status: "error",
      fieldErrors: { password: ["That password is not right."] },
    };
  }
  try {
    await db.user.delete({ where: { id: userId } });
  } catch {
    return { status: "error", message: "Couldn't delete. Please try again." };
  }
  const jar = await cookies();
  for (const name of [
    "next-auth.session-token",
    "__Secure-next-auth.session-token",
  ]) {
    jar.delete(name);
  }
  // The session is gone; the login page says goodbye.
  redirect("/login?deleted=1");
}
