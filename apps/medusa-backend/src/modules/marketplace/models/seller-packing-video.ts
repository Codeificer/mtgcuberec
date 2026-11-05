import { model } from "@medusajs/framework/utils";

const PackingEvidence = model
  .define(
    {
      name: "PackingEvidence",
      tableName: "seller_packing_video",
    },
    {
      id: model.id({ prefix: "pkvid" }).primaryKey(),
      seller_order_id: model.text().unique().searchable(),
      marketplace_order_id: model.text().searchable(),
      seller_id: model.text().searchable(),
      buyer_reference: model.text().searchable(),
      url: model.text(),
      object_key: model.text().unique(),
      original_filename: model.text(),
      mime_type: model.text(),
      size_bytes: model.number(),
      share_with_buyer: model.boolean().default(false),
      idempotency_key: model.text().unique(),
    },
  )
  .indexes([
    {
      name: "IDX_seller_packing_video_seller",
      on: ["seller_id", "created_at"],
    },
  ]);

export default PackingEvidence;
