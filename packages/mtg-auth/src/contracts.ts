import { z } from "zod";
import { normalizeLocalPath, routeWithReturnPath } from "@repo/web-utils";

export const otpChannelSchema = z.enum(["email", "phone"]);
export type OtpChannel = z.infer<typeof otpChannelSchema>;

const emailSchema = z.string().trim().email("Enter a valid email address.");
const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .pipe(
    z
      .string()
      .regex(
        /^\+?[1-9]\d{6,14}$/,
        "Enter a valid phone number, including the country code.",
      ),
  );

const normalizedEmailSchema = emailSchema.transform((value) =>
  value.toLowerCase(),
);
const codeSchema = z
  .string()
  .trim()
  .regex(/^\d{4,8}$/, "Enter the numeric code that was sent to you.");

export const otpSendRequestSchema = z.discriminatedUnion("channel", [
  z.object({ identifier: normalizedEmailSchema, channel: z.literal("email") }),
  z.object({ identifier: phoneSchema, channel: z.literal("phone") }),
]);

export const otpVerifyRequestSchema = z.discriminatedUnion("channel", [
  z.object({
    identifier: normalizedEmailSchema,
    channel: z.literal("email"),
    code: codeSchema,
  }),
  z.object({
    identifier: phoneSchema,
    channel: z.literal("phone"),
    code: codeSchema,
  }),
]);

export type OtpSendRequest = z.infer<typeof otpSendRequestSchema>;
export type OtpVerifyRequest = z.infer<typeof otpVerifyRequestSchema>;

export interface AuthSessionUser {
  id?: string;
  role?: string;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  image?: string | null;
}

export interface AuthSession {
  user?: AuthSessionUser | null;
  expires?: string;
}

export const passkeyOptionsRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("register"),
    deviceName: z.string().trim().min(1).max(80),
  }),
  z.object({
    mode: z.literal("authenticate"),
    identifier: normalizedEmailSchema,
  }),
]);
export const passkeyVerifyRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("register"),
    deviceName: z.string().trim().min(1).max(80),
    response: z.record(z.unknown()),
  }),
  z.object({
    mode: z.literal("authenticate"),
    response: z.record(z.unknown()),
  }),
]);
export type PasskeyOptionsRequest = z.infer<typeof passkeyOptionsRequestSchema>;
export type PasskeyVerifyRequest = z.infer<typeof passkeyVerifyRequestSchema>;

export function firstValidationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid authentication request.";
}

export function normalizeReturnPath(value?: string | string[]): string {
  return normalizeLocalPath(value);
}

export function resolvePostAuthRedirect(options: {
  callbackUrl?: string | null;
  currentOrigin: string;
  allowedOrigins?: Array<string | null | undefined>;
  fallback?: string;
}): string {
  const fallback = options.fallback ?? "/";
  const callbackUrl = options.callbackUrl;
  if (!callbackUrl) return fallback;
  if (callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")) {
    return normalizeLocalPath(callbackUrl, fallback);
  }
  try {
    const destination = new URL(callbackUrl);
    const allowed = new Set(
      [options.currentOrigin, ...(options.allowedOrigins ?? [])]
        .filter((value): value is string => Boolean(value))
        .map((value) => new URL(value).origin),
    );
    if (
      ["http:", "https:"].includes(destination.protocol) &&
      allowed.has(destination.origin)
    ) {
      return destination.toString();
    }
  } catch {
    // Invalid or untrusted callback URLs use the configured fallback.
  }
  return fallback;
}

export function authRouteWithCallback(
  path: string,
  callbackUrl?: string | null,
): string {
  return routeWithReturnPath(path, "callbackUrl", callbackUrl);
}
