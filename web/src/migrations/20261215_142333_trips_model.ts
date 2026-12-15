import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "trips_days" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "trips_days_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "trips_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "_trips_v_version_days" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_trips_v_version_days_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_trips_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  ALTER TABLE "trips" ADD COLUMN "price" numeric;
  ALTER TABLE "trips" ADD COLUMN "deposit" numeric;
  ALTER TABLE "trips" ADD COLUMN "places" numeric;
  ALTER TABLE "trips" ADD COLUMN "distance_km" numeric;
  ALTER TABLE "trips" ADD COLUMN "elevation_gain_m" numeric;
  ALTER TABLE "trips" ADD COLUMN "cover_id" integer;
  ALTER TABLE "trips_locales" ADD COLUMN "region" varchar;
  ALTER TABLE "trips_locales" ADD COLUMN "description" jsonb;
  ALTER TABLE "trips_locales" ADD COLUMN "route" jsonb;
  ALTER TABLE "_trips_v" ADD COLUMN "version_price" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_deposit" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_places" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_distance_km" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_elevation_gain_m" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_cover_id" integer;
  ALTER TABLE "_trips_v_locales" ADD COLUMN "version_region" varchar;
  ALTER TABLE "_trips_v_locales" ADD COLUMN "version_description" jsonb;
  ALTER TABLE "_trips_v_locales" ADD COLUMN "version_route" jsonb;
  ALTER TABLE "trips_days" ADD CONSTRAINT "trips_days_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trips_days_locales" ADD CONSTRAINT "trips_days_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."trips_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trips_rels" ADD CONSTRAINT "trips_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trips_rels" ADD CONSTRAINT "trips_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_trips_v_version_days" ADD CONSTRAINT "_trips_v_version_days_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_trips_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_trips_v_version_days_locales" ADD CONSTRAINT "_trips_v_version_days_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_trips_v_version_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_trips_v_rels" ADD CONSTRAINT "_trips_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_trips_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_trips_v_rels" ADD CONSTRAINT "_trips_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "trips_days_order_idx" ON "trips_days" USING btree ("_order");
  CREATE INDEX "trips_days_parent_id_idx" ON "trips_days" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "trips_days_locales_locale_parent_id_unique" ON "trips_days_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "trips_days_locales_parent_id_idx" ON "trips_days_locales" USING btree ("_parent_id");
  CREATE INDEX "trips_rels_order_idx" ON "trips_rels" USING btree ("order");
  CREATE INDEX "trips_rels_parent_idx" ON "trips_rels" USING btree ("parent_id");
  CREATE INDEX "trips_rels_path_idx" ON "trips_rels" USING btree ("path");
  CREATE INDEX "trips_rels_media_id_idx" ON "trips_rels" USING btree ("media_id");
  CREATE INDEX "_trips_v_version_days_order_idx" ON "_trips_v_version_days" USING btree ("_order");
  CREATE INDEX "_trips_v_version_days_parent_id_idx" ON "_trips_v_version_days" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_trips_v_version_days_locales_locale_parent_id_unique" ON "_trips_v_version_days_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_trips_v_version_days_locales_parent_id_idx" ON "_trips_v_version_days_locales" USING btree ("_parent_id");
  CREATE INDEX "_trips_v_rels_order_idx" ON "_trips_v_rels" USING btree ("order");
  CREATE INDEX "_trips_v_rels_parent_idx" ON "_trips_v_rels" USING btree ("parent_id");
  CREATE INDEX "_trips_v_rels_path_idx" ON "_trips_v_rels" USING btree ("path");
  CREATE INDEX "_trips_v_rels_media_id_idx" ON "_trips_v_rels" USING btree ("media_id");
  ALTER TABLE "trips" ADD CONSTRAINT "trips_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_trips_v" ADD CONSTRAINT "_trips_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "trips_cover_idx" ON "trips" USING btree ("cover_id");
  CREATE INDEX "_trips_v_version_version_cover_idx" ON "_trips_v" USING btree ("version_cover_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trips_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trips_days_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trips_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_trips_v_version_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_trips_v_version_days_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_trips_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "trips_days" CASCADE;
  DROP TABLE "trips_days_locales" CASCADE;
  DROP TABLE "trips_rels" CASCADE;
  DROP TABLE "_trips_v_version_days" CASCADE;
  DROP TABLE "_trips_v_version_days_locales" CASCADE;
  DROP TABLE "_trips_v_rels" CASCADE;
  ALTER TABLE "trips" DROP CONSTRAINT "trips_cover_id_media_id_fk";
  
  ALTER TABLE "_trips_v" DROP CONSTRAINT "_trips_v_version_cover_id_media_id_fk";
  
  DROP INDEX "trips_cover_idx";
  DROP INDEX "_trips_v_version_version_cover_idx";
  ALTER TABLE "trips" DROP COLUMN "price";
  ALTER TABLE "trips" DROP COLUMN "deposit";
  ALTER TABLE "trips" DROP COLUMN "places";
  ALTER TABLE "trips" DROP COLUMN "distance_km";
  ALTER TABLE "trips" DROP COLUMN "elevation_gain_m";
  ALTER TABLE "trips" DROP COLUMN "cover_id";
  ALTER TABLE "trips_locales" DROP COLUMN "region";
  ALTER TABLE "trips_locales" DROP COLUMN "description";
  ALTER TABLE "trips_locales" DROP COLUMN "route";
  ALTER TABLE "_trips_v" DROP COLUMN "version_price";
  ALTER TABLE "_trips_v" DROP COLUMN "version_deposit";
  ALTER TABLE "_trips_v" DROP COLUMN "version_places";
  ALTER TABLE "_trips_v" DROP COLUMN "version_distance_km";
  ALTER TABLE "_trips_v" DROP COLUMN "version_elevation_gain_m";
  ALTER TABLE "_trips_v" DROP COLUMN "version_cover_id";
  ALTER TABLE "_trips_v_locales" DROP COLUMN "version_region";
  ALTER TABLE "_trips_v_locales" DROP COLUMN "version_description";
  ALTER TABLE "_trips_v_locales" DROP COLUMN "version_route";`)
}
