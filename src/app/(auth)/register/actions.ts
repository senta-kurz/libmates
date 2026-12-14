"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { registerSchema, type FieldErrors } from "@/lib/validation";

export type RegisterState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: FieldErrors }
  | { status: "success"; email: string };

export async function registerUser(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { email, password, displayName, dateOfBirth, timeZone } = parsed.data;

  try {
    // Friends search by name case-insensitively, so "Mia" and "mia" must not both exist.
    const nameTaken = await db.user.findFirst({
      where: { displayName: { equals: displayName, mode: "insensitive" } },
      select: { id: true },
    });
    if (nameTaken) {
      return { status: "error", fieldErrors: { displayName: ["This name is already taken."] } };
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await db.user.create({
      data: {
        email,
        passwordHash,
        displayName,
        dateOfBirth: new Date(`${dateOfBirth}T00:00:00Z`),
        timeZone: timeZone || undefined,
        consentedAt: new Date(),
        streak: { create: {} },
      },
    });
    return { status: "success", email };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // With the pg driver adapter the column is in meta.driverAdapterError, not meta.target.
      const details = JSON.stringify(error.meta ?? {});
      return details.includes("display_name")
        ? { status: "error", fieldErrors: { displayName: ["This name is already taken."] } }
        : { status: "error", fieldErrors: { email: ["An account with this email already exists."] } };
    }
    console.error("Registration failed:", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
