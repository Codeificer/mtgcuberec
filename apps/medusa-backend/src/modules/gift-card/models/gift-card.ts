import { model } from "@medusajs/framework/utils";

const GiftCard = model
  .define(
    { name: "GiftCard", tableName: "tcgrec_gift_card" },
    {
      id: model.id({ prefix: "gcard" }).primaryKey(),
      order_id: model.text(),
      order_line_id: model.text(),
      sequence: model.number().default(0),
      code_hash: model.text().unique(),
      code_last_four: model.text(),
      encrypted_code: model.text(),
      access_token_hash: model.text().unique(),
      encrypted_access_token: model.text(),
      initial_balance: model.number(),
      balance: model.number(),
      reserved_balance: model.number().default(0),
      currency: model.text(),
      status: model.enum(["ACTIVE", "REDEEMED", "VOID"]).default("ACTIVE"),
      delivery_method: model.enum(["EMAIL", "PRINT"]),
      recipient_name: model.text(),
      recipient_email: model.text().nullable(),
      sender_name: model.text(),
      message: model.text().nullable(),
      activated_at: model.dateTime(),
      emailed_at: model.dateTime().nullable(),
    },
  )
  .indexes([
    {
      name: "UQ_tcgrec_gift_card_order_line",
      on: ["order_line_id", "sequence"],
      unique: true,
    },
    { name: "IDX_tcgrec_gift_card_order", on: ["order_id"] },
    { name: "IDX_tcgrec_gift_card_status", on: ["status", "created_at"] },
  ]);

export default GiftCard;
