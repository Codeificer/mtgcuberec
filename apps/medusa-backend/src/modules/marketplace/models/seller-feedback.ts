import { model } from "@medusajs/framework/utils";

const SellerFeedback = model
  .define({ name: "SellerFeedback", tableName: "seller_feedback" }, {
    id: model.id({ prefix: "sfdb" }).primaryKey(),
    seller_order_id: model.text().unique(),
    marketplace_order_id: model.text(),
    seller_id: model.text(),
    buyer_reference: model.text(),
    rating: model.number(),
    comment: model.text(),
    item_as_described: model.boolean(),
    idempotency_key: model.text().unique(),
    published_at: model.dateTime(),
  })
  .indexes([
    { name: "IDX_seller_feedback_seller", on: ["seller_id", "published_at"] },
    { name: "IDX_seller_feedback_buyer", on: ["buyer_reference", "created_at"] },
  ]);

export default SellerFeedback;
