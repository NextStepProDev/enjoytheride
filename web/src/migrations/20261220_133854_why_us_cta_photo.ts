import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "why_us_page" ADD COLUMN "cta_photo_id" integer;
  ALTER TABLE "_why_us_page_v" ADD COLUMN "version_cta_photo_id" integer;
  ALTER TABLE "why_us_page" ADD CONSTRAINT "why_us_page_cta_photo_id_media_id_fk" FOREIGN KEY ("cta_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_why_us_page_v" ADD CONSTRAINT "_why_us_page_v_version_cta_photo_id_media_id_fk" FOREIGN KEY ("version_cta_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "why_us_page_cta_photo_idx" ON "why_us_page" USING btree ("cta_photo_id");
  CREATE INDEX "_why_us_page_v_version_version_cta_photo_idx" ON "_why_us_page_v" USING btree ("version_cta_photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "why_us_page" DROP CONSTRAINT "why_us_page_cta_photo_id_media_id_fk";
  
  ALTER TABLE "_why_us_page_v" DROP CONSTRAINT "_why_us_page_v_version_cta_photo_id_media_id_fk";
  
  DROP INDEX "why_us_page_cta_photo_idx";
  DROP INDEX "_why_us_page_v_version_version_cta_photo_idx";
  ALTER TABLE "why_us_page" DROP COLUMN "cta_photo_id";
  ALTER TABLE "_why_us_page_v" DROP COLUMN "version_cta_photo_id";`)
}
