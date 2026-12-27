import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trips" DROP COLUMN "deposit";
  ALTER TABLE "_trips_v" DROP COLUMN "version_deposit";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trips" ADD COLUMN "deposit" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_deposit" numeric;`)
}
