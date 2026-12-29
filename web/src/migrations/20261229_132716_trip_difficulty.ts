import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The empty columns of the route map, whose field went in 0.43.4, go with it.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "difficulty_scale" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "difficulty_scale_locales" (
  	"level1_name" varchar,
  	"level1_description" varchar,
  	"level2_name" varchar,
  	"level2_description" varchar,
  	"level3_name" varchar,
  	"level3_description" varchar,
  	"level4_name" varchar,
  	"level4_description" varchar,
  	"level5_name" varchar,
  	"level5_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "trips" DROP CONSTRAINT "trips_route_map_id_media_id_fk";
  
  ALTER TABLE "_trips_v" DROP CONSTRAINT "_trips_v_version_route_map_id_media_id_fk";
  
  DROP INDEX "trips_route_map_idx";
  DROP INDEX "_trips_v_version_version_route_map_idx";
  ALTER TABLE "trips" ADD COLUMN "difficulty" numeric;
  ALTER TABLE "_trips_v" ADD COLUMN "version_difficulty" numeric;
  ALTER TABLE "difficulty_scale_locales" ADD CONSTRAINT "difficulty_scale_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."difficulty_scale"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "difficulty_scale_locales_locale_parent_id_unique" ON "difficulty_scale_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "difficulty_scale_locales_parent_id_idx" ON "difficulty_scale_locales" USING btree ("_parent_id");
  ALTER TABLE "trips" DROP COLUMN "route_map_id";
  ALTER TABLE "_trips_v" DROP COLUMN "version_route_map_id";

  -- Words to start from, on trial: Agata rewrites them in the panel.
  INSERT INTO "difficulty_scale" ("updated_at", "created_at") VALUES (now(), now());
  INSERT INTO "difficulty_scale_locales" ("_locale", "_parent_id", "level1_name", "level1_description", "level2_name", "level2_description", "level3_name", "level3_description", "level4_name", "level4_description", "level5_name", "level5_description") VALUES
    ('pl', (SELECT "id" FROM "difficulty_scale"),
      'Łatwy', 'Jeździsz rekreacyjnie. Trasy krótkie i raczej płaskie.',
      'Umiarkowany', 'Jeździsz regularnie. Pojedyncze podjazdy.',
      'Średni', 'Kilka godzin w siodle dzień po dniu, podjazdy codziennie.',
      'Wymagający', 'Długie dni w górach, potrzebna dobra forma.',
      'Bardzo wymagający', 'Najdłuższe trasy i wysokie przełęcze, dla wytrenowanych.'),
    ('en', (SELECT "id" FROM "difficulty_scale"),
      'Easy', 'You ride for fun. Short, mostly flat routes.',
      'Moderate', 'You ride regularly. A few climbs.',
      'Intermediate', 'Several hours in the saddle day after day, climbs every day.',
      'Demanding', 'Long days in the mountains, good fitness needed.',
      'Very demanding', 'The longest routes and high passes, for well-trained riders.');`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "difficulty_scale" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "difficulty_scale_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "difficulty_scale" CASCADE;
  DROP TABLE "difficulty_scale_locales" CASCADE;
  ALTER TABLE "trips" ADD COLUMN "route_map_id" integer;
  ALTER TABLE "_trips_v" ADD COLUMN "version_route_map_id" integer;
  ALTER TABLE "trips" ADD CONSTRAINT "trips_route_map_id_media_id_fk" FOREIGN KEY ("route_map_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_trips_v" ADD CONSTRAINT "_trips_v_version_route_map_id_media_id_fk" FOREIGN KEY ("version_route_map_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "trips_route_map_idx" ON "trips" USING btree ("route_map_id");
  CREATE INDEX "_trips_v_version_version_route_map_idx" ON "_trips_v" USING btree ("version_route_map_id");
  ALTER TABLE "trips" DROP COLUMN "difficulty";
  ALTER TABLE "_trips_v" DROP COLUMN "version_difficulty";`)
}
