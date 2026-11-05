import { model } from "@medusajs/framework/utils";

const OrderVideo = model
  .define(
    {
      name: "OrderVideo",
      tableName: "order_unpacking_video",
    },
    {
      id: model.id({ prefix: "upvid" }).primaryKey(),
      seller_order_id: model.text().unique().searchable(),
      marketplace_order_id: model.text().searchable(),
      buyer_reference: model.text().searchable(),
      url: model.text(),
      object_key: model.text().unique(),
      original_filename: model.text(),
      mime_type: model.text(),
      size_bytes: model.number(),
      idempotency_key: model.text().unique(),
    },
  )
  .indexes([
    {
      name: "IDX_order_unpacking_video_buyer",
      on: ["buyer_reference", "created_at"],
    },
  ]);

export default OrderVideo;
