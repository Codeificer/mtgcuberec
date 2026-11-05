import {
  canLeaveSellerFeedback,
  sellerOrderStateSchema,
} from "@repo/marketplace-contracts";

export type SellerFeedbackStatus =
  | "available"
  | "published"
  | "waiting"
  | "unavailable";

export function sellerFeedbackStatus(
  state: unknown,
  hasFeedback: boolean,
): SellerFeedbackStatus {
  if (hasFeedback) return "published";
  const parsed = sellerOrderStateSchema.safeParse(state);
  if (!parsed.success) return "unavailable";
  if (canLeaveSellerFeedback(parsed.data, false)) return "available";
  if (["PENDING", "PAID", "PROCESSING"].includes(parsed.data)) return "waiting";
  return "unavailable";
}
