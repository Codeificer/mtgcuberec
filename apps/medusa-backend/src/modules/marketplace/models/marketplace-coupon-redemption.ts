import { model } from "@medusajs/framework/utils";

const MarketplaceCouponRedemption = model
  .define(
    {
      name: "MarketplaceCouponRedemption",
      tableName: "marketplace_coupon_redemption",
    },
    {
      id: model.id({ prefix: "mcpr" }).primaryKey(),
      coupon_id: model.text().searchable(),
      marketplace_order_id: model.text().unique().searchable(),
      seller_id: model.text().searchable(),
      buyer_reference: model.text().searchable(),
      code_snapshot: model.text(),
      discount_minor: model.number(),
      eligible_subtotal_minor: model.number(),
      currency: model.text(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_coupon_redemption_buyer",
      on: ["coupon_id", "buyer_reference", "created_at"],
    },
  ]);

export default MarketplaceCouponRedemption;
