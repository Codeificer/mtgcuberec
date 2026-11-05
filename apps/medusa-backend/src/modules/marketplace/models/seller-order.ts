import { model } from "@medusajs/framework/utils";

const SellerOrder = model
  .define(
    { name: "SellerOrder", tableName: "seller_order" },
    {
      id: model.id({ prefix: "sord" }).primaryKey(),
      marketplace_order_id: model.text(),
      order_number: model.text().unique().searchable(),
      seller_id: model.text().searchable(),
      state: model
        .enum([
          "PENDING",
          "PAID",
          "PROCESSING",
          "SHIPPED",
          "DELIVERED",
          "CANCELLED",
          "REFUNDED",
          "DISPUTED",
        ])
        .default("PAID"),
      subtotal_minor: model.number(),
      discount_minor: model.number().default(0),
      coupon_id: model.text().nullable(),
      coupon_code: model.text().nullable(),
      shipping_minor: model.number(),
      fee_minor: model.number(),
      tax_minor: model.number(),
      total_minor: model.number(),
      shipping_service: model.text(),
      carrier: model.text().nullable(),
      tracking_number: model.text().searchable().nullable(),
      shipped_at: model.dateTime().nullable(),
      cancelled_at: model.dateTime().nullable(),
      exception_reason: model.text().nullable(),
      shipping_label: model.json().nullable(),
      return_record: model.json().nullable(),
    },
  )
  .indexes([
    {
      name: "IDX_seller_order_seller_state",
      on: ["seller_id", "state", "created_at"],
    },
  ]);

export default SellerOrder;
