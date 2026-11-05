import { model } from "@medusajs/framework/utils";

const CardOffer = model
  .define(
    { name: "CardOffer", tableName: "card_offer" },
    {
      id: model.id({ prefix: "coff" }).primaryKey(),
      inventory_item_id: model.text().unique(),
      seller_id: model.text().searchable(),
      slug: model.text().unique().searchable(),
      unit_price_minor: model.number(),
      currency: model.text(),
      status: model
        .enum([
          "DRAFT",
          "ACTIVE",
          "PAUSED",
          "SOLD_OUT",
          "REMOVED",
          "MODERATION_HOLD",
        ])
        .default("DRAFT"),
      minimum_quantity: model.number().default(1),
      maximum_quantity: model.number().default(99),
      shipping_profile_id: model.text(),
      published_at: model.dateTime().nullable(),
      paused_at: model.dateTime().nullable(),
      moderation_reason: model.text().nullable(),
      catalog_snapshot: model.json(),
      version: model.number().default(1),
      reference_price_minor: model.number().nullable(),
      repricing_rule: model.json().nullable(),
      last_repriced_at: model.dateTime().nullable(),
    },
  )
  .indexes([
    { name: "IDX_card_offer_seller_status", on: ["seller_id", "status"] },
    { name: "IDX_card_offer_status_price", on: ["status", "unit_price_minor"] },
  ]);

export default CardOffer;
