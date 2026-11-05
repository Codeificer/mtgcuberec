import { model } from "@medusajs/framework/utils";

const MarketplaceReport = model
  .define(
    { name: "MarketplaceReport", tableName: "marketplace_report" },
    {
      id: model.id({ prefix: "mrpt" }).primaryKey(),
      reporter_reference: model.text().searchable(),
      target_type: model.enum(["OFFER", "SELLER", "ORDER"]),
      target_id: model.text().searchable(),
      reason: model.text().searchable(),
      details: model.text().searchable(),
      status: model
        .enum(["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"])
        .default("OPEN"),
      resolution: model.text().nullable(),
      resolved_by: model.text().nullable(),
      resolved_at: model.dateTime().nullable(),
    },
  )
  .indexes([
    { name: "IDX_marketplace_report_status", on: ["status", "created_at"] },
  ]);

export default MarketplaceReport;
