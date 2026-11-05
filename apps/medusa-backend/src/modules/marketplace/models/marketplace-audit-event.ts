import { model } from "@medusajs/framework/utils";

const MarketplaceAuditEvent = model
  .define(
    { name: "MarketplaceAuditEvent", tableName: "marketplace_audit_event" },
    {
      id: model.id({ prefix: "maud" }).primaryKey(),
      actor_type: model.text(),
      actor_reference: model.text().searchable(),
      action: model.text().searchable(),
      target_type: model.text().searchable(),
      target_id: model.text().searchable().nullable(),
      reason: model.text().searchable().nullable(),
      before: model.json().nullable(),
      after: model.json().nullable(),
      request_id: model.text().searchable(),
      idempotency_key: model.text().unique(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_audit_target",
      on: ["target_type", "target_id", "created_at"],
    },
    {
      name: "IDX_marketplace_audit_actor",
      on: ["actor_reference", "created_at"],
    },
  ]);

export default MarketplaceAuditEvent;
