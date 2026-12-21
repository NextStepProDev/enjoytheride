import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bookings" ADD COLUMN "house_number" varchar;
  ALTER TABLE "bookings" ADD COLUMN "apartment_number" varchar;
  ALTER TABLE "bookings" ADD COLUMN "emergency_name" varchar;
  ALTER TABLE "bookings" ADD COLUMN "emergency_phone" varchar;
  ALTER TABLE "bookings" ADD COLUMN "invoice_name" varchar;
  ALTER TABLE "bookings" ADD COLUMN "invoice_street" varchar;
  ALTER TABLE "bookings" ADD COLUMN "invoice_postal_code" varchar;
  ALTER TABLE "bookings" ADD COLUMN "invoice_city" varchar;
  ALTER TABLE "bookings" ADD COLUMN "invoice_nip" varchar;
  ALTER TABLE "bookings" ADD COLUMN "discount_code" varchar;
  ALTER TABLE "bookings" ADD COLUMN "image_consent_text" varchar;
  ALTER TABLE "bookings" ADD COLUMN "image_consent_date" timestamp(3) with time zone;
  ALTER TABLE "bookings" ADD COLUMN "image_consent_withdrawn_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bookings" DROP COLUMN "house_number";
  ALTER TABLE "bookings" DROP COLUMN "apartment_number";
  ALTER TABLE "bookings" DROP COLUMN "emergency_name";
  ALTER TABLE "bookings" DROP COLUMN "emergency_phone";
  ALTER TABLE "bookings" DROP COLUMN "invoice_name";
  ALTER TABLE "bookings" DROP COLUMN "invoice_street";
  ALTER TABLE "bookings" DROP COLUMN "invoice_postal_code";
  ALTER TABLE "bookings" DROP COLUMN "invoice_city";
  ALTER TABLE "bookings" DROP COLUMN "invoice_nip";
  ALTER TABLE "bookings" DROP COLUMN "discount_code";
  ALTER TABLE "bookings" DROP COLUMN "image_consent_text";
  ALTER TABLE "bookings" DROP COLUMN "image_consent_date";
  ALTER TABLE "bookings" DROP COLUMN "image_consent_withdrawn_at";`)
}
