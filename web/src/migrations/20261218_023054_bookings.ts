import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_bookings_status" AS ENUM('new', 'deposit', 'paid', 'waitlist', 'cancelled');
  CREATE TYPE "public"."enum_bookings_locale" AS ENUM('pl', 'en');
  CREATE TABLE "bookings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"trip_id" integer NOT NULL,
  	"status" "enum_bookings_status" DEFAULT 'new' NOT NULL,
  	"first_name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"full_name" varchar,
  	"email" varchar,
  	"phone" varchar,
  	"birth_date" timestamp(3) with time zone,
  	"street" varchar,
  	"postal_code" varchar,
  	"city" varchar,
  	"country" varchar,
  	"companion" varchar,
  	"message" varchar,
  	"notes" varchar,
  	"locale" "enum_bookings_locale" DEFAULT 'pl' NOT NULL,
  	"price" numeric,
  	"deposit" numeric,
  	"consent_text" varchar,
  	"consent_date" timestamp(3) with time zone,
  	"terms_version" varchar,
  	"email_issue" varchar,
  	"email_issue_at" timestamp(3) with time zone,
  	"email_issue_handled" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "bookings_id" integer;
  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "bookings_trip_idx" ON "bookings" USING btree ("trip_id");
  CREATE INDEX "bookings_status_idx" ON "bookings" USING btree ("status");
  CREATE INDEX "bookings_email_idx" ON "bookings" USING btree ("email");
  CREATE INDEX "bookings_email_issue_handled_idx" ON "bookings" USING btree ("email_issue_handled");
  CREATE INDEX "bookings_updated_at_idx" ON "bookings" USING btree ("updated_at");
  CREATE INDEX "bookings_created_at_idx" ON "bookings" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_bookings_fk" FOREIGN KEY ("bookings_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_bookings_id_idx" ON "payload_locked_documents_rels" USING btree ("bookings_id");`)
}

// Generated with DROP TABLE … CASCADE FIRST: the cascade already removed the
// lock table's foreign key, and dropping it by name then failed (seen on a
// database from main, 18.12.2026). The foreign key goes first, then the table.
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_bookings_fk";
  DROP INDEX "payload_locked_documents_rels_bookings_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "bookings_id";
  DROP TABLE "bookings";
  DROP TYPE "public"."enum_bookings_status";
  DROP TYPE "public"."enum_bookings_locale";`)
}
