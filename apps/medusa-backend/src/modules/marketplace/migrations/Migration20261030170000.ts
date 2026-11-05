import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261030170000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "seller_packing_video" (
      "id" text primary key,
      "seller_order_id" text not null unique,
      "marketplace_order_id" text not null,
      "seller_id" text not null,
      "buyer_reference" text not null,
      "url" text not null,
      "object_key" text not null unique,
      "original_filename" text not null,
      "mime_type" text not null,
      "size_bytes" integer not null,
      "share_with_buyer" boolean not null default false,
      "idempotency_key" text not null unique,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null
    );`);
    this.addSql(
      'create index if not exists "IDX_seller_packing_video_seller" on "seller_packing_video" ("seller_id", "created_at");',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "seller_packing_video";');
  }
}
