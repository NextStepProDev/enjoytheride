import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bookings" ADD COLUMN "deposit_percent" numeric;
  ALTER TABLE "trips" ADD COLUMN "min_participants" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_min_participants" numeric;
  ALTER TABLE "site_config" ADD COLUMN "deposit_percent" numeric DEFAULT 30 NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bookings" DROP COLUMN "deposit_percent";
  ALTER TABLE "trips" DROP COLUMN "min_participants";
  ALTER TABLE "_trips_v" DROP COLUMN "version_min_participants";
  ALTER TABLE "site_config" DROP COLUMN "deposit_percent";`)
}
