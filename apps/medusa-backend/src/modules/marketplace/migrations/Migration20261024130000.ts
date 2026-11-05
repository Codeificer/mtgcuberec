import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261024130000 extends Migration {
  async up(): Promise<void> {
    this.addSql(
      `alter table if exists "sale_inventory_item" add column if not exists "item_type" text not null default 'CARD' check ("item_type" in ('CARD','ACCESSORY'));`,
    );
    this.addSql(
      'alter table if exists "sale_inventory_item" add column if not exists "accessory_category" text null;',
    );
    this.addSql(
      'alter table if exists "sale_inventory_item" add column if not exists "product_description" text null;',
    );
    this.addSql(
      'create index if not exists "IDX_sale_inventory_item_type" on "sale_inventory_item" ("seller_id", "item_type", "accessory_category");',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop index if exists "IDX_sale_inventory_item_type";');
    this.addSql(
      'alter table if exists "sale_inventory_item" drop column if exists "product_description";',
    );
    this.addSql(
      'alter table if exists "sale_inventory_item" drop column if exists "accessory_category";',
    );
    this.addSql(
      'alter table if exists "sale_inventory_item" drop column if exists "item_type";',
    );
  }
}
