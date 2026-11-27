-- Phase 121: Punto y Fama's numbers are kept too, in the same tables as
-- Palabras' words, told apart by the game. Additive: every row already
-- there is a Palabras word.
--   npx tsx --env-file=<env> scripts/aplicar-sql.ts prisma/sql/121-numeros-jugados.sql
-- AlterTable
ALTER TABLE "PalabraJugada" ADD COLUMN "juego" TEXT NOT NULL DEFAULT 'palabras';

-- CreateIndex
CREATE INDEX "PalabraJugada_usuario_juego_largo_idx" ON "PalabraJugada"("usuario", "juego", "largo");

-- CreateIndex
CREATE INDEX "PartidaJugada_usuario_juego_largo_idx" ON "PartidaJugada"("usuario", "juego", "largo");
