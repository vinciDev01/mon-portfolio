-- AlterTable
ALTER TABLE "projects" ADD COLUMN "missions" TEXT,
ADD COLUMN "missions_en" TEXT;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN "cv_afficher_missions" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "cv_versions" ADD COLUMN "afficher_missions" BOOLEAN;
