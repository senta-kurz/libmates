import { z } from "zod";

export const MIN_AGE = 16; // SPECS.md §7: under-16s are rejected (no parental consent flow)

/** Age in full years on `today`, from an ISO date string (YYYY-MM-DD). */
export function ageOn(dateOfBirth: string, today = new Date()): number {
  const [y, m, d] = dateOfBirth.split("-").map(Number);
  let age = today.getFullYear() - y;
  const hadBirthday =
    today.getMonth() + 1 > m ||
    (today.getMonth() + 1 === m && today.getDate() >= d);
  if (!hadBirthday) age -= 1;
  return age;
}

// Trim + lowercase first, then check the format (z.email().trim() would validate before trimming).
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Please enter a valid email."));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Please enter your password."),
});

const displayNameField = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(20, "Use at most 20 characters.")
  .regex(/^[a-zA-Z0-9_.-]+$/, "Only letters, numbers, _ . and - are allowed.");

/** Settings: rename. */
export const displayNameSchema = z.object({ displayName: displayNameField });

/** Settings: delete the account (password again + explicit confirmation). */
export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Please enter your password."),
  confirm: z.literal(
    "on",
    "Please confirm that you want to delete your account.",
  ),
});

export const registerSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Use at most 72 characters."), // bcrypt limit
  displayName: displayNameField,
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please enter your date of birth.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Please enter a valid date.")
    .refine((v) => ageOn(v) <= 120, "Please enter a valid date.")
    .refine(
      (v) => ageOn(v) >= MIN_AGE,
      `LibMates is for people aged ${MIN_AGE} and over.`,
    ),
  consent: z.literal("on", "Please accept the privacy policy and terms."),
  timeZone: z.string().max(64).optional(),
});

export type FieldErrors = Partial<Record<string, string[]>>;
