import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_config" ADD COLUMN "company_name" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_street" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_postal_code" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_city" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_nip" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_regon" varchar;
  ALTER TABLE "site_config" ADD COLUMN "company_tourism_register" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_config" DROP COLUMN "company_name";
  ALTER TABLE "site_config" DROP COLUMN "company_street";
  ALTER TABLE "site_config" DROP COLUMN "company_postal_code";
  ALTER TABLE "site_config" DROP COLUMN "company_city";
  ALTER TABLE "site_config" DROP COLUMN "company_nip";
  ALTER TABLE "site_config" DROP COLUMN "company_regon";
  ALTER TABLE "site_config" DROP COLUMN "company_tourism_register";`)
}
