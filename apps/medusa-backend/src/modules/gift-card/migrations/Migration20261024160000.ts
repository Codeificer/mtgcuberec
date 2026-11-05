import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261024160000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "tcgrec_gift_card" (
      "id" text primary key,
      "order_id" text not null,
      "order_line_id" text not null,
      "sequence" integer not null default 0,
      "code_hash" text not null unique,
      "code_last_four" text not null,
      "encrypted_code" text not null,
      "access_token_hash" text not null unique,
      "encrypted_access_token" text not null,
      "initial_balance" numeric not null,
      "balance" numeric not null,
      "reserved_balance" numeric not null default 0,
      "currency" text not null,
      "status" text check ("status" in ('ACTIVE','REDEEMED','VOID')) not null default 'ACTIVE',
      "delivery_method" text check ("delivery_method" in ('EMAIL','PRINT')) not null,
      "recipient_name" text not null,
      "recipient_email" text null,
      "sender_name" text not null,
      "message" text null,
      "activated_at" timestamptz not null,
      "emailed_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null
    );`);
    this.addSql(
      'create unique index if not exists "UQ_tcgrec_gift_card_order_line" on "tcgrec_gift_card" ("order_line_id", "sequence");',
    );
    this.addSql(
      'create index if not exists "IDX_tcgrec_gift_card_order" on "tcgrec_gift_card" ("order_id");',
    );
    this.addSql(
      'create index if not exists "IDX_tcgrec_gift_card_status" on "tcgrec_gift_card" ("status", "created_at");',
    );

    this.addSql(`create table if not exists "tcgrec_gift_card_reservation" (
      "id" text primary key,
      "gift_card_id" text not null,
      "cart_id" text not null,
      "order_id" text null,
      "credit_line_id" text null,
      "amount" numeric not null,
      "currency" text not null,
      "status" text check ("status" in ('ACTIVE','ORDERED','CONSUMED','RELEASED','EXPIRED')) not null default 'ACTIVE',
      "expires_at" timestamptz not null,
      "consumed_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      "deleted_at" timestamptz null
    );`);
    this.addSql(
      'create unique index if not exists "UQ_tcgrec_gift_card_cart" on "tcgrec_gift_card_reservation" ("gift_card_id", "cart_id");',
    );
    this.addSql(
      'create index if not exists "IDX_tcgrec_gift_card_reservation_cart" on "tcgrec_gift_card_reservation" ("cart_id", "status");',
    );
    this.addSql(
      'create index if not exists "IDX_tcgrec_gift_card_reservation_expiry" on "tcgrec_gift_card_reservation" ("status", "expires_at");',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "tcgrec_gift_card_reservation" cascade;');
    this.addSql('drop table if exists "tcgrec_gift_card" cascade;');
  }
}
