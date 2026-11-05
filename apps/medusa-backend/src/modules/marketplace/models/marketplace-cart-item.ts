import { model } from "@medusajs/framework/utils";

const MarketplaceCartItem = model
  .define({ name: "MarketplaceCartItem", tableName: "marketplace_cart_item" }, {
    id: model.id({ prefix: "mcli" }).primaryKey(),
    cart_reference: model.text(),
    buyer_reference: model.text(),
    offer_id: model.text(),
    seller_id: model.text(),
    quantity: model.number(),
    offer_version: model.number(),
    attribution_source: model.text().nullable(),
    attribution_code: model.text().nullable(),
    attribution_path: model.text().nullable(),
  })
  .indexes([
    { name: "UQ_marketplace_cart_offer", on: ["cart_reference", "buyer_reference", "offer_id"], unique: true },
    { name: "IDX_marketplace_cart_buyer", on: ["cart_reference", "buyer_reference"] },
  ]);

export default MarketplaceCartItem;
