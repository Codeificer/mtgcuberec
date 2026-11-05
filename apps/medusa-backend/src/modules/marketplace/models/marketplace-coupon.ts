import { model } from "@medusajs/framework/utils";

const MarketplaceCoupon = model
  .define(
    { name: "MarketplaceCoupon", tableName: "marketplace_coupon" },
    {
      id: model.id({ prefix: "mcpn" }).primaryKey(),
      seller_id: model.text().searchable(),
      code: model.text().searchable(),
      name: model.text(),
      status: model.enum(["ACTIVE", "PAUSED"]).default("ACTIVE"),
      discount_type: model.enum(["PERCENTAGE", "FIXED"]),
      discount_value: model.number(),
      currency: model.text().default("USD"),
      scope: model.enum(["SHOP", "OFFERS"]).default("SHOP"),
      minimum_subtotal_minor: model.number().default(0),
      maximum_discount_minor: model.number().nullable(),
      starts_at: model.dateTime().nullable(),
      ends_at: model.dateTime().nullable(),
      redemption_limit: model.number().nullable(),
      per_buyer_limit: model.number().default(1),
      redemption_count: model.number().default(0),
      version: model.number().default(1),
      free_shipping: model.boolean().default(false),
    },
  )
  .indexes([
    {
      name: "UQ_marketplace_coupon_seller_code",
      on: ["seller_id", "code"],
      unique: true,
    },
    {
      name: "IDX_marketplace_coupon_seller_status",
      on: ["seller_id", "status", "created_at"],
    },
  ]);

export default MarketplaceCoupon;
