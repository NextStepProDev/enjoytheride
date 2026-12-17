import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "gallery_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_medium_url" varchar,
  	"sizes_medium_width" numeric,
  	"sizes_medium_height" numeric,
  	"sizes_medium_mime_type" varchar,
  	"sizes_medium_filesize" numeric,
  	"sizes_medium_filename" varchar
  );
  
  CREATE TABLE "gallery_photos_locales" (
  	"alt" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "why_us_page_reasons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer
  );
  
  CREATE TABLE "why_us_page_reasons_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "why_us_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "why_us_page_locales" (
  	"heading" varchar,
  	"intro" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "faq_page_questions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "faq_page_questions_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "faq_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "faq_page_locales" (
  	"heading" varchar,
  	"intro" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "about_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "about_page_locales" (
  	"heading" varchar,
  	"intro" varchar,
  	"content" jsonb,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "contact_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "contact_page_locales" (
  	"heading" varchar,
  	"content" jsonb,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "terms_of_participation" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"effective_from" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "terms_of_participation_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_terms_of_participation_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_effective_from" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_terms_of_participation_v_locales" (
  	"version_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "financial_guarantee" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"effective_from" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "financial_guarantee_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_financial_guarantee_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_effective_from" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_financial_guarantee_v_locales" (
  	"version_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "terms_of_service" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"effective_from" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "terms_of_service_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_terms_of_service_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_effective_from" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_terms_of_service_v_locales" (
  	"version_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gallery_photos_id" integer;
  ALTER TABLE "gallery_photos_locales" ADD CONSTRAINT "gallery_photos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "why_us_page_reasons" ADD CONSTRAINT "why_us_page_reasons_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "why_us_page_reasons" ADD CONSTRAINT "why_us_page_reasons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."why_us_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "why_us_page_reasons_locales" ADD CONSTRAINT "why_us_page_reasons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."why_us_page_reasons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "why_us_page_locales" ADD CONSTRAINT "why_us_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."why_us_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "faq_page_questions" ADD CONSTRAINT "faq_page_questions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."faq_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "faq_page_questions_locales" ADD CONSTRAINT "faq_page_questions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."faq_page_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "faq_page_locales" ADD CONSTRAINT "faq_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."faq_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page" ADD CONSTRAINT "about_page_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page_locales" ADD CONSTRAINT "about_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "contact_page_locales" ADD CONSTRAINT "contact_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."contact_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "terms_of_participation_locales" ADD CONSTRAINT "terms_of_participation_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."terms_of_participation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_terms_of_participation_v_locales" ADD CONSTRAINT "_terms_of_participation_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_terms_of_participation_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "financial_guarantee_locales" ADD CONSTRAINT "financial_guarantee_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."financial_guarantee"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_financial_guarantee_v_locales" ADD CONSTRAINT "_financial_guarantee_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_financial_guarantee_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "terms_of_service_locales" ADD CONSTRAINT "terms_of_service_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."terms_of_service"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_terms_of_service_v_locales" ADD CONSTRAINT "_terms_of_service_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_terms_of_service_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "gallery_photos_updated_at_idx" ON "gallery_photos" USING btree ("updated_at");
  CREATE INDEX "gallery_photos_created_at_idx" ON "gallery_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "gallery_photos_filename_idx" ON "gallery_photos" USING btree ("filename");
  CREATE INDEX "gallery_photos_sizes_medium_sizes_medium_filename_idx" ON "gallery_photos" USING btree ("sizes_medium_filename");
  CREATE UNIQUE INDEX "gallery_photos_locales_locale_parent_id_unique" ON "gallery_photos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "gallery_photos_locales_parent_id_idx" ON "gallery_photos_locales" USING btree ("_parent_id");
  CREATE INDEX "why_us_page_reasons_order_idx" ON "why_us_page_reasons" USING btree ("_order");
  CREATE INDEX "why_us_page_reasons_parent_id_idx" ON "why_us_page_reasons" USING btree ("_parent_id");
  CREATE INDEX "why_us_page_reasons_image_idx" ON "why_us_page_reasons" USING btree ("image_id");
  CREATE UNIQUE INDEX "why_us_page_reasons_locales_locale_parent_id_unique" ON "why_us_page_reasons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "why_us_page_reasons_locales_parent_id_idx" ON "why_us_page_reasons_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "why_us_page_locales_locale_parent_id_unique" ON "why_us_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "why_us_page_locales_parent_id_idx" ON "why_us_page_locales" USING btree ("_parent_id");
  CREATE INDEX "faq_page_questions_order_idx" ON "faq_page_questions" USING btree ("_order");
  CREATE INDEX "faq_page_questions_parent_id_idx" ON "faq_page_questions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "faq_page_questions_locales_locale_parent_id_unique" ON "faq_page_questions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "faq_page_questions_locales_parent_id_idx" ON "faq_page_questions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "faq_page_locales_locale_parent_id_unique" ON "faq_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "faq_page_locales_parent_id_idx" ON "faq_page_locales" USING btree ("_parent_id");
  CREATE INDEX "about_page_photo_idx" ON "about_page" USING btree ("photo_id");
  CREATE UNIQUE INDEX "about_page_locales_locale_parent_id_unique" ON "about_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_page_locales_parent_id_idx" ON "about_page_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "contact_page_locales_locale_parent_id_unique" ON "contact_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "contact_page_locales_parent_id_idx" ON "contact_page_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "terms_of_participation_locales_locale_parent_id_unique" ON "terms_of_participation_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "terms_of_participation_locales_parent_id_idx" ON "terms_of_participation_locales" USING btree ("_parent_id");
  CREATE INDEX "_terms_of_participation_v_created_at_idx" ON "_terms_of_participation_v" USING btree ("created_at");
  CREATE INDEX "_terms_of_participation_v_updated_at_idx" ON "_terms_of_participation_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_terms_of_participation_v_locales_locale_parent_id_unique" ON "_terms_of_participation_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_terms_of_participation_v_locales_parent_id_idx" ON "_terms_of_participation_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "financial_guarantee_locales_locale_parent_id_unique" ON "financial_guarantee_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "financial_guarantee_locales_parent_id_idx" ON "financial_guarantee_locales" USING btree ("_parent_id");
  CREATE INDEX "_financial_guarantee_v_created_at_idx" ON "_financial_guarantee_v" USING btree ("created_at");
  CREATE INDEX "_financial_guarantee_v_updated_at_idx" ON "_financial_guarantee_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_financial_guarantee_v_locales_locale_parent_id_unique" ON "_financial_guarantee_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_financial_guarantee_v_locales_parent_id_idx" ON "_financial_guarantee_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "terms_of_service_locales_locale_parent_id_unique" ON "terms_of_service_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "terms_of_service_locales_parent_id_idx" ON "terms_of_service_locales" USING btree ("_parent_id");
  CREATE INDEX "_terms_of_service_v_created_at_idx" ON "_terms_of_service_v" USING btree ("created_at");
  CREATE INDEX "_terms_of_service_v_updated_at_idx" ON "_terms_of_service_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_terms_of_service_v_locales_locale_parent_id_unique" ON "_terms_of_service_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_terms_of_service_v_locales_parent_id_idx" ON "_terms_of_service_v_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gallery_photos_fk" FOREIGN KEY ("gallery_photos_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_gallery_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("gallery_photos_id");`)
}

// Edited by hand: `DROP TABLE "gallery_photos" CASCADE` above already drops the
// foreign key from payload_locked_documents_rels, so the generated DROP
// CONSTRAINT / DROP INDEX failed (tried 17.12.2026) — hence IF EXISTS.
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "gallery_photos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gallery_photos_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "why_us_page_reasons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "why_us_page_reasons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "why_us_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "why_us_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faq_page_questions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faq_page_questions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faq_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "faq_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "about_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "contact_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "contact_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "terms_of_participation" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "terms_of_participation_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_terms_of_participation_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_terms_of_participation_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_guarantee" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_guarantee_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_guarantee_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_financial_guarantee_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "terms_of_service" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "terms_of_service_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_terms_of_service_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_terms_of_service_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "gallery_photos" CASCADE;
  DROP TABLE "gallery_photos_locales" CASCADE;
  DROP TABLE "why_us_page_reasons" CASCADE;
  DROP TABLE "why_us_page_reasons_locales" CASCADE;
  DROP TABLE "why_us_page" CASCADE;
  DROP TABLE "why_us_page_locales" CASCADE;
  DROP TABLE "faq_page_questions" CASCADE;
  DROP TABLE "faq_page_questions_locales" CASCADE;
  DROP TABLE "faq_page" CASCADE;
  DROP TABLE "faq_page_locales" CASCADE;
  DROP TABLE "about_page" CASCADE;
  DROP TABLE "about_page_locales" CASCADE;
  DROP TABLE "contact_page" CASCADE;
  DROP TABLE "contact_page_locales" CASCADE;
  DROP TABLE "terms_of_participation" CASCADE;
  DROP TABLE "terms_of_participation_locales" CASCADE;
  DROP TABLE "_terms_of_participation_v" CASCADE;
  DROP TABLE "_terms_of_participation_v_locales" CASCADE;
  DROP TABLE "financial_guarantee" CASCADE;
  DROP TABLE "financial_guarantee_locales" CASCADE;
  DROP TABLE "_financial_guarantee_v" CASCADE;
  DROP TABLE "_financial_guarantee_v_locales" CASCADE;
  DROP TABLE "terms_of_service" CASCADE;
  DROP TABLE "terms_of_service_locales" CASCADE;
  DROP TABLE "_terms_of_service_v" CASCADE;
  DROP TABLE "_terms_of_service_v_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gallery_photos_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_gallery_photos_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "gallery_photos_id";`)
}
