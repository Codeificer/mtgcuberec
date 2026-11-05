import { model } from "@medusajs/framework/utils";

const GiftCardReservation = model
  .define(
    { name: "GiftCardReservation", tableName: "tcgrec_gift_card_reservation" },
    {
      id: model.id({ prefix: "gcres" }).primaryKey(),
      gift_card_id: model.text(),
      cart_id: model.text(),
      order_id: model.text().nullable(),
      credit_line_id: model.text().nullable(),
      amount: model.number(),
      currency: model.text(),
      status: model
        .enum(["ACTIVE", "ORDERED", "CONSUMED", "RELEASED", "EXPIRED"])
        .default("ACTIVE"),
      expires_at: model.dateTime(),
      consumed_at: model.dateTime().nullable(),
    },
  )
  .indexes([
    {
      name: "IDX_tcgrec_gift_card_reservation_cart",
      on: ["cart_id", "status"],
    },
    {
      name: "IDX_tcgrec_gift_card_reservation_expiry",
      on: ["status", "expires_at"],
    },
    {
      name: "UQ_tcgrec_gift_card_cart",
      on: ["gift_card_id", "cart_id"],
      unique: true,
    },
  ]);

export default GiftCardReservation;
