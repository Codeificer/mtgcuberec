import { z } from "zod";

export const feedbackSiteSchema = z.enum(["MTGCUBEREC", "TCGREC"]);
export type FeedbackSite = z.infer<typeof feedbackSiteSchema>;

export const feedbackMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(5_000),
});
export type FeedbackMessage = z.infer<typeof feedbackMessageSchema>;

export const feedbackSessionEventSchema = z.object({
  type: z.string().max(40),
  path: z.string().max(1_024),
  detail: z.string().max(2_000).optional(),
  timestamp: z.string().max(100),
});

export const feedbackSessionSnapshotSchema = z
  .object({
    sessionId: z.string().max(200).optional(),
    startedAt: z.string().max(100).optional(),
    events: z.array(feedbackSessionEventSchema).max(50).default([]),
    userAgent: z.string().max(1_000).optional(),
    viewport: z.string().max(100).optional(),
    locale: z.string().max(100).optional(),
    timezone: z.string().max(200).optional(),
    referrer: z.string().max(2_048).optional(),
  })
  .passthrough();

export type FeedbackSessionSnapshot = z.infer<
  typeof feedbackSessionSnapshotSchema
>;

const optionalText = (max: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().max(max).optional(),
  );

const optionalNullableText = (max: number) =>
  z.preprocess(
    (value) => (value === null || value === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const optionalEmail = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  z.string().trim().email("Enter a valid email address.").max(254).optional(),
);

export const bugReportInputSchema = z
  .object({
    title: z.string().trim().min(3, "Add a short summary.").max(160),
    description: z
      .string()
      .trim()
      .min(10, "Tell us a little more about what happened.")
      .max(5_000),
    sourceSite: feedbackSiteSchema.default("MTGCUBEREC"),
    url: optionalNullableText(2_048),
    pathname: optionalNullableText(1_024),
    sessionSnapshot: feedbackSessionSnapshotSchema.optional(),
    contactMethod: z.enum(["email", "sms"]).nullish(),
    contactEmail: optionalEmail,
    contactPhone: optionalNullableText(40),
  })
  .superRefine((value, context) => {
    if (value.contactMethod === "email" && !value.contactEmail) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contactEmail"],
        message: "Enter an email address for follow-up.",
      });
    }
    if (value.contactMethod === "sms" && !value.contactPhone) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contactPhone"],
        message: "Enter a phone number for follow-up.",
      });
    }
  });

export type BugReportInput = z.infer<typeof bugReportInputSchema>;

export const featureRequestInputSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(10, "Tell us a little more about your idea.")
    .max(5_000),
  messages: z.array(feedbackMessageSchema).min(1).max(50),
  sourceSite: feedbackSiteSchema.default("MTGCUBEREC"),
  name: optionalText(100),
  email: optionalEmail,
});

export type FeatureRequestInput = z.infer<typeof featureRequestInputSchema>;

export const feedbackSubmissionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("bug"), payload: bugReportInputSchema }),
  z.object({ kind: z.literal("feature"), payload: featureRequestInputSchema }),
]);

export type FeedbackSubmission = z.infer<typeof feedbackSubmissionSchema>;

export function firstFeedbackValidationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the feedback form and try again.";
}
