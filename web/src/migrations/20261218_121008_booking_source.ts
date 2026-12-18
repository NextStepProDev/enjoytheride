import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_bookings_source" AS ENUM('google', 'instagram', 'facebook', 'friend', 'returning', 'other');
  ALTER TABLE "bookings" ADD COLUMN "source" "enum_bookings_source";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bookings" DROP COLUMN "source";
  DROP TYPE "public"."enum_bookings_source";`)
}
