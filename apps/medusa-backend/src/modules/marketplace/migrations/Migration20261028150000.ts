import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261028150000 extends Migration {
  async up(): Promise<void> {
    this.addSql(
      `alter table "marketplace_seller" add column if not exists "vacation_enabled" boolean not null default false, add column if not exists "vacation_message" text null, add column if not exists "operations" jsonb not null default '{}';`,
    );
    this.addSql(
      `alter table "sale_inventory_item" add column if not exists "acquisition_cost_minor" integer not null default 0, add column if not exists "inbound_shipping_minor" integer not null default 0, add column if not exists "cost_adjustment_minor" integer not null default 0, add column if not exists "storage_location" text null;`,
    );
    this.addSql(
      `alter table "card_offer" add column if not exists "reference_price_minor" integer null, add column if not exists "repricing_rule" jsonb null, add column if not exists "last_repriced_at" timestamptz null;`,
    );
    this.addSql(
      `alter table "seller_order" add column if not exists "shipping_label" jsonb null, add column if not exists "return_record" jsonb null;`,
    );
    this.addSql(
      `alter table "marketplace_coupon" add column if not exists "free_shipping" boolean not null default false;`,
    );
  }
  async down(): Promise<void> {
    this.addSql(
      `alter table "marketplace_coupon" drop column if exists "free_shipping";`,
    );
    this.addSql(
      `alter table "seller_order" drop column if exists "return_record", drop column if exists "shipping_label";`,
    );
    this.addSql(
      `alter table "card_offer" drop column if exists "last_repriced_at", drop column if exists "repricing_rule", drop column if exists "reference_price_minor";`,
    );
    this.addSql(
      `alter table "sale_inventory_item" drop column if exists "storage_location", drop column if exists "cost_adjustment_minor", drop column if exists "inbound_shipping_minor", drop column if exists "acquisition_cost_minor";`,
    );
    this.addSql(
      `alter table "marketplace_seller" drop column if exists "operations", drop column if exists "vacation_message", drop column if exists "vacation_enabled";`,
    );
  }
}
