import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261023120000 extends Migration {
  async up(): Promise<void> {
    this.addSql('alter table if exists "marketplace_cart_item" add column if not exists "attribution_source" text null;');
    this.addSql('alter table if exists "marketplace_cart_item" add column if not exists "attribution_code" text null;');
    this.addSql('alter table if exists "marketplace_cart_item" add column if not exists "attribution_path" text null;');
    this.addSql('alter table if exists "marketplace_order_line" add column if not exists "attribution_source" text null;');
    this.addSql('alter table if exists "marketplace_order_line" add column if not exists "attribution_code" text null;');
    this.addSql('alter table if exists "marketplace_order_line" add column if not exists "attribution_path" text null;');
    this.addSql('create index if not exists "IDX_marketplace_order_line_attribution" on "marketplace_order_line" ("attribution_code", "created_at");');
  }

  async down(): Promise<void> {
    this.addSql('drop index if exists "IDX_marketplace_order_line_attribution";');
    this.addSql('alter table if exists "marketplace_order_line" drop column if exists "attribution_path";');
    this.addSql('alter table if exists "marketplace_order_line" drop column if exists "attribution_code";');
    this.addSql('alter table if exists "marketplace_order_line" drop column if exists "attribution_source";');
    this.addSql('alter table if exists "marketplace_cart_item" drop column if exists "attribution_path";');
    this.addSql('alter table if exists "marketplace_cart_item" drop column if exists "attribution_code";');
    this.addSql('alter table if exists "marketplace_cart_item" drop column if exists "attribution_source";');
  }
}
