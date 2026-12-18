import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_newsletter_status" AS ENUM('pending', 'subscribed', 'unsubscribed');
  CREATE TYPE "public"."enum_newsletter_locale" AS ENUM('pl', 'en');
  ALTER TYPE "public"."enum_broadcasts_audience" ADD VALUE 'newsletter';
  ALTER TYPE "public"."enum_broadcast_deliveries_status" ADD VALUE 'skipped';
  CREATE TABLE "newsletter" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"status" "enum_newsletter_status" DEFAULT 'pending' NOT NULL,
  	"locale" "enum_newsletter_locale" DEFAULT 'pl' NOT NULL,
  	"token" varchar,
  	"confirmation_sent_at" timestamp(3) with time zone,
  	"confirmed_at" timestamp(3) with time zone,
  	"unsubscribed_at" timestamp(3) with time zone,
  	"consent_text" varchar NOT NULL,
  	"consent_date" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "broadcast_deliveries" ADD COLUMN "newsletter_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "newsletter_id" integer;
  CREATE UNIQUE INDEX "newsletter_email_idx" ON "newsletter" USING btree ("email");
  CREATE INDEX "newsletter_token_idx" ON "newsletter" USING btree ("token");
  CREATE INDEX "newsletter_updated_at_idx" ON "newsletter" USING btree ("updated_at");
  CREATE INDEX "newsletter_created_at_idx" ON "newsletter" USING btree ("created_at");
  ALTER TABLE "broadcast_deliveries" ADD CONSTRAINT "broadcast_deliveries_newsletter_id_newsletter_id_fk" FOREIGN KEY ("newsletter_id") REFERENCES "public"."newsletter"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_newsletter_fk" FOREIGN KEY ("newsletter_id") REFERENCES "public"."newsletter"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "broadcast_deliveries_newsletter_idx" ON "broadcast_deliveries" USING btree ("newsletter_id");
  CREATE INDEX "payload_locked_documents_rels_newsletter_id_idx" ON "payload_locked_documents_rels" USING btree ("newsletter_id");`)
}

/**
 * Written by hand (CLAUDE.md "Schema migrations"): the generated down step
 * dropped the table with CASCADE and then failed on its foreign keys, and
 * cast the enums back while rows still held the new values.
 *
 * A rollback takes the newsletter's broadcasts with it, deliberately: kept
 * as "upcoming" a promotion would go to participants who never consented.
 */
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "broadcast_deliveries" DROP CONSTRAINT "broadcast_deliveries_newsletter_id_newsletter_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_newsletter_fk";
  DROP INDEX "broadcast_deliveries_newsletter_idx";
  DROP INDEX "payload_locked_documents_rels_newsletter_id_idx";
  ALTER TABLE "broadcast_deliveries" DROP COLUMN "newsletter_id";
  DELETE FROM "payload_locked_documents_rels" WHERE "newsletter_id" IS NOT NULL;
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "newsletter_id";
  DROP TABLE "newsletter";
  ALTER TABLE "broadcasts" ALTER COLUMN "audience" SET DATA TYPE text;
  ALTER TABLE "broadcasts" ALTER COLUMN "audience" SET DEFAULT 'trip'::text;
  DELETE FROM "broadcast_deliveries" WHERE "broadcast_id" IN (SELECT "id" FROM "broadcasts" WHERE "audience" = 'newsletter');
  DELETE FROM "broadcasts" WHERE "audience" = 'newsletter';
  DROP TYPE "public"."enum_broadcasts_audience";
  CREATE TYPE "public"."enum_broadcasts_audience" AS ENUM('trip', 'upcoming');
  ALTER TABLE "broadcasts" ALTER COLUMN "audience" SET DEFAULT 'trip'::"public"."enum_broadcasts_audience";
  ALTER TABLE "broadcasts" ALTER COLUMN "audience" SET DATA TYPE "public"."enum_broadcasts_audience" USING "audience"::"public"."enum_broadcasts_audience";
  ALTER TABLE "broadcast_deliveries" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "broadcast_deliveries" ALTER COLUMN "status" SET DEFAULT 'pending'::text;
  UPDATE "broadcast_deliveries" SET "status" = 'failed' WHERE "status" = 'skipped';
  DROP TYPE "public"."enum_broadcast_deliveries_status";
  CREATE TYPE "public"."enum_broadcast_deliveries_status" AS ENUM('pending', 'sent', 'failed');
  ALTER TABLE "broadcast_deliveries" ALTER COLUMN "status" SET DEFAULT 'pending'::"public"."enum_broadcast_deliveries_status";
  ALTER TABLE "broadcast_deliveries" ALTER COLUMN "status" SET DATA TYPE "public"."enum_broadcast_deliveries_status" USING "status"::"public"."enum_broadcast_deliveries_status";
  DROP TYPE "public"."enum_newsletter_status";
  DROP TYPE "public"."enum_newsletter_locale";`)
}
