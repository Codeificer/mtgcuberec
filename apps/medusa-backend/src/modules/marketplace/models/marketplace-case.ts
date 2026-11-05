import { model } from "@medusajs/framework/utils";

const MarketplaceCase = model
  .define(
    { name: "MarketplaceCase", tableName: "marketplace_case" },
    {
      id: model.id({ prefix: "mcas" }).primaryKey(),
      case_number: model.text().unique().searchable(),
      seller_order_id: model.text().searchable(),
      marketplace_order_id: model.text().searchable(),
      buyer_reference: model.text().searchable(),
      seller_id: model.text().searchable(),
      category: model.text().searchable(),
      subject: model.text().searchable(),
      status: model
        .enum([
          "OPEN",
          "AWAITING_BUYER",
          "AWAITING_SELLER",
          "UNDER_REVIEW",
          "RESOLVED",
          "CLOSED",
        ])
        .default("OPEN"),
      priority: model
        .enum(["LOW", "NORMAL", "HIGH", "URGENT"])
        .default("NORMAL"),
      opened_by: model.enum(["BUYER", "SELLER", "MODERATOR"]),
      assigned_to: model.text().nullable(),
      resolution: model.text().nullable(),
      closed_at: model.dateTime().nullable(),
      last_message_at: model.dateTime(),
      risk_score: model.number().default(0),
      risk_level: model.enum(["LOW", "REVIEW", "HIGH"]).default("LOW"),
      risk_signals: model.json().nullable(),
      risk_summary: model.text().nullable(),
      risk_engine: model.text().nullable(),
      risk_scanned_at: model.dateTime().nullable(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_case_status",
      on: ["status", "priority", "last_message_at"],
    },
    {
      name: "IDX_marketplace_case_buyer",
      on: ["buyer_reference", "created_at"],
    },
    { name: "IDX_marketplace_case_seller", on: ["seller_id", "created_at"] },
    {
      name: "IDX_marketplace_case_order",
      on: ["seller_order_id", "created_at"],
    },
  ]);

export default MarketplaceCase;
