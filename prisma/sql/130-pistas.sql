-- Phase 130: Camino de palabras' hints, a lobby setting — on by default. Additive.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/130-pistas.sql
-- AlterTable
ALTER TABLE "Partida" ADD COLUMN "pistas" BOOLEAN NOT NULL DEFAULT true;
