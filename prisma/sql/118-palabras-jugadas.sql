-- Phase 118: each Palabras partida and word a signed-in player finished, and
-- who is behind a seat. Additive: two new tables and a nullable column.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/118-palabras-jugadas.sql
-- AlterTable
ALTER TABLE "Asiento" ADD COLUMN "usuario" TEXT;

-- CreateTable
CREATE TABLE "PartidaJugada" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario" TEXT NOT NULL,
    "partidaId" TEXT NOT NULL,
    "juego" TEXT NOT NULL DEFAULT 'palabras',
    "modo" TEXT NOT NULL,
    "largo" INTEGER NOT NULL,
    "lugar" INTEGER NOT NULL,
    "jugadores" INTEGER NOT NULL,
    "gano" BOOLEAN NOT NULL,
    "palabras" INTEGER NOT NULL,
    "acertadas" INTEGER NOT NULL,
    "intentos" INTEGER NOT NULL,
    "retirado" BOOLEAN NOT NULL DEFAULT false,
    "creadaEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PalabraJugada" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario" TEXT NOT NULL,
    "partidaId" TEXT NOT NULL,
    "indice" INTEGER NOT NULL,
    "palabra" TEXT NOT NULL,
    "largo" INTEGER NOT NULL,
    "modo" TEXT NOT NULL,
    "autor" TEXT,
    "acertada" BOOLEAN NOT NULL,
    "intentos" INTEGER NOT NULL,
    "tries" TEXT NOT NULL,
    "creadaEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "PartidaJugada_usuario_creadaEn_idx" ON "PartidaJugada"("usuario", "creadaEn");

-- CreateIndex
CREATE UNIQUE INDEX "PartidaJugada_usuario_partidaId_key" ON "PartidaJugada"("usuario", "partidaId");

-- CreateIndex
CREATE INDEX "PalabraJugada_usuario_palabra_idx" ON "PalabraJugada"("usuario", "palabra");

-- CreateIndex
CREATE UNIQUE INDEX "PalabraJugada_usuario_partidaId_indice_key" ON "PalabraJugada"("usuario", "partidaId", "indice");

