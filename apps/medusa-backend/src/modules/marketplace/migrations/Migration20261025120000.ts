import { Migration } from "@medusajs/framework/mikro-orm/migrations";

const timestamps = `"created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null`;

export class Migration20261025120000 extends Migration {
  async up(): Promise<void> {
    this.addSql(`create table if not exists "marketplace_case" (
      "id" text primary key,
      "case_number" text not null unique,
      "seller_order_id" text not null,
      "marketplace_order_id" text not null,
      "buyer_reference" text not null,
      "seller_id" text not null,
      "category" text not null,
      "subject" text not null,
      "status" text check ("status" in ('OPEN','AWAITING_BUYER','AWAITING_SELLER','UNDER_REVIEW','RESOLVED','CLOSED')) not null default 'OPEN',
      "priority" text check ("priority" in ('LOW','NORMAL','HIGH','URGENT')) not null default 'NORMAL',
      "opened_by" text check ("opened_by" in ('BUYER','SELLER','MODERATOR')) not null,
      "assigned_to" text null,
      "resolution" text null,
      "closed_at" timestamptz null,
      "last_message_at" timestamptz not null default now(),
      "risk_score" integer not null default 0,
      "risk_level" text check ("risk_level" in ('LOW','REVIEW','HIGH')) not null default 'LOW',
      "risk_signals" jsonb null,
      "risk_summary" text null,
      "risk_engine" text null,
      "risk_scanned_at" timestamptz null,
      ${timestamps}
    );`);
    this.addSql(
      'create index if not exists "IDX_marketplace_case_status" on "marketplace_case" ("status", "priority", "last_message_at");',
    );
    this.addSql(
      'create index if not exists "IDX_marketplace_case_buyer" on "marketplace_case" ("buyer_reference", "created_at");',
    );
    this.addSql(
      'create index if not exists "IDX_marketplace_case_seller" on "marketplace_case" ("seller_id", "created_at");',
    );
    this.addSql(
      'create index if not exists "IDX_marketplace_case_order" on "marketplace_case" ("seller_order_id", "created_at");',
    );
    this.addSql(
      `create unique index if not exists "UQ_marketplace_case_active_order" on "marketplace_case" ("seller_order_id") where "deleted_at" is null and "status" not in ('RESOLVED','CLOSED');`,
    );

    this.addSql(`create table if not exists "marketplace_case_message" (
      "id" text primary key,
      "case_id" text not null,
      "author_type" text check ("author_type" in ('BUYER','SELLER','MODERATOR','SYSTEM')) not null,
      "author_reference" text not null,
      "body" text not null,
      "visible_to_participants" boolean not null default true,
      "idempotency_key" text not null unique,
      ${timestamps}
    );`);
    this.addSql(
      'create index if not exists "IDX_marketplace_case_message_case" on "marketplace_case_message" ("case_id", "created_at");',
    );
  }

  async down(): Promise<void> {
    this.addSql('drop table if exists "marketplace_case_message" cascade;');
    this.addSql('drop table if exists "marketplace_case" cascade;');
  }
}
