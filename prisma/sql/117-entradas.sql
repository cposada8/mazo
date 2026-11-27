-- Phase 117: who came in and when — one row per visit through the door.
-- Additive: a new table, read only by the owner's panel.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/117-entradas.sql
-- CreateTable
CREATE TABLE "Entrada" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tipo" TEXT NOT NULL,
    "quien" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "correo" TEXT,
    "creadaEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "Entrada_creadaEn_idx" ON "Entrada"("creadaEn");

-- CreateIndex
CREATE INDEX "Entrada_quien_idx" ON "Entrada"("quien");

