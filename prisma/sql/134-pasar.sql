-- Phase 134: passing and coming back in Palabras, Punto y Fama and Camino — a lobby setting, off by default. Additive.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/134-pasar.sql
-- AlterTable
ALTER TABLE "Partida" ADD COLUMN "pasar" BOOLEAN NOT NULL DEFAULT false;
