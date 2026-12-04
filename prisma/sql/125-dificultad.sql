-- Phase 125: Camino de palabras' difficulty, a lobby setting. Additive.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/125-dificultad.sql
-- AlterTable
ALTER TABLE "Partida" ADD COLUMN "dificultad" TEXT NOT NULL DEFAULT 'media';
