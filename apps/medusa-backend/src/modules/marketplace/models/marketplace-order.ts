import { model } from "@medusajs/framework/utils";

const MarketplaceOrder = model
  .define(
    { name: "MarketplaceOrder", tableName: "marketplace_order" },
    {
      id: model.id({ prefix: "mord" }).primaryKey(),
      order_number: model.text().unique(),
      buyer_reference: model.text(),
      email: model.text(),
      currency: model.text(),
      subtotal_minor: model.number(),
      discount_minor: model.number().default(0),
      coupon_id: model.text().nullable(),
      coupon_code: model.text().nullable(),
      shipping_minor: model.number(),
      fee_minor: model.number(),
      tax_minor: model.number(),
      total_minor: model.number(),
      status: model.text().default("PLACED"),
      shipping_address: model.json(),
      payment_provider: model.text().default("SYSTEM_SANDBOX"),
      payment_reference: model.text().nullable(),
      idempotency_key: model.text().unique(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_order_buyer",
      on: ["buyer_reference", "created_at"],
    },
  ]);

export default MarketplaceOrder;
