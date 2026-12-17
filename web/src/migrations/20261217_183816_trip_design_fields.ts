import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_trips_kind" AS ENUM('road', 'gravel');
  CREATE TYPE "public"."enum_trips_booking_status" AS ENUM('open', 'last_places', 'full');
  CREATE TYPE "public"."enum__trips_v_version_kind" AS ENUM('road', 'gravel');
  CREATE TYPE "public"."enum__trips_v_version_booking_status" AS ENUM('open', 'last_places', 'full');
  ALTER TABLE "trips_days" ADD COLUMN "distance_km" numeric;
  ALTER TABLE "trips_days" ADD COLUMN "elevation_gain_m" numeric;
  ALTER TABLE "trips" ADD COLUMN "kind" "enum_trips_kind";
  ALTER TABLE "trips" ADD COLUMN "booking_status" "enum_trips_booking_status" DEFAULT 'open';
  ALTER TABLE "trips" ADD COLUMN "route_map_id" integer;
  ALTER TABLE "trips_locales" ADD COLUMN "included" varchar;
  ALTER TABLE "trips_locales" ADD COLUMN "excluded" varchar;
  ALTER TABLE "_trips_v_version_days" ADD COLUMN "distance_km" numeric;
  ALTER TABLE "_trips_v_version_days" ADD COLUMN "elevation_gain_m" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_kind" "enum__trips_v_version_kind";
  ALTER TABLE "_trips_v" ADD COLUMN "version_booking_status" "enum__trips_v_version_booking_status" DEFAULT 'open';
  ALTER TABLE "_trips_v" ADD COLUMN "version_route_map_id" integer;
  ALTER TABLE "_trips_v_locales" ADD COLUMN "version_included" varchar;
  ALTER TABLE "_trips_v_locales" ADD COLUMN "version_excluded" varchar;
  ALTER TABLE "trips" ADD CONSTRAINT "trips_route_map_id_media_id_fk" FOREIGN KEY ("route_map_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_trips_v" ADD CONSTRAINT "_trips_v_version_route_map_id_media_id_fk" FOREIGN KEY ("version_route_map_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "trips_route_map_idx" ON "trips" USING btree ("route_map_id");
  CREATE INDEX "_trips_v_version_version_route_map_idx" ON "_trips_v" USING btree ("version_route_map_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trips" DROP CONSTRAINT "trips_route_map_id_media_id_fk";
  
  ALTER TABLE "_trips_v" DROP CONSTRAINT "_trips_v_version_route_map_id_media_id_fk";
  
  DROP INDEX "trips_route_map_idx";
  DROP INDEX "_trips_v_version_version_route_map_idx";
  ALTER TABLE "trips_days" DROP COLUMN "distance_km";
  ALTER TABLE "trips_days" DROP COLUMN "elevation_gain_m";
  ALTER TABLE "trips" DROP COLUMN "kind";
  ALTER TABLE "trips" DROP COLUMN "booking_status";
  ALTER TABLE "trips" DROP COLUMN "route_map_id";
  ALTER TABLE "trips_locales" DROP COLUMN "included";
  ALTER TABLE "trips_locales" DROP COLUMN "excluded";
  ALTER TABLE "_trips_v_version_days" DROP COLUMN "distance_km";
  ALTER TABLE "_trips_v_version_days" DROP COLUMN "elevation_gain_m";
  ALTER TABLE "_trips_v" DROP COLUMN "version_kind";
  ALTER TABLE "_trips_v" DROP COLUMN "version_booking_status";
  ALTER TABLE "_trips_v" DROP COLUMN "version_route_map_id";
  ALTER TABLE "_trips_v_locales" DROP COLUMN "version_included";
  ALTER TABLE "_trips_v_locales" DROP COLUMN "version_excluded";
  DROP TYPE "public"."enum_trips_kind";
  DROP TYPE "public"."enum_trips_booking_status";
  DROP TYPE "public"."enum__trips_v_version_kind";
  DROP TYPE "public"."enum__trips_v_version_booking_status";`)
}
