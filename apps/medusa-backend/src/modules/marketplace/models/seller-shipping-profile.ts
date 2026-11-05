import { model } from "@medusajs/framework/utils";

const SellerShippingProfile = model
  .define({ name: "SellerShippingProfile", tableName: "seller_shipping_profile" }, {
    id: model.id({ prefix: "sshp" }).primaryKey(),
    seller_id: model.text(),
    name: model.text(),
    origin_country: model.text(),
    origin_region: model.text(),
    destinations: model.json(),
    services: model.json(),
    handling_days: model.number(),
    active: model.boolean().default(true),
  })
  .indexes([{ name: "IDX_seller_shipping_profile_seller", on: ["seller_id", "active"] }]);

export default SellerShippingProfile;
