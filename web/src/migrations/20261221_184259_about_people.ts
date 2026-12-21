import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** The array row Agata's text moves into — any fixed id: the global has one row. */
const PERSON_ID = sql.raw("'a0b0c0d0e0f0a0b0c0d0e001'")

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "about_page_people" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"photo_id" integer,
  	"second_photo_id" integer
  );
  
  CREATE TABLE "about_page_people_locales" (
  	"role" varchar,
  	"bio" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_about_page_v_version_people" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"photo_id" integer,
  	"second_photo_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_about_page_v_version_people_locales" (
  	"role" varchar,
  	"bio" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "about_page" DROP CONSTRAINT "about_page_photo_id_media_id_fk";
  
  ALTER TABLE "about_page" DROP CONSTRAINT "about_page_second_photo_id_media_id_fk";
  
  ALTER TABLE "_about_page_v" DROP CONSTRAINT "_about_page_v_version_photo_id_media_id_fk";
  
  ALTER TABLE "_about_page_v" DROP CONSTRAINT "_about_page_v_version_second_photo_id_media_id_fk";
  
  DROP INDEX "about_page_photo_idx";
  DROP INDEX "about_page_second_photo_idx";
  DROP INDEX "_about_page_v_version_version_photo_idx";
  DROP INDEX "_about_page_v_version_version_second_photo_idx";
  ALTER TABLE "about_page_people" ADD CONSTRAINT "about_page_people_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page_people" ADD CONSTRAINT "about_page_people_second_photo_id_media_id_fk" FOREIGN KEY ("second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page_people" ADD CONSTRAINT "about_page_people_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "about_page_people_locales" ADD CONSTRAINT "about_page_people_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."about_page_people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_people" ADD CONSTRAINT "_about_page_v_version_people_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_people" ADD CONSTRAINT "_about_page_v_version_people_second_photo_id_media_id_fk" FOREIGN KEY ("second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_people" ADD CONSTRAINT "_about_page_v_version_people_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_about_page_v_version_people_locales" ADD CONSTRAINT "_about_page_v_version_people_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_about_page_v_version_people"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "about_page_people_order_idx" ON "about_page_people" USING btree ("_order");
  CREATE INDEX "about_page_people_parent_id_idx" ON "about_page_people" USING btree ("_parent_id");
  CREATE INDEX "about_page_people_photo_idx" ON "about_page_people" USING btree ("photo_id");
  CREATE INDEX "about_page_people_second_photo_idx" ON "about_page_people" USING btree ("second_photo_id");
  CREATE UNIQUE INDEX "about_page_people_locales_locale_parent_id_unique" ON "about_page_people_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "about_page_people_locales_parent_id_idx" ON "about_page_people_locales" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_people_order_idx" ON "_about_page_v_version_people" USING btree ("_order");
  CREATE INDEX "_about_page_v_version_people_parent_id_idx" ON "_about_page_v_version_people" USING btree ("_parent_id");
  CREATE INDEX "_about_page_v_version_people_photo_idx" ON "_about_page_v_version_people" USING btree ("photo_id");
  CREATE INDEX "_about_page_v_version_people_second_photo_idx" ON "_about_page_v_version_people" USING btree ("second_photo_id");
  CREATE UNIQUE INDEX "_about_page_v_version_people_locales_locale_parent_id_unique" ON "_about_page_v_version_people_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_about_page_v_version_people_locales_parent_id_idx" ON "_about_page_v_version_people_locales" USING btree ("_parent_id");
`)

  // ⚠️ Written by hand: the generated migration dropped Agata's text and photos.
  // They move into the FIRST PERSON — the published row and every version
  // (the panel opens the latest version; without it she would see an empty
  // page and publish it). One fixed row id: the global has one row.
  await db.execute(sql`
  INSERT INTO "about_page_people" ("_order", "_parent_id", "id", "photo_id", "second_photo_id")
  SELECT 1, p."id", ${PERSON_ID}, p."photo_id", p."second_photo_id"
  FROM "about_page" p
  WHERE p."photo_id" IS NOT NULL OR p."second_photo_id" IS NOT NULL
     OR EXISTS (SELECT 1 FROM "about_page_locales" l WHERE l."_parent_id" = p."id" AND l."content" IS NOT NULL);

  INSERT INTO "about_page_people_locales" ("bio", "_locale", "_parent_id")
  SELECT l."content", l."_locale", ${PERSON_ID}
  FROM "about_page_locales" l
  WHERE l."content" IS NOT NULL
    AND EXISTS (SELECT 1 FROM "about_page_people" x WHERE x."id" = ${PERSON_ID});

  INSERT INTO "_about_page_v_version_people" ("_order", "_parent_id", "photo_id", "second_photo_id", "_uuid")
  SELECT 1, v."id", v."version_photo_id", v."version_second_photo_id", ${PERSON_ID}
  FROM "_about_page_v" v
  WHERE v."version_photo_id" IS NOT NULL OR v."version_second_photo_id" IS NOT NULL
     OR EXISTS (SELECT 1 FROM "_about_page_v_locales" l WHERE l."_parent_id" = v."id" AND l."version_content" IS NOT NULL);

  INSERT INTO "_about_page_v_version_people_locales" ("bio", "_locale", "_parent_id")
  SELECT l."version_content", l."_locale", vp."id"
  FROM "_about_page_v_locales" l
  JOIN "_about_page_v_version_people" vp ON vp."_parent_id" = l."_parent_id"
  WHERE l."version_content" IS NOT NULL;`)

  await db.execute(sql`
  ALTER TABLE "about_page" DROP COLUMN "photo_id";
  ALTER TABLE "about_page" DROP COLUMN "second_photo_id";
  ALTER TABLE "about_page_locales" DROP COLUMN "content";
  ALTER TABLE "_about_page_v" DROP COLUMN "version_photo_id";
  ALTER TABLE "_about_page_v" DROP COLUMN "version_second_photo_id";
  ALTER TABLE "_about_page_v_locales" DROP COLUMN "version_content";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "about_page" ADD COLUMN "photo_id" integer;
  ALTER TABLE "about_page" ADD COLUMN "second_photo_id" integer;
  ALTER TABLE "about_page_locales" ADD COLUMN "content" jsonb;
  ALTER TABLE "_about_page_v" ADD COLUMN "version_photo_id" integer;
  ALTER TABLE "_about_page_v" ADD COLUMN "version_second_photo_id" integer;
  ALTER TABLE "_about_page_v_locales" ADD COLUMN "version_content" jsonb;
  ALTER TABLE "about_page" ADD CONSTRAINT "about_page_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "about_page" ADD CONSTRAINT "about_page_second_photo_id_media_id_fk" FOREIGN KEY ("second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v" ADD CONSTRAINT "_about_page_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_about_page_v" ADD CONSTRAINT "_about_page_v_version_second_photo_id_media_id_fk" FOREIGN KEY ("version_second_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "about_page_photo_idx" ON "about_page" USING btree ("photo_id");
  CREATE INDEX "about_page_second_photo_idx" ON "about_page" USING btree ("second_photo_id");
  CREATE INDEX "_about_page_v_version_version_photo_idx" ON "_about_page_v" USING btree ("version_photo_id");
  CREATE INDEX "_about_page_v_version_version_second_photo_idx" ON "_about_page_v" USING btree ("version_second_photo_id");`)

  // Back the other way: the FIRST person's photos and text become the page's
  // again (the others have nowhere to go in the old shape and are lost).
  await db.execute(sql`
  UPDATE "about_page" p SET "photo_id" = f."photo_id", "second_photo_id" = f."second_photo_id"
  FROM (SELECT DISTINCT ON ("_parent_id") * FROM "about_page_people" ORDER BY "_parent_id", "_order") f
  WHERE f."_parent_id" = p."id";

  UPDATE "about_page_locales" l SET "content" = fl."bio"
  FROM (SELECT DISTINCT ON ("_parent_id") * FROM "about_page_people" ORDER BY "_parent_id", "_order") f
  JOIN "about_page_people_locales" fl ON fl."_parent_id" = f."id"
  WHERE f."_parent_id" = l."_parent_id" AND fl."_locale" = l."_locale";

  UPDATE "_about_page_v" v SET "version_photo_id" = f."photo_id", "version_second_photo_id" = f."second_photo_id"
  FROM (SELECT DISTINCT ON ("_parent_id") * FROM "_about_page_v_version_people" ORDER BY "_parent_id", "_order") f
  WHERE f."_parent_id" = v."id";

  UPDATE "_about_page_v_locales" l SET "version_content" = fl."bio"
  FROM (SELECT DISTINCT ON ("_parent_id") * FROM "_about_page_v_version_people" ORDER BY "_parent_id", "_order") f
  JOIN "_about_page_v_version_people_locales" fl ON fl."_parent_id" = f."id"
  WHERE f."_parent_id" = l."_parent_id" AND fl."_locale" = l."_locale";`)

  await db.execute(sql`
  DROP TABLE "about_page_people_locales" CASCADE;
  DROP TABLE "about_page_people" CASCADE;
  DROP TABLE "_about_page_v_version_people_locales" CASCADE;
  DROP TABLE "_about_page_v_version_people" CASCADE;`)
}
