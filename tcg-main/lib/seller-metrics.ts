export type SellerMetricInput = {
  inventory: Array<Record<string, any>>;
  offers: Array<Record<string, any>>;
  orders: Array<Record<string, any>>;
};

const payableStates = new Set(["PAID", "PROCESSING", "SHIPPED", "DELIVERED"]);

export function summarizeSellerActivity({ inventory, offers, orders }: SellerMetricInput) {
  const payableOrders = orders.filter((order) => payableStates.has(String(order.state)));
  const activeOffers = offers.filter((offer) => offer.status === "ACTIVE");
  const availableByInventory = new Map(inventory.map((item) => [item.id, Math.max(0, Number(item.available_quantity ?? 0))]));
  const topCards = new Map<string, { name: string; quantity: number; salesMinor: number }>();

  for (const order of payableOrders) {
    for (const line of Array.isArray(order.lines) ? order.lines : []) {
      const name = String(line.catalog_snapshot?.cardName ?? "Unknown card");
      const current = topCards.get(name) ?? { name, quantity: 0, salesMinor: 0 };
      current.quantity += Number(line.quantity ?? 0);
      current.salesMinor += Number(line.line_total_minor ?? 0);
      topCards.set(name, current);
    }
  }

  const grossMinor = payableOrders.reduce((sum, order) => sum + Number(order.total_minor ?? 0), 0);
  const feeMinor = payableOrders.reduce((sum, order) => sum + Number(order.fee_minor ?? 0), 0);

  return {
    inventoryRows: inventory.length,
    unitsAvailable: inventory.reduce((sum, item) => sum + Math.max(0, Number(item.available_quantity ?? 0)), 0),
    unitsReserved: inventory.reduce((sum, item) => sum + Math.max(0, Number(item.reserved_quantity ?? 0)), 0),
    activeListings: activeOffers.length,
    draftListings: offers.filter((offer) => offer.status === "DRAFT").length,
    pausedListings: offers.filter((offer) => offer.status === "PAUSED").length,
    listingValueMinor: activeOffers.reduce((sum, offer) => sum + Number(offer.unit_price_minor ?? 0) * (availableByInventory.get(offer.inventory_item_id) ?? Math.max(0, Number(offer.inventory?.available_quantity ?? 0))), 0),
    ordersToShip: orders.filter((order) => ["PAID", "PROCESSING"].includes(String(order.state))).length,
    shippedOrders: orders.filter((order) => ["SHIPPED", "DELIVERED"].includes(String(order.state))).length,
    grossMinor,
    feeMinor,
    proceedsMinor: grossMinor - feeMinor,
    averageOrderMinor: payableOrders.length ? Math.round(grossMinor / payableOrders.length) : 0,
    topCards: [...topCards.values()].sort((a, b) => b.quantity - a.quantity || b.salesMinor - a.salesMinor).slice(0, 5),
    orderStates: orders.reduce<Record<string, number>>((counts, order) => {
      const state = String(order.state ?? "UNKNOWN");
      counts[state] = (counts[state] ?? 0) + 1;
      return counts;
    }, {}),
  };
}
