import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_messages_topic" AS ENUM('trip', 'other');
  CREATE TYPE "public"."enum_messages_status" AS ENUM('new', 'in-progress', 'resolved');
  CREATE TYPE "public"."enum_messages_locale" AS ENUM('pl', 'en');
  CREATE TABLE "messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"phone" varchar,
  	"topic" "enum_messages_topic",
  	"trip_id" integer,
  	"message" varchar NOT NULL,
  	"notes" varchar,
  	"status" "enum_messages_status" DEFAULT 'new' NOT NULL,
  	"email_issue" varchar,
  	"locale" "enum_messages_locale" DEFAULT 'pl' NOT NULL,
  	"consent_text" varchar NOT NULL,
  	"consent_date" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "messages_id" integer;
  ALTER TABLE "messages" ADD CONSTRAINT "messages_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "messages_trip_idx" ON "messages" USING btree ("trip_id");
  CREATE INDEX "messages_status_idx" ON "messages" USING btree ("status");
  CREATE INDEX "messages_updated_at_idx" ON "messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "messages" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_messages_fk" FOREIGN KEY ("messages_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("messages_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Hand-ordered (the generated one failed on a database from main): the
  // panel's lock table lets go of `messages` FIRST — `DROP TABLE … CASCADE`
  // had already taken its foreign key, and the next line asked to drop it
  // again ("constraint … does not exist").
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_messages_fk";
  DROP INDEX "payload_locked_documents_rels_messages_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "messages_id";
  DROP TABLE "messages" CASCADE;
  DROP TYPE "public"."enum_messages_topic";
  DROP TYPE "public"."enum_messages_status";
  DROP TYPE "public"."enum_messages_locale";`)
}
