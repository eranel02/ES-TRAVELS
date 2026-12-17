import { z } from "zod";

/**
 * Shared Zod schemas for client forms and Server Actions. Error messages are
 * translation keys (namespace "validation"), resolved by the UI — never
 * hardcoded user-facing text.
 */
const email = z.string().trim().toLowerCase().max(254, "tooLong").pipe(z.email("email"));
const password = z.string().min(10, "passwordMin").max(128, "tooLong");
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "required").max(128, "tooLong"),
});

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "nameLength").max(120, "nameLength"),
  email,
  password,
});

export const forgotPasswordSchema = z.object({ email });

export const updatePasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { message: "passwordsMismatch", path: ["confirmPassword"] });

export const LOCALES = ["he", "en"] as const;
export const CURRENCIES = ["ILS", "USD", "EUR", "GBP"] as const;
export const TIMEZONES = [
  "Asia/Jerusalem",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "UTC",
] as const;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, "slug");

export const createAgencySchema = z.object({
  name: z.string().trim().min(2, "nameLength").max(120, "nameLength"),
  slug: slugSchema,
  defaultLocale: z.enum(LOCALES, "invalid"),
  defaultCurrency: z.enum(CURRENCIES, "currency"),
  timezone: z.enum(TIMEZONES, "invalid"),
});

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "color");

export const agencySettingsSchema = z.object({
  name: z.string().trim().min(2, "nameLength").max(120, "nameLength"),
  contactEmail: z
    .string()
    .trim()
    .max(254, "tooLong")
    .refine((v) => v === "" || z.email().safeParse(v).success, "email")
    .transform((v) => (v === "" ? null : v.toLowerCase())),
  contactPhone: z
    .string()
    .trim()
    .max(32, "tooLong")
    .refine((v) => v === "" || /^[+\d][\d\s()-]{6,30}$/.test(v), "phone")
    .transform((v) => (v === "" ? null : v)),
  address: optionalText(500),
  website: z
    .string()
    .trim()
    .max(300, "tooLong")
    .refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v), "url")
    .transform((v) => (v === "" ? null : v)),
  brandPrimary: hexColor,
  brandAccent: hexColor,
  defaultCurrency: z.enum(CURRENCIES, "currency"),
  timezone: z.enum(TIMEZONES, "invalid"),
  defaultLocale: z.enum(LOCALES, "invalid"),
});

export const inviteSchema = z.object({
  email,
  roleId: z.uuid("required"),
});

export type FieldErrors = Record<string, string>;

/** Flattens Zod issues into { field: translationKey }. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message in VALIDATION_KEYS ? issue.message : "invalid";
  }
  return out;
}

const VALIDATION_KEYS: Record<string, true> = {
  required: true,
  email: true,
  passwordMin: true,
  passwordsMismatch: true,
  nameLength: true,
  slug: true,
  color: true,
  currency: true,
  url: true,
  phone: true,
  tooLong: true,
  invalid: true,
};

/** Standard result type for Server Actions used with useActionState. */
export type ActionState<T = unknown> =
  | { status: "idle" }
  | { status: "success"; data?: T; message?: string }
  | { status: "error"; fieldErrors?: FieldErrors; message?: string; values?: Record<string, string> };

export const idle = { status: "idle" } as const;
