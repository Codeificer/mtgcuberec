import { model } from "@medusajs/framework/utils";

const MarketplaceOrderLine = model
  .define(
    { name: "MarketplaceOrderLine", tableName: "marketplace_order_line" },
    {
      id: model.id({ prefix: "moli" }).primaryKey(),
      marketplace_order_id: model.text(),
      seller_order_id: model.text(),
      reservation_id: model.text(),
      offer_id: model.text(),
      inventory_item_id: model.text(),
      seller_id: model.text(),
      quantity: model.number(),
      unit_price_minor: model.number(),
      line_total_minor: model.number(),
      discount_minor: model.number().default(0),
      catalog_snapshot: model.json(),
      finish: model.text(),
      language: model.text(),
      condition: model.text(),
      attribution_source: model.text().nullable(),
      attribution_code: model.text().nullable(),
      attribution_path: model.text().nullable(),
    },
  )
  .indexes([
    {
      name: "IDX_marketplace_order_line_order",
      on: ["marketplace_order_id", "seller_order_id"],
    },
    {
      name: "IDX_marketplace_order_line_attribution",
      on: ["attribution_code", "created_at"],
    },
  ]);

export default MarketplaceOrderLine;
