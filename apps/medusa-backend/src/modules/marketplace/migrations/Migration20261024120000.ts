import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261024120000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "seller_feedback" (
      "id" text primary key,
      "seller_order_id" text not null unique,
      "marketplace_order_id" text not null,
      "seller_id" text not null,
      "buyer_reference" text not null,
      "rating" integer not null check ("rating" between 1 and 5),
      "comment" text not null,
      "item_as_described" boolean not null,
      "idempotency_key" text not null unique,
      "published_at" timestamptz not null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null
    );`);
    this.addSql('create index if not exists "IDX_seller_feedback_seller" on "seller_feedback" ("seller_id", "published_at");');
    this.addSql('create index if not exists "IDX_seller_feedback_buyer" on "seller_feedback" ("buyer_reference", "created_at");');
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "seller_feedback" cascade;');
  }
}
