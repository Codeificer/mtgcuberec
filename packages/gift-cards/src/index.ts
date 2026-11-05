export const GIFT_CARD_PRODUCT_HANDLE = "tcgrec-digital-gift-card";
export const GIFT_CARD_AMOUNTS = [25, 50, 100] as const;

export type GiftCardDeliveryMethod = "EMAIL" | "PRINT";

export type GiftCardPurchase = {
  variantId: string;
  deliveryMethod: GiftCardDeliveryMethod;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string | null;
};

export type GiftCardView = {
  id: string;
  amount: number;
  balance: number;
  currency: string;
  code: string;
  accessToken: string;
  deliveryMethod: GiftCardDeliveryMethod;
  recipientName: string;
  recipientEmail: string | null;
  senderName: string;
  message: string | null;
  status: "ACTIVE" | "REDEEMED" | "VOID";
  activatedAt: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const variantPattern = /^variant_[A-Za-z0-9]{10,64}$/;
const codePattern = /^TCGR-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
}

export function normalizeGiftCardCode(value: unknown): string {
  const compact = cleanText(value, 40)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (compact.length !== 16 || !compact.startsWith("TCGR")) return "";
  return `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8, 12)}-${compact.slice(12, 16)}`;
}

export function isGiftCardCode(value: unknown): value is string {
  return codePattern.test(normalizeGiftCardCode(value));
}

export function parseGiftCardPurchase(
  value: unknown,
):
  | { ok: true; data: GiftCardPurchase }
  | { ok: false; field?: string; error: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "Enter the gift card details." };
  }
  const input = value as Record<string, unknown>;
  const variantId = cleanText(input.variantId, 80);
  const deliveryMethod = cleanText(input.deliveryMethod, 10).toUpperCase();
  const recipientName = cleanText(input.recipientName, 80);
  const recipientEmail = cleanText(input.recipientEmail, 254).toLowerCase();
  const senderName = cleanText(input.senderName, 80);
  const message = cleanText(input.message, 400);

  if (!variantPattern.test(variantId))
    return {
      ok: false,
      field: "variantId",
      error: "Choose a gift card amount.",
    };
  if (deliveryMethod !== "EMAIL" && deliveryMethod !== "PRINT") {
    return {
      ok: false,
      field: "deliveryMethod",
      error: "Choose email or print delivery.",
    };
  }
  if (!recipientName)
    return {
      ok: false,
      field: "recipientName",
      error: "Enter the recipient's name.",
    };
  if (deliveryMethod === "EMAIL" && !emailPattern.test(recipientEmail)) {
    return {
      ok: false,
      field: "recipientEmail",
      error: "Enter a valid recipient email address.",
    };
  }
  if (!senderName)
    return {
      ok: false,
      field: "senderName",
      error: "Enter who the gift is from.",
    };

  return {
    ok: true,
    data: {
      variantId,
      deliveryMethod,
      recipientName,
      recipientEmail: deliveryMethod === "EMAIL" ? recipientEmail : null,
      senderName,
      message: message || null,
    },
  };
}

export function giftCardLineMetadata(
  purchase: GiftCardPurchase,
): Record<string, string> {
  return {
    gift_card_delivery_method: purchase.deliveryMethod,
    gift_card_recipient_name: purchase.recipientName,
    gift_card_recipient_email: purchase.recipientEmail ?? "",
    gift_card_sender_name: purchase.senderName,
    gift_card_message: purchase.message ?? "",
  };
}

export function purchaseFromLineMetadata(
  metadata: unknown,
): Omit<GiftCardPurchase, "variantId"> | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata))
    return null;
  const value = metadata as Record<string, unknown>;
  const deliveryMethod = cleanText(
    value.gift_card_delivery_method,
    10,
  ).toUpperCase();
  const recipientName = cleanText(value.gift_card_recipient_name, 80);
  const recipientEmail = cleanText(
    value.gift_card_recipient_email,
    254,
  ).toLowerCase();
  const senderName = cleanText(value.gift_card_sender_name, 80);
  const message = cleanText(value.gift_card_message, 400);
  if (
    (deliveryMethod !== "EMAIL" && deliveryMethod !== "PRINT") ||
    !recipientName ||
    !senderName
  )
    return null;
  if (deliveryMethod === "EMAIL" && !emailPattern.test(recipientEmail))
    return null;
  return {
    deliveryMethod,
    recipientName,
    recipientEmail: deliveryMethod === "EMAIL" ? recipientEmail : null,
    senderName,
    message: message || null,
  };
}
