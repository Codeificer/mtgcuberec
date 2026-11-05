import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261030120000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "order_unpacking_video" (
      "id" text primary key,
      "seller_order_id" text not null unique,
      "marketplace_order_id" text not null,
      "buyer_reference" text not null,
      "url" text not null,
      "object_key" text not null unique,
      "original_filename" text not null,
      "mime_type" text not null,
      "size_bytes" integer not null,
      "idempotency_key" text not null unique,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null
    );`);
    this.addSql(
      'create index if not exists "IDX_order_unpacking_video_buyer" on "order_unpacking_video" ("buyer_reference", "created_at");',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "order_unpacking_video";');
  }
}
