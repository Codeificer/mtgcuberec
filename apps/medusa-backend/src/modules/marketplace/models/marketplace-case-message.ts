import { model } from "@medusajs/framework/utils";

const MarketplaceCaseMessage = model
  .define(
    { name: "MarketplaceCaseMessage", tableName: "marketplace_case_message" },
    {
      id: model.id({ prefix: "mcmsg" }).primaryKey(),
      case_id: model.text(),
      author_type: model.enum(["BUYER", "SELLER", "MODERATOR", "SYSTEM"]),
      author_reference: model.text(),
      body: model.text(),
      visible_to_participants: model.boolean().default(true),
      idempotency_key: model.text().unique(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_case_message_case",
      on: ["case_id", "created_at"],
    },
  ]);

export default MarketplaceCaseMessage;
