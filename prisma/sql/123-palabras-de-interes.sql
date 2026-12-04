-- Phase 123: words a signed-in player starred to learn. Additive: a new table.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/123-palabras-de-interes.sql
-- CreateTable
CREATE TABLE "PalabraDeInteres" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario" TEXT NOT NULL,
    "palabra" TEXT NOT NULL,
    "largo" INTEGER NOT NULL,
    "origen" TEXT NOT NULL,
    "creadaEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "PalabraDeInteres_usuario_palabra_key" ON "PalabraDeInteres"("usuario", "palabra");

-- CreateIndex
CREATE INDEX "PalabraDeInteres_usuario_creadaEn_idx" ON "PalabraDeInteres"("usuario", "creadaEn");
