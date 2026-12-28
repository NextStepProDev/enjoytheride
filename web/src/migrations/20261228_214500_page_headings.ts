import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Content, not schema: the title's face has no Polish letters but "ó" (`lib/titleFace.ts`),
// so two titles changed (Mateusz, 28.12.2026). Only the old heading, letter for letter:
// anything else written in the panel stays. The versions too, because the panel opens the
// newest one, and its next save would bring the old heading back.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "faq_page_locales" SET "heading" = 'FAQ'
    WHERE "_locale" = 'pl' AND "heading" = 'Najczęściej zadawane pytania';
  UPDATE "_faq_page_v_locales" SET "version_heading" = 'FAQ'
    WHERE "_locale" = 'pl' AND "version_heading" = 'Najczęściej zadawane pytania';
  UPDATE "about_page_locales" SET "heading" = 'Hej, tu Agata'
    WHERE "_locale" = 'pl' AND "heading" = 'Cześć, tu Agata';
  UPDATE "_about_page_v_locales" SET "version_heading" = 'Hej, tu Agata'
    WHERE "_locale" = 'pl' AND "version_heading" = 'Cześć, tu Agata';`)
}

// Nothing to undo: every version of the site shows either heading.
export async function down({}: MigrateDownArgs): Promise<void> {}
