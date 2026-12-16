-- Phase 147: words let in or kept out of the dictionary by hand, from the panel. Additive.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/147-ajustes-de-palabras.sql
-- CreateTable
CREATE TABLE "AjusteDePalabra" (
    "palabra" TEXT NOT NULL PRIMARY KEY,
    "largo" INTEGER NOT NULL,
    "accion" TEXT NOT NULL,
    "motivo" TEXT NOT NULL DEFAULT '',
    "creadoEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
