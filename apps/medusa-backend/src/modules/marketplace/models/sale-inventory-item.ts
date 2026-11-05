import { model } from "@medusajs/framework/utils";

const SaleInventoryItem = model
  .define(
    { name: "SaleInventoryItem", tableName: "sale_inventory_item" },
    {
      id: model.id({ prefix: "sinv" }).primaryKey(),
      seller_id: model.text(),
      item_type: model.enum(["CARD", "ACCESSORY"]).default("CARD"),
      accessory_category: model.text().nullable(),
      product_description: model.text().nullable(),
      game_slug: model.text(),
      catalog_provider: model.text(),
      provider_printing_id: model.text(),
      card_name: model.text().searchable(),
      card_slug: model.text(),
      set_code: model.text(),
      set_name: model.text(),
      collector_number: model.text(),
      image_url: model.text().nullable(),
      finish: model.enum(["NONFOIL", "FOIL", "ETCHED"]),
      language: model.text(),
      condition: model.enum([
        "NEAR_MINT",
        "LIGHTLY_PLAYED",
        "MODERATELY_PLAYED",
        "HEAVILY_PLAYED",
        "DAMAGED",
      ]),
      condition_notes: model.text().nullable(),
      total_quantity: model.number(),
      reserved_quantity: model.number().default(0),
      photo_urls: model.json().default({ items: [] }),
      provenance: model.enum([
        "MANUAL",
        "COLLECTION",
        "DECK",
        "SHOPPING_LIST",
        "SAVED_LIST",
        "CUBE_LIST",
      ]),
      source_reference: model.text().nullable(),
      source_item_reference: model.text().nullable(),
      source_link_active: model.boolean().default(true),
      version: model.number().default(1),
      acquisition_cost_minor: model.number().default(0),
      inbound_shipping_minor: model.number().default(0),
      cost_adjustment_minor: model.number().default(0),
      storage_location: model.text().nullable(),
    },
  )
  .indexes([
    { name: "IDX_sale_inventory_seller", on: ["seller_id"] },
    {
      name: "IDX_sale_inventory_item_type",
      on: ["seller_id", "item_type", "accessory_category"],
    },
    {
      name: "IDX_sale_inventory_printing",
      on: ["game_slug", "provider_printing_id"],
    },
    {
      name: "UQ_sale_inventory_identity",
      on: [
        "seller_id",
        "game_slug",
        "provider_printing_id",
        "finish",
        "language",
        "condition",
      ],
      unique: true,
    },
  ]);

export default SaleInventoryItem;
