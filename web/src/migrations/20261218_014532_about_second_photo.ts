import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_page" ADD COLUMN "second_photo_id" integer;
  ALTER TABLE "_about_page_v" ADD COLUMN "version_second_photo_id" integer;
  ALTER TABLE "about_page" ADD CONSTRAINT "about_page_second_photo_id_media_id_fk" FOREIGN KEY ("second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v" ADD CONSTRAINT "_about_page_v_version_second_photo_id_media_id_fk" FOREIGN KEY ("version_second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "about_page_second_photo_idx" ON "about_page" USING btree ("second_photo_id");
  CREATE INDEX "_about_page_v_version_version_second_photo_idx" ON "_about_page_v" USING btree ("version_second_photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "about_page" DROP CONSTRAINT "about_page_second_photo_id_media_id_fk";
  
  ALTER TABLE "_about_page_v" DROP CONSTRAINT "_about_page_v_version_second_photo_id_media_id_fk";
  
  DROP INDEX "about_page_second_photo_idx";
  DROP INDEX "_about_page_v_version_version_second_photo_idx";
  ALTER TABLE "about_page" DROP COLUMN "second_photo_id";
  ALTER TABLE "_about_page_v" DROP COLUMN "version_second_photo_id";`)
}
