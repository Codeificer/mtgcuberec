import { Migration } from "@medusajs/framework/mikro-orm/migrations";

const timestamps = `"created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null`;

export class Migration20261027120000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "marketplace_coupon" (
      "id" text primary key,
      "seller_id" text not null,
      "code" text not null,
      "name" text not null,
      "status" text check ("status" in ('ACTIVE','PAUSED')) not null default 'ACTIVE',
      "discount_type" text check ("discount_type" in ('PERCENTAGE','FIXED')) not null,
      "discount_value" integer not null,
      "currency" text not null default 'USD',
      "scope" text check ("scope" in ('SHOP','OFFERS')) not null default 'SHOP',
      "minimum_subtotal_minor" integer not null default 0,
      "maximum_discount_minor" integer null,
      "starts_at" timestamptz null,
      "ends_at" timestamptz null,
      "redemption_limit" integer null,
      "per_buyer_limit" integer not null default 1,
      "redemption_count" integer not null default 0,
      "version" integer not null default 1,
      ${timestamps}
    );`);
    this.addSql(
      'create unique index if not exists "UQ_marketplace_coupon_seller_code" on "marketplace_coupon" ("seller_id", "code") where "deleted_at" is null;',
    );
    this.addSql(
      'create index if not exists "IDX_marketplace_coupon_seller_status" on "marketplace_coupon" ("seller_id", "status", "created_at");',
    );
    this.addSql(`create table if not exists "marketplace_coupon_target" (
      "id" text primary key,
      "coupon_id" text not null,
      "offer_id" text not null,
      ${timestamps}
    );`);
    this.addSql(
      'create unique index if not exists "UQ_marketplace_coupon_target" on "marketplace_coupon_target" ("coupon_id", "offer_id") where "deleted_at" is null;',
    );
    this.addSql(`create table if not exists "marketplace_coupon_redemption" (
      "id" text primary key,
      "coupon_id" text not null,
      "marketplace_order_id" text not null unique,
      "seller_id" text not null,
      "buyer_reference" text not null,
      "code_snapshot" text not null,
      "discount_minor" integer not null,
      "eligible_subtotal_minor" integer not null,
      "currency" text not null,
      ${timestamps}
    );`);
    this.addSql(
      'create index if not exists "IDX_marketplace_coupon_redemption_buyer" on "marketplace_coupon_redemption" ("coupon_id", "buyer_reference", "created_at");',
    );
    this.addSql(
      'alter table "marketplace_order" add column if not exists "discount_minor" integer not null default 0, add column if not exists "coupon_id" text null, add column if not exists "coupon_code" text null;',
    );
    this.addSql(
      'alter table "seller_order" add column if not exists "discount_minor" integer not null default 0, add column if not exists "coupon_id" text null, add column if not exists "coupon_code" text null;',
    );
    this.addSql(
      'alter table "marketplace_order_line" add column if not exists "discount_minor" integer not null default 0;',
    );
  }

  async down(): Promise<void> {
    this.addSql(
      'alter table "marketplace_order_line" drop column if exists "discount_minor";',
    );
    this.addSql(
      'alter table "seller_order" drop column if exists "discount_minor", drop column if exists "coupon_id", drop column if exists "coupon_code";',
    );
    this.addSql(
      'alter table "marketplace_order" drop column if exists "discount_minor", drop column if exists "coupon_id", drop column if exists "coupon_code";',
    );
    this.addSql(
      'drop table if exists "marketplace_coupon_redemption" cascade;',
    );
    this.addSql('drop table if exists "marketplace_coupon_target" cascade;');
    this.addSql('drop table if exists "marketplace_coupon" cascade;');
  }
}
