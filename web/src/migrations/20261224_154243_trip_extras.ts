import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "bookings_extras" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"option" varchar,
  	"price" numeric DEFAULT 0 NOT NULL,
  	"label" varchar
  );
  
  CREATE TABLE "trips_extras" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"extra_id" integer,
  	"price" numeric
  );
  
  CREATE TABLE "_trips_v_version_extras" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"extra_id" integer,
  	"price" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "extras_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "extras_options_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "extras" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"price" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "extras_locales" (
  	"name" varchar NOT NULL,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "extras_id" integer;
  ALTER TABLE "bookings_extras" ADD CONSTRAINT "bookings_extras_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trips_extras" ADD CONSTRAINT "trips_extras_extra_id_extras_id_fk" FOREIGN KEY ("extra_id") REFERENCES "public"."extras"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "trips_extras" ADD CONSTRAINT "trips_extras_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_trips_v_version_extras" ADD CONSTRAINT "_trips_v_version_extras_extra_id_extras_id_fk" FOREIGN KEY ("extra_id") REFERENCES "public"."extras"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_trips_v_version_extras" ADD CONSTRAINT "_trips_v_version_extras_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_trips_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "extras_options" ADD CONSTRAINT "extras_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."extras"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "extras_options_locales" ADD CONSTRAINT "extras_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."extras_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "extras_locales" ADD CONSTRAINT "extras_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."extras"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "bookings_extras_order_idx" ON "bookings_extras" USING btree ("_order");
  CREATE INDEX "bookings_extras_parent_id_idx" ON "bookings_extras" USING btree ("_parent_id");
  CREATE INDEX "trips_extras_order_idx" ON "trips_extras" USING btree ("_order");
  CREATE INDEX "trips_extras_parent_id_idx" ON "trips_extras" USING btree ("_parent_id");
  CREATE INDEX "trips_extras_extra_idx" ON "trips_extras" USING btree ("extra_id");
  CREATE INDEX "_trips_v_version_extras_order_idx" ON "_trips_v_version_extras" USING btree ("_order");
  CREATE INDEX "_trips_v_version_extras_parent_id_idx" ON "_trips_v_version_extras" USING btree ("_parent_id");
  CREATE INDEX "_trips_v_version_extras_extra_idx" ON "_trips_v_version_extras" USING btree ("extra_id");
  CREATE INDEX "extras_options_order_idx" ON "extras_options" USING btree ("_order");
  CREATE INDEX "extras_options_parent_id_idx" ON "extras_options" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "extras_options_locales_locale_parent_id_unique" ON "extras_options_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "extras_options_locales_parent_id_idx" ON "extras_options_locales" USING btree ("_parent_id");
  CREATE INDEX "extras_updated_at_idx" ON "extras" USING btree ("updated_at");
  CREATE INDEX "extras_created_at_idx" ON "extras" USING btree ("created_at");
  CREATE UNIQUE INDEX "extras_locales_locale_parent_id_unique" ON "extras_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "extras_locales_parent_id_idx" ON "extras_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_extras_fk" FOREIGN KEY ("extras_id") REFERENCES "public"."extras"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_extras_id_idx" ON "payload_locked_documents_rels" USING btree ("extras_id");`)
}

// The generated order was wrong: `DROP TABLE "extras" CASCADE` takes the
// constraint with it, and dropping it afterwards failed. Hence it goes first.
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_extras_fk";
  DROP INDEX "payload_locked_documents_rels_extras_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "extras_id";
   ALTER TABLE "bookings_extras" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trips_extras" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_trips_v_version_extras" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "extras_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "extras_options_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "extras" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "extras_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "bookings_extras" CASCADE;
  DROP TABLE "trips_extras" CASCADE;
  DROP TABLE "_trips_v_version_extras" CASCADE;
  DROP TABLE "extras_options" CASCADE;
  DROP TABLE "extras_options_locales" CASCADE;
  DROP TABLE "extras" CASCADE;
  DROP TABLE "extras_locales" CASCADE;`)
}
