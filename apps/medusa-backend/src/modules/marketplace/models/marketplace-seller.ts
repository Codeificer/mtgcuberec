import { model } from "@medusajs/framework/utils";

const MarketplaceSeller = model
  .define(
    { name: "MarketplaceSeller", tableName: "marketplace_seller" },
    {
      id: model.id({ prefix: "msel" }).primaryKey(),
      user_id: model.text().unique().searchable(),
      slug: model.text().unique().searchable(),
      display_name: model.text().searchable(),
      status: model
        .enum(["PENDING", "ACTIVE", "PAUSED", "SUSPENDED", "CLOSED"])
        .default("PENDING"),
      terms_version: model.text(),
      terms_accepted_at: model.dateTime(),
      prohibited_items_accepted_at: model.dateTime(),
      eligibility_confirmed_at: model.dateTime(),
      payout_provider: model.text().nullable(),
      payout_account_reference: model.text().nullable(),
      payout_onboarding_status: model.text().default("PENDING"),
      default_currency: model.text().default("USD"),
      country_code: model.text(),
      customer_service_email: model.text().searchable(),
      return_policy: model.text(),
      rating_average: model.number().default(0),
      rating_count: model.number().default(0),
      suspended_reason: model.text().nullable(),
      vacation_enabled: model.boolean().default(false),
      vacation_message: model.text().nullable(),
      operations: model.json().default({}),
    },
  )
  .indexes([
    { name: "IDX_marketplace_seller_status", on: ["status"] },
    { name: "IDX_marketplace_seller_slug", on: ["slug"] },
  ]);

export default MarketplaceSeller;
