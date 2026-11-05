import { model } from "@medusajs/framework/utils";

const InventoryAdjustment = model
  .define({ name: "InventoryAdjustment", tableName: "inventory_adjustment" }, {
    id: model.id({ prefix: "iadj" }).primaryKey(),
    inventory_item_id: model.text(),
    quantity_delta: model.number(),
    reason: model.enum(["IMPORT", "MANUAL_CORRECTION", "RESERVATION", "RELEASE", "SALE", "CANCELLATION", "REFUND", "RETURN", "MODERATOR_ADJUSTMENT"]),
    actor_type: model.text(),
    actor_reference: model.text(),
    related_reference: model.text().nullable(),
    idempotency_key: model.text().unique(),
    quantity_after: model.number(),
    reserved_after: model.number(),
  })
  .indexes([{ name: "IDX_inventory_adjustment_item_created", on: ["inventory_item_id", "created_at"] }]);

export default InventoryAdjustment;
