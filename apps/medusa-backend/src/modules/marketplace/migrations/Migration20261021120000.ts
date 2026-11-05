import { Migration } from "@medusajs/framework/mikro-orm/migrations";

const timestamps = `"created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null`;

export class Migration20261021120000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "marketplace_seller" ("id" text primary key, "user_id" text not null unique, "slug" text not null unique, "display_name" text not null, "status" text check ("status" in ('PENDING','ACTIVE','PAUSED','SUSPENDED','CLOSED')) not null default 'PENDING', "terms_version" text not null, "terms_accepted_at" timestamptz not null, "prohibited_items_accepted_at" timestamptz not null, "eligibility_confirmed_at" timestamptz not null, "payout_provider" text null, "payout_account_reference" text null, "payout_onboarding_status" text not null default 'PENDING', "default_currency" text not null default 'USD', "country_code" text not null, "customer_service_email" text not null, "return_policy" text not null, "rating_average" numeric not null default 0, "rating_count" integer not null default 0, "suspended_reason" text null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_seller_status" on "marketplace_seller" ("status");`);
    this.addSql(`create index if not exists "IDX_marketplace_seller_slug" on "marketplace_seller" ("slug");`);

    this.addSql(`create table if not exists "seller_shipping_profile" ("id" text primary key, "seller_id" text not null, "name" text not null, "origin_country" text not null, "origin_region" text not null, "destinations" jsonb not null, "services" jsonb not null, "handling_days" integer not null, "active" boolean not null default true, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_seller_shipping_profile_seller" on "seller_shipping_profile" ("seller_id", "active");`);

    this.addSql(`create table if not exists "sale_inventory_item" ("id" text primary key, "seller_id" text not null, "game_slug" text not null, "catalog_provider" text not null, "provider_printing_id" text not null, "card_name" text not null, "card_slug" text not null, "set_code" text not null, "set_name" text not null, "collector_number" text not null, "image_url" text null, "finish" text check ("finish" in ('NONFOIL','FOIL','ETCHED')) not null, "language" text not null, "condition" text check ("condition" in ('NEAR_MINT','LIGHTLY_PLAYED','MODERATELY_PLAYED','HEAVILY_PLAYED','DAMAGED')) not null, "condition_notes" text null, "total_quantity" integer not null, "reserved_quantity" integer not null default 0, "photo_urls" jsonb not null default '{"items":[]}'::jsonb, "provenance" text check ("provenance" in ('MANUAL','COLLECTION','DECK','SHOPPING_LIST','SAVED_LIST','CUBE_LIST')) not null, "source_reference" text null, "source_item_reference" text null, "source_link_active" boolean not null default true, "version" integer not null default 1, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_sale_inventory_seller" on "sale_inventory_item" ("seller_id");`);
    this.addSql(`create index if not exists "IDX_sale_inventory_printing" on "sale_inventory_item" ("game_slug", "provider_printing_id");`);
    this.addSql(`create index if not exists "IDX_sale_inventory_offer_facets" on "sale_inventory_item" ("game_slug", "provider_printing_id", "condition", "finish", "language");`);
    this.addSql(`create unique index if not exists "UQ_sale_inventory_identity" on "sale_inventory_item" ("seller_id", "game_slug", "provider_printing_id", "finish", "language", "condition") where "deleted_at" is null;`);

    this.addSql(`create table if not exists "inventory_adjustment" ("id" text primary key, "inventory_item_id" text not null, "quantity_delta" integer not null, "reason" text check ("reason" in ('IMPORT','MANUAL_CORRECTION','RESERVATION','RELEASE','SALE','CANCELLATION','REFUND','RETURN','MODERATOR_ADJUSTMENT')) not null, "actor_type" text not null, "actor_reference" text not null, "related_reference" text null, "idempotency_key" text not null unique, "quantity_after" integer not null, "reserved_after" integer not null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_inventory_adjustment_item_created" on "inventory_adjustment" ("inventory_item_id", "created_at");`);

    this.addSql(`create table if not exists "card_offer" ("id" text primary key, "inventory_item_id" text not null unique, "seller_id" text not null, "slug" text not null unique, "unit_price_minor" integer not null, "currency" text not null, "status" text check ("status" in ('DRAFT','ACTIVE','PAUSED','SOLD_OUT','REMOVED','MODERATION_HOLD')) not null default 'DRAFT', "minimum_quantity" integer not null default 1, "maximum_quantity" integer not null default 99, "shipping_profile_id" text not null, "published_at" timestamptz null, "paused_at" timestamptz null, "moderation_reason" text null, "catalog_snapshot" jsonb not null, "version" integer not null default 1, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_card_offer_seller_status" on "card_offer" ("seller_id", "status");`);
    this.addSql(`create index if not exists "IDX_card_offer_status_price" on "card_offer" ("status", "unit_price_minor");`);

    this.addSql(`create table if not exists "marketplace_cart_item" ("id" text primary key, "cart_reference" text not null, "buyer_reference" text not null, "offer_id" text not null, "seller_id" text not null, "quantity" integer not null, "offer_version" integer not null, ${timestamps});`);
    this.addSql(`create unique index if not exists "UQ_marketplace_cart_offer" on "marketplace_cart_item" ("cart_reference", "buyer_reference", "offer_id") where "deleted_at" is null;`);
    this.addSql(`create index if not exists "IDX_marketplace_cart_buyer" on "marketplace_cart_item" ("cart_reference", "buyer_reference");`);

    this.addSql(`create table if not exists "marketplace_reservation" ("id" text primary key, "offer_id" text not null, "inventory_item_id" text not null, "seller_id" text not null, "buyer_reference" text not null, "quantity" integer not null, "unit_price_minor" integer not null, "currency" text not null, "state" text check ("state" in ('ACTIVE','CONVERTED','RELEASED','EXPIRED')) not null default 'ACTIVE', "expires_at" timestamptz not null, "cart_reference" text not null, "checkout_reference" text null, "idempotency_key" text not null unique, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_reservation_expiry" on "marketplace_reservation" ("state", "expires_at");`);
    this.addSql(`create index if not exists "IDX_marketplace_reservation_cart" on "marketplace_reservation" ("cart_reference", "buyer_reference");`);

    this.addSql(`create table if not exists "marketplace_order" ("id" text primary key, "order_number" text not null unique, "buyer_reference" text not null, "email" text not null, "currency" text not null, "subtotal_minor" integer not null, "shipping_minor" integer not null, "fee_minor" integer not null, "tax_minor" integer not null, "total_minor" integer not null, "status" text not null default 'PLACED', "shipping_address" jsonb not null, "payment_provider" text not null default 'SYSTEM_SANDBOX', "payment_reference" text null, "idempotency_key" text not null unique, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_order_buyer" on "marketplace_order" ("buyer_reference", "created_at");`);

    this.addSql(`create table if not exists "seller_order" ("id" text primary key, "marketplace_order_id" text not null, "order_number" text not null unique, "seller_id" text not null, "state" text check ("state" in ('PENDING','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED','DISPUTED')) not null default 'PAID', "subtotal_minor" integer not null, "shipping_minor" integer not null, "fee_minor" integer not null, "tax_minor" integer not null, "total_minor" integer not null, "shipping_service" text not null, "carrier" text null, "tracking_number" text null, "shipped_at" timestamptz null, "cancelled_at" timestamptz null, "exception_reason" text null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_seller_order_seller_state" on "seller_order" ("seller_id", "state", "created_at");`);

    this.addSql(`create table if not exists "marketplace_order_line" ("id" text primary key, "marketplace_order_id" text not null, "seller_order_id" text not null, "reservation_id" text not null, "offer_id" text not null, "inventory_item_id" text not null, "seller_id" text not null, "quantity" integer not null, "unit_price_minor" integer not null, "line_total_minor" integer not null, "catalog_snapshot" jsonb not null, "finish" text not null, "language" text not null, "condition" text not null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_order_line_order" on "marketplace_order_line" ("marketplace_order_id", "seller_order_id");`);

    this.addSql(`create table if not exists "seller_payout" ("id" text primary key, "seller_order_id" text not null unique, "seller_id" text not null, "currency" text not null, "gross_minor" integer not null, "platform_fee_minor" integer not null, "processor_fee_minor" integer not null default 0, "adjustments_minor" integer not null default 0, "net_minor" integer not null, "provider_transfer_reference" text null, "state" text check ("state" in ('PENDING','HELD','READY','PAID','FAILED','REVERSED')) not null default 'HELD', "eligible_at" timestamptz null, "settled_at" timestamptz null, "failure_reason" text null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_seller_payout_seller_state" on "seller_payout" ("seller_id", "state");`);

    this.addSql(`create table if not exists "marketplace_report" ("id" text primary key, "reporter_reference" text not null, "target_type" text check ("target_type" in ('OFFER','SELLER','ORDER')) not null, "target_id" text not null, "reason" text not null, "details" text not null, "status" text check ("status" in ('OPEN','REVIEWING','RESOLVED','DISMISSED')) not null default 'OPEN', "resolution" text null, "resolved_by" text null, "resolved_at" timestamptz null, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_report_status" on "marketplace_report" ("status", "created_at");`);

    this.addSql(`create table if not exists "marketplace_audit_event" ("id" text primary key, "actor_type" text not null, "actor_reference" text not null, "action" text not null, "target_type" text not null, "target_id" text null, "reason" text null, "before" jsonb null, "after" jsonb null, "request_id" text not null, "idempotency_key" text not null unique, ${timestamps});`);
    this.addSql(`create index if not exists "IDX_marketplace_audit_target" on "marketplace_audit_event" ("target_type", "target_id", "created_at");`);
    this.addSql(`create index if not exists "IDX_marketplace_audit_actor" on "marketplace_audit_event" ("actor_reference", "created_at");`);
  }

  async down(): Promise<void> {
    for (const table of ["marketplace_audit_event", "marketplace_report", "seller_payout", "marketplace_order_line", "seller_order", "marketplace_order", "marketplace_reservation", "marketplace_cart_item", "card_offer", "inventory_adjustment", "sale_inventory_item", "seller_shipping_profile", "marketplace_seller"]) {
      this.addSql(`drop table if exists "${table}" cascade;`);
    }
  }
}
