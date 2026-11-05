type BuyerMetadata = {
  accountAgeDays?: number;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  banned?: boolean;
  abuseFlagged?: boolean;
};

export type MarketplaceRiskInput = {
  category: string;
  message: string;
  orderTotalMinor: number;
  minutesFromPurchase: number;
  buyerOrderCount: number;
  buyerCaseCount: number;
  buyerRefundedOrderCount: number;
  sellerStatus: string;
  sellerAgeDays: number;
  sellerOrderCount: number;
  sellerCaseCount: number;
  sellerDisputedOrderCount: number;
  sellerRatingAverage: number;
  sellerRatingCount: number;
  buyerMetadata?: BuyerMetadata;
};

export type MarketplaceRiskResult = {
  score: number;
  level: "LOW" | "REVIEW" | "HIGH";
  signals: Array<{
    code: string;
    label: string;
    weight: number;
    subject: "BUYER" | "SELLER" | "ORDER";
  }>;
  summary: string;
  engine: string;
};

const suspiciousLanguage =
  /\b(gift\s*card|crypto|wire\s+transfer|whatsapp|telegram|off[- ]platform|friends\s+and\s+family|chargeback)\b/i;

function ratio(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0;
}

export function scoreMarketplaceRisk(
  input: MarketplaceRiskInput,
): MarketplaceRiskResult {
  const signals: MarketplaceRiskResult["signals"] = [];
  const add = (
    code: string,
    label: string,
    weight: number,
    subject: "BUYER" | "SELLER" | "ORDER",
  ) => signals.push({ code, label, weight, subject });

  if (input.buyerMetadata?.banned)
    add(
      "buyer_banned",
      "Buyer account currently has a platform ban",
      70,
      "BUYER",
    );
  if (input.buyerMetadata?.abuseFlagged)
    add(
      "buyer_abuse_flag",
      "Buyer account has a prior abuse-review flag",
      35,
      "BUYER",
    );
  if (
    input.buyerMetadata?.accountAgeDays !== undefined &&
    input.buyerMetadata.accountAgeDays < 7
  )
    add(
      "buyer_new_account",
      "Buyer account is less than seven days old",
      15,
      "BUYER",
    );
  if (
    input.buyerMetadata &&
    !input.buyerMetadata.emailVerified &&
    !input.buyerMetadata.phoneVerified
  )
    add(
      "buyer_unverified",
      "Buyer has no verified contact method",
      20,
      "BUYER",
    );
  if (
    input.buyerCaseCount >= 2 &&
    ratio(input.buyerCaseCount, Math.max(input.buyerOrderCount, 1)) >= 0.5
  )
    add(
      "buyer_case_rate",
      "Buyer has opened cases on at least half of marketplace orders",
      25,
      "BUYER",
    );
  if (
    input.buyerRefundedOrderCount >= 2 &&
    ratio(input.buyerRefundedOrderCount, Math.max(input.buyerOrderCount, 1)) >=
      0.4
  )
    add(
      "buyer_refund_rate",
      "Buyer has an elevated refund history",
      20,
      "BUYER",
    );

  if (input.sellerStatus !== "ACTIVE")
    add(
      "seller_not_active",
      `Seller status is ${input.sellerStatus.toLowerCase()}`,
      30,
      "SELLER",
    );
  if (input.sellerAgeDays < 14)
    add(
      "seller_new",
      "Seller profile is less than fourteen days old",
      10,
      "SELLER",
    );
  if (
    input.sellerCaseCount >= 2 &&
    ratio(input.sellerCaseCount, Math.max(input.sellerOrderCount, 1)) >= 0.25
  )
    add("seller_case_rate", "Seller has an elevated case rate", 25, "SELLER");
  if (
    input.sellerDisputedOrderCount >= 2 &&
    ratio(
      input.sellerDisputedOrderCount,
      Math.max(input.sellerOrderCount, 1),
    ) >= 0.2
  )
    add(
      "seller_dispute_rate",
      "Seller has an elevated disputed-order rate",
      25,
      "SELLER",
    );
  if (input.sellerRatingCount >= 3 && input.sellerRatingAverage < 3.5)
    add(
      "seller_low_rating",
      "Seller rating is below 3.5 after multiple reviews",
      20,
      "SELLER",
    );

  if (input.orderTotalMinor >= 50_000)
    add("high_value_order", "Order value is at least $500", 10, "ORDER");
  if (input.minutesFromPurchase < 10)
    add(
      "rapid_case",
      "Case was opened within ten minutes of purchase",
      8,
      "ORDER",
    );
  if (input.category === "PAYMENT_OR_SCAM_CONCERN")
    add(
      "scam_category",
      "Participant selected payment or scam concern",
      15,
      "ORDER",
    );
  if (suspiciousLanguage.test(input.message))
    add(
      "off_platform_language",
      "Case text contains an off-platform payment or contact indicator",
      25,
      "ORDER",
    );

  const score = Math.min(
    100,
    signals.reduce((sum, signal) => sum + signal.weight, 0),
  );
  const level = score >= 60 ? "HIGH" : score >= 30 ? "REVIEW" : "LOW";
  const summary = signals.length
    ? `${signals.length} review signal${signals.length === 1 ? "" : "s"} produced an explainable ${level.toLowerCase()} risk score. A moderator must verify the evidence before taking action.`
    : "No elevated indicators were found in the available marketplace metadata. This does not guarantee that the transaction is safe.";
  return { score, level, signals, summary, engine: "RULES_V1" };
}

function responseText(payload: any): string | null {
  if (typeof payload?.output_text === "string") return payload.output_text;
  for (const item of Array.isArray(payload?.output) ? payload.output : []) {
    for (const content of Array.isArray(item?.content) ? item.content : []) {
      if (content?.type === "output_text" && typeof content.text === "string")
        return content.text;
    }
  }
  return null;
}

/** Adds a model-written reviewer summary without changing the deterministic score. */
export async function addAiRiskSummary(
  input: MarketplaceRiskInput,
  result: MarketplaceRiskResult,
): Promise<MarketplaceRiskResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return result;
  const model = process.env.MARKETPLACE_RISK_MODEL ?? "gpt-5.6-terra";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        reasoning: { effort: "low" },
        input: [
          {
            role: "developer",
            content:
              "You assist marketplace fraud reviewers. Summarize only the supplied pseudonymous aggregate metadata. Do not infer protected traits, decide guilt, recommend automatic enforcement, or claim that a person is a scammer. Return JSON matching the schema.",
          },
          {
            role: "user",
            content: JSON.stringify({
              deterministicScore: result.score,
              deterministicLevel: result.level,
              signals: result.signals,
              context: {
                category: input.category,
                orderTotalMinor: input.orderTotalMinor,
                minutesFromPurchase: Math.round(input.minutesFromPurchase),
                buyerOrderCount: input.buyerOrderCount,
                buyerCaseCount: input.buyerCaseCount,
                sellerStatus: input.sellerStatus,
                sellerAgeDays: Math.round(input.sellerAgeDays),
                sellerOrderCount: input.sellerOrderCount,
                sellerCaseCount: input.sellerCaseCount,
                sellerRatingAverage: input.sellerRatingAverage,
                sellerRatingCount: input.sellerRatingCount,
              },
            }),
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "marketplace_risk_summary",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["summary", "reviewFocus"],
              properties: {
                summary: { type: "string" },
                reviewFocus: { type: "array", items: { type: "string" } },
              },
            },
          },
        },
      }),
    });
    if (!response.ok) return result;
    const payload = await response.json();
    const text = responseText(payload);
    if (!text) return result;
    const parsed = JSON.parse(text) as {
      summary?: unknown;
      reviewFocus?: unknown;
    };
    if (
      typeof parsed.summary !== "string" ||
      !Array.isArray(parsed.reviewFocus)
    )
      return result;
    const focus = parsed.reviewFocus
      .filter((item): item is string => typeof item === "string")
      .slice(0, 4);
    return {
      ...result,
      summary: `${parsed.summary.slice(0, 1000)}${focus.length ? ` Review: ${focus.join("; ").slice(0, 700)}.` : ""}`,
      engine: `OPENAI_RESPONSES:${model}+RULES_V1`,
    };
  } catch {
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
