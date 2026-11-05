export type BuyerDeliveryStep = {
  label: "Order placed" | "In transit" | "Delivered";
  status: "complete" | "current" | "upcoming";
};

const stepByState: Record<string, number> = {
  PENDING: 0,
  PAID: 0,
  PROCESSING: 0,
  SHIPPED: 1,
  DELIVERED: 2,
};

export function buyerOrderProgress(state: unknown): BuyerDeliveryStep[] | null {
  const current = stepByState[String(state).toUpperCase()];
  if (current === undefined) return null;
  return (["Order placed", "In transit", "Delivered"] as const).map(
    (label, index) => ({
      label,
      status:
        index < current
          ? "complete"
          : index === current
            ? "current"
            : "upcoming",
    }),
  );
}
