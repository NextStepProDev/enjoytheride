import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "partner_list_partners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"logo_id" integer,
  	"url" varchar
  );
  
  CREATE TABLE "partner_list" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "partner_list_partners" ADD CONSTRAINT "partner_list_partners_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "partner_list_partners" ADD CONSTRAINT "partner_list_partners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."partner_list"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "partner_list_partners_order_idx" ON "partner_list_partners" USING btree ("_order");
  CREATE INDEX "partner_list_partners_parent_id_idx" ON "partner_list_partners" USING btree ("_parent_id");
  CREATE INDEX "partner_list_partners_logo_idx" ON "partner_list_partners" USING btree ("logo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "partner_list_partners" CASCADE;
  DROP TABLE "partner_list" CASCADE;`)
}
