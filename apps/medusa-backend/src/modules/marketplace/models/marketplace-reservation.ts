import { model } from "@medusajs/framework/utils";

const MarketplaceReservation = model
  .define({ name: "MarketplaceReservation", tableName: "marketplace_reservation" }, {
    id: model.id({ prefix: "mres" }).primaryKey(),
    offer_id: model.text(),
    inventory_item_id: model.text(),
    seller_id: model.text(),
    buyer_reference: model.text(),
    quantity: model.number(),
    unit_price_minor: model.number(),
    currency: model.text(),
    state: model.enum(["ACTIVE", "CONVERTED", "RELEASED", "EXPIRED"]).default("ACTIVE"),
    expires_at: model.dateTime(),
    cart_reference: model.text(),
    checkout_reference: model.text().nullable(),
    idempotency_key: model.text().unique(),
  })
  .indexes([
    { name: "IDX_marketplace_reservation_expiry", on: ["state", "expires_at"] },
    { name: "IDX_marketplace_reservation_cart", on: ["cart_reference", "buyer_reference"] },
  ]);

export default MarketplaceReservation;
