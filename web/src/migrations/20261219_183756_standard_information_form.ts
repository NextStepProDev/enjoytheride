import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "standard_information_form" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"effective_from" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "standard_information_form_locales" (
  	"content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_standard_information_form_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_effective_from" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_standard_information_form_v_locales" (
  	"version_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "bookings" ADD COLUMN "sfi_version" varchar;
  ALTER TABLE "standard_information_form_locales" ADD CONSTRAINT "standard_information_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."standard_information_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_standard_information_form_v_locales" ADD CONSTRAINT "_standard_information_form_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_standard_information_form_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "standard_information_form_locales_locale_parent_id_unique" ON "standard_information_form_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "standard_information_form_locales_parent_id_idx" ON "standard_information_form_locales" USING btree ("_parent_id");
  CREATE INDEX "_standard_information_form_v_created_at_idx" ON "_standard_information_form_v" USING btree ("created_at");
  CREATE INDEX "_standard_information_form_v_updated_at_idx" ON "_standard_information_form_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_standard_information_form_v_locales_locale_parent_id_unique" ON "_standard_information_form_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_standard_information_form_v_locales_parent_id_idx" ON "_standard_information_form_v_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "standard_information_form" CASCADE;
  DROP TABLE "standard_information_form_locales" CASCADE;
  DROP TABLE "_standard_information_form_v" CASCADE;
  DROP TABLE "_standard_information_form_v_locales" CASCADE;
  ALTER TABLE "bookings" DROP COLUMN "sfi_version";`)
}
