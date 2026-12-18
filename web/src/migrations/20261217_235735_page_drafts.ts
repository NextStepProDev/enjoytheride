import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_why_us_page_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__why_us_page_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__why_us_page_v_published_locale" AS ENUM('pl', 'en');
  CREATE TYPE "public"."enum_faq_page_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faq_page_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__faq_page_v_published_locale" AS ENUM('pl', 'en');
  CREATE TYPE "public"."enum_about_page_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__about_page_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__about_page_v_published_locale" AS ENUM('pl', 'en');
  CREATE TYPE "public"."enum_contact_page_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__contact_page_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__contact_page_v_published_locale" AS ENUM('pl', 'en');
  CREATE TABLE "_why_us_page_v_version_reasons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_why_us_page_v_version_reasons_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_why_us_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version__status" "enum__why_us_page_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__why_us_page_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_why_us_page_v_locales" (
  	"version_heading" varchar,
  	"version_intro" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_faq_page_v_version_questions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_faq_page_v_version_questions_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_faq_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version__status" "enum__faq_page_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__faq_page_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_faq_page_v_locales" (
  	"version_heading" varchar,
  	"version_intro" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_about_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_photo_id" integer,
  	"version__status" "enum__about_page_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__about_page_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_about_page_v_locales" (
  	"version_heading" varchar,
  	"version_intro" varchar,
  	"version_content" jsonb,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_contact_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version__status" "enum__contact_page_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__contact_page_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_contact_page_v_locales" (
  	"version_heading" varchar,
  	"version_content" jsonb,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "why_us_page" ADD COLUMN "_status" "enum_why_us_page_status" DEFAULT 'draft';
  ALTER TABLE "faq_page" ADD COLUMN "_status" "enum_faq_page_status" DEFAULT 'draft';
  ALTER TABLE "about_page" ADD COLUMN "_status" "enum_about_page_status" DEFAULT 'draft';
  ALTER TABLE "contact_page" ADD COLUMN "_status" "enum_contact_page_status" DEFAULT 'draft';
  -- Added by hand: every row that exists was already public (no drafts until
  -- now). Left at the column's default ('draft'), the REST API's
  -- publishedOrAdmin would hide live text from visitors.
  UPDATE "why_us_page" SET "_status" = 'published';
  UPDATE "faq_page" SET "_status" = 'published';
  UPDATE "about_page" SET "_status" = 'published';
  UPDATE "contact_page" SET "_status" = 'published';
  ALTER TABLE "_why_us_page_v_version_reasons" ADD CONSTRAINT "_why_us_page_v_version_reasons_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_why_us_page_v_version_reasons" ADD CONSTRAINT "_why_us_page_v_version_reasons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_why_us_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_why_us_page_v_version_reasons_locales" ADD CONSTRAINT "_why_us_page_v_version_reasons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_why_us_page_v_version_reasons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_why_us_page_v_locales" ADD CONSTRAINT "_why_us_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_why_us_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_faq_page_v_version_questions" ADD CONSTRAINT "_faq_page_v_version_questions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_faq_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_faq_page_v_version_questions_locales" ADD CONSTRAINT "_faq_page_v_version_questions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_faq_page_v_version_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_faq_page_v_locales" ADD CONSTRAINT "_faq_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_faq_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v" ADD CONSTRAINT "_about_page_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_locales" ADD CONSTRAINT "_about_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_contact_page_v_locales" ADD CONSTRAINT "_contact_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_contact_page_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "_why_us_page_v_version_reasons_order_idx" ON "_why_us_page_v_version_reasons" USING btree ("_order");
  CREATE INDEX "_why_us_page_v_version_reasons_parent_id_idx" ON "_why_us_page_v_version_reasons" USING btree ("_parent_id");
  CREATE INDEX "_why_us_page_v_version_reasons_image_idx" ON "_why_us_page_v_version_reasons" USING btree ("image_id");
  CREATE UNIQUE INDEX "_why_us_page_v_version_reasons_locales_locale_parent_id_uniq" ON "_why_us_page_v_version_reasons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_why_us_page_v_version_reasons_locales_parent_id_idx" ON "_why_us_page_v_version_reasons_locales" USING btree ("_parent_id");
  CREATE INDEX "_why_us_page_v_version_version__status_idx" ON "_why_us_page_v" USING btree ("version__status");
  CREATE INDEX "_why_us_page_v_created_at_idx" ON "_why_us_page_v" USING btree ("created_at");
  CREATE INDEX "_why_us_page_v_updated_at_idx" ON "_why_us_page_v" USING btree ("updated_at");
  CREATE INDEX "_why_us_page_v_snapshot_idx" ON "_why_us_page_v" USING btree ("snapshot");
  CREATE INDEX "_why_us_page_v_published_locale_idx" ON "_why_us_page_v" USING btree ("published_locale");
  CREATE INDEX "_why_us_page_v_latest_idx" ON "_why_us_page_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_why_us_page_v_locales_locale_parent_id_unique" ON "_why_us_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_why_us_page_v_locales_parent_id_idx" ON "_why_us_page_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_faq_page_v_version_questions_order_idx" ON "_faq_page_v_version_questions" USING btree ("_order");
  CREATE INDEX "_faq_page_v_version_questions_parent_id_idx" ON "_faq_page_v_version_questions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_faq_page_v_version_questions_locales_locale_parent_id_uniqu" ON "_faq_page_v_version_questions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_faq_page_v_version_questions_locales_parent_id_idx" ON "_faq_page_v_version_questions_locales" USING btree ("_parent_id");
  CREATE INDEX "_faq_page_v_version_version__status_idx" ON "_faq_page_v" USING btree ("version__status");
  CREATE INDEX "_faq_page_v_created_at_idx" ON "_faq_page_v" USING btree ("created_at");
  CREATE INDEX "_faq_page_v_updated_at_idx" ON "_faq_page_v" USING btree ("updated_at");
  CREATE INDEX "_faq_page_v_snapshot_idx" ON "_faq_page_v" USING btree ("snapshot");
  CREATE INDEX "_faq_page_v_published_locale_idx" ON "_faq_page_v" USING btree ("published_locale");
  CREATE INDEX "_faq_page_v_latest_idx" ON "_faq_page_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_faq_page_v_locales_locale_parent_id_unique" ON "_faq_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_faq_page_v_locales_parent_id_idx" ON "_faq_page_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_version_photo_idx" ON "_about_page_v" USING btree ("version_photo_id");
  CREATE INDEX "_about_page_v_version_version__status_idx" ON "_about_page_v" USING btree ("version__status");
  CREATE INDEX "_about_page_v_created_at_idx" ON "_about_page_v" USING btree ("created_at");
  CREATE INDEX "_about_page_v_updated_at_idx" ON "_about_page_v" USING btree ("updated_at");
  CREATE INDEX "_about_page_v_snapshot_idx" ON "_about_page_v" USING btree ("snapshot");
  CREATE INDEX "_about_page_v_published_locale_idx" ON "_about_page_v" USING btree ("published_locale");
  CREATE INDEX "_about_page_v_latest_idx" ON "_about_page_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_about_page_v_locales_locale_parent_id_unique" ON "_about_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_about_page_v_locales_parent_id_idx" ON "_about_page_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_contact_page_v_version_version__status_idx" ON "_contact_page_v" USING btree ("version__status");
  CREATE INDEX "_contact_page_v_created_at_idx" ON "_contact_page_v" USING btree ("created_at");
  CREATE INDEX "_contact_page_v_updated_at_idx" ON "_contact_page_v" USING btree ("updated_at");
  CREATE INDEX "_contact_page_v_snapshot_idx" ON "_contact_page_v" USING btree ("snapshot");
  CREATE INDEX "_contact_page_v_published_locale_idx" ON "_contact_page_v" USING btree ("published_locale");
  CREATE INDEX "_contact_page_v_latest_idx" ON "_contact_page_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_contact_page_v_locales_locale_parent_id_unique" ON "_contact_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_contact_page_v_locales_parent_id_idx" ON "_contact_page_v_locales" USING btree ("_parent_id");
  CREATE INDEX "why_us_page__status_idx" ON "why_us_page" USING btree ("_status");
  CREATE INDEX "faq_page__status_idx" ON "faq_page" USING btree ("_status");
  CREATE INDEX "about_page__status_idx" ON "about_page" USING btree ("_status");
  CREATE INDEX "contact_page__status_idx" ON "contact_page" USING btree ("_status");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "_why_us_page_v_version_reasons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_why_us_page_v_version_reasons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_why_us_page_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_why_us_page_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faq_page_v_version_questions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faq_page_v_version_questions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faq_page_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_faq_page_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_about_page_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_about_page_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_contact_page_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_contact_page_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "_why_us_page_v_version_reasons" CASCADE;
  DROP TABLE "_why_us_page_v_version_reasons_locales" CASCADE;
  DROP TABLE "_why_us_page_v" CASCADE;
  DROP TABLE "_why_us_page_v_locales" CASCADE;
  DROP TABLE "_faq_page_v_version_questions" CASCADE;
  DROP TABLE "_faq_page_v_version_questions_locales" CASCADE;
  DROP TABLE "_faq_page_v" CASCADE;
  DROP TABLE "_faq_page_v_locales" CASCADE;
  DROP TABLE "_about_page_v" CASCADE;
  DROP TABLE "_about_page_v_locales" CASCADE;
  DROP TABLE "_contact_page_v" CASCADE;
  DROP TABLE "_contact_page_v_locales" CASCADE;
  DROP INDEX "why_us_page__status_idx";
  DROP INDEX "faq_page__status_idx";
  DROP INDEX "about_page__status_idx";
  DROP INDEX "contact_page__status_idx";
  ALTER TABLE "why_us_page" DROP COLUMN "_status";
  ALTER TABLE "faq_page" DROP COLUMN "_status";
  ALTER TABLE "about_page" DROP COLUMN "_status";
  ALTER TABLE "contact_page" DROP COLUMN "_status";
  DROP TYPE "public"."enum_why_us_page_status";
  DROP TYPE "public"."enum__why_us_page_v_version_status";
  DROP TYPE "public"."enum__why_us_page_v_published_locale";
  DROP TYPE "public"."enum_faq_page_status";
  DROP TYPE "public"."enum__faq_page_v_version_status";
  DROP TYPE "public"."enum__faq_page_v_published_locale";
  DROP TYPE "public"."enum_about_page_status";
  DROP TYPE "public"."enum__about_page_v_version_status";
  DROP TYPE "public"."enum__about_page_v_published_locale";
  DROP TYPE "public"."enum_contact_page_status";
  DROP TYPE "public"."enum__contact_page_v_version_status";
  DROP TYPE "public"."enum__contact_page_v_published_locale";`)
}
