import { model } from "@medusajs/framework/utils";

const MarketplaceCouponTarget = model
  .define(
    {
      name: "MarketplaceCouponTarget",
      tableName: "marketplace_coupon_target",
    },
    {
      id: model.id({ prefix: "mcpt" }).primaryKey(),
      coupon_id: model.text().searchable(),
      offer_id: model.text().searchable(),
    },
  )
  .indexes([
    {
      name: "UQ_marketplace_coupon_target",
      on: ["coupon_id", "offer_id"],
      unique: true,
    },
  ]);

export default MarketplaceCouponTarget;
