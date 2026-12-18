import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_broadcasts_audience" AS ENUM('trip', 'upcoming');
  CREATE TYPE "public"."enum_broadcasts_status" AS ENUM('draft', 'sending', 'sent');
  CREATE TYPE "public"."enum_broadcast_deliveries_language" AS ENUM('pl', 'en');
  CREATE TYPE "public"."enum_broadcast_deliveries_status" AS ENUM('pending', 'sent', 'failed');
  CREATE TABLE "broadcasts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar NOT NULL,
  	"content" jsonb NOT NULL,
  	"subject_en" varchar,
  	"content_en" jsonb,
  	"audience" "enum_broadcasts_audience" DEFAULT 'trip' NOT NULL,
  	"trip_id" integer,
  	"include_waitlist" boolean DEFAULT false,
  	"status" "enum_broadcasts_status" DEFAULT 'draft' NOT NULL,
  	"copy_unreviewed" boolean DEFAULT false,
  	"recipients_count" numeric,
  	"sent_count" numeric,
  	"failed_count" numeric,
  	"started_at" timestamp(3) with time zone,
  	"finished_at" timestamp(3) with time zone,
  	"paused_until" timestamp(3) with time zone,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "broadcast_deliveries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"broadcast_id" integer NOT NULL,
  	"email" varchar NOT NULL,
  	"language" "enum_broadcast_deliveries_language" DEFAULT 'pl',
  	"status" "enum_broadcast_deliveries_status" DEFAULT 'pending' NOT NULL,
  	"attempts" numeric DEFAULT 0,
  	"next_attempt_at" timestamp(3) with time zone,
  	"sent_at" timestamp(3) with time zone,
  	"error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "broadcasts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "broadcast_deliveries_id" integer;
  ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "broadcast_deliveries" ADD CONSTRAINT "broadcast_deliveries_broadcast_id_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "broadcasts_trip_idx" ON "broadcasts" USING btree ("trip_id");
  CREATE INDEX "broadcasts_status_idx" ON "broadcasts" USING btree ("status");
  CREATE INDEX "broadcasts_updated_at_idx" ON "broadcasts" USING btree ("updated_at");
  CREATE INDEX "broadcasts_created_at_idx" ON "broadcasts" USING btree ("created_at");
  CREATE INDEX "broadcast_deliveries_broadcast_idx" ON "broadcast_deliveries" USING btree ("broadcast_id");
  CREATE INDEX "broadcast_deliveries_status_idx" ON "broadcast_deliveries" USING btree ("status");
  CREATE INDEX "broadcast_deliveries_updated_at_idx" ON "broadcast_deliveries" USING btree ("updated_at");
  CREATE INDEX "broadcast_deliveries_created_at_idx" ON "broadcast_deliveries" USING btree ("created_at");
  CREATE UNIQUE INDEX "broadcast_email_idx" ON "broadcast_deliveries" USING btree ("broadcast_id","email");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_broadcasts_fk" FOREIGN KEY ("broadcasts_id") REFERENCES "public"."broadcasts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_broadcast_deliveries_fk" FOREIGN KEY ("broadcast_deliveries_id") REFERENCES "public"."broadcast_deliveries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_broadcasts_id_idx" ON "payload_locked_documents_rels" USING btree ("broadcasts_id");
  CREATE INDEX "payload_locked_documents_rels_broadcast_deliveries_id_idx" ON "payload_locked_documents_rels" USING btree ("broadcast_deliveries_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Reordered by hand (as in 20261218_023054_bookings): the generated version
  // dropped the tables with CASCADE first, which already removed the locked-
  // documents constraints it then tried to drop — "does not exist". Now the
  // references go first, then the tables (deliveries before broadcasts, no
  // CASCADE: anything else pointing at them should stop this), then the types.
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_broadcasts_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_broadcast_deliveries_fk";
  DROP INDEX "payload_locked_documents_rels_broadcasts_id_idx";
  DROP INDEX "payload_locked_documents_rels_broadcast_deliveries_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "broadcasts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "broadcast_deliveries_id";
  DROP TABLE "broadcast_deliveries";
  DROP TABLE "broadcasts";
  DROP TYPE "public"."enum_broadcasts_audience";
  DROP TYPE "public"."enum_broadcasts_status";
  DROP TYPE "public"."enum_broadcast_deliveries_language";
  DROP TYPE "public"."enum_broadcast_deliveries_status";`)
}
