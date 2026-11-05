import { model } from "@medusajs/framework/utils";

const SellerPayout = model
  .define(
    { name: "SellerPayout", tableName: "seller_payout" },
    {
      id: model.id({ prefix: "spay" }).primaryKey(),
      seller_order_id: model.text().unique().searchable(),
      seller_id: model.text().searchable(),
      currency: model.text(),
      gross_minor: model.number(),
      platform_fee_minor: model.number(),
      processor_fee_minor: model.number().default(0),
      adjustments_minor: model.number().default(0),
      net_minor: model.number(),
      provider_transfer_reference: model.text().searchable().nullable(),
      state: model
        .enum(["PENDING", "HELD", "READY", "PAID", "FAILED", "REVERSED"])
        .default("HELD"),
      eligible_at: model.dateTime().nullable(),
      settled_at: model.dateTime().nullable(),
      failure_reason: model.text().nullable(),
    },
  )
  .indexes([
    { name: "IDX_seller_payout_seller_state", on: ["seller_id", "state"] },
  ]);

export default SellerPayout;
