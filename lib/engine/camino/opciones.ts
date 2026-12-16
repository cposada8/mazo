/**
 * Camino de palabras' numbers (Phase 124): what the lobby offers. Light on
 * purpose — the lobby and the board import this by its own path and must
 * never download the word lists.
 */

/**
 * Letters per word, the host's choice (the owner, 2026-12-04). Five holds
 * together best (98 % of its words in one piece); four is Carroll's own
 * length — CASA, COSA, COTA — with a list of its own since Phase 127; six
 * deals well at fácil and media and reaches odd words at difícil. Seven
 * since Phase 148 (the owner, 2026-12-15): its words hang in several
 * pieces, but each holds enough common words — 2 194 ladders at fácil,
 * 1 818 at media, 1 012 at difícil on the cleaned dictionary — that a race
 * of 40 deals at every difficulty; many walk through participles
 * (CONTADO → CANTADO → CAPTADO).
 */
export const LARGOS_CAMINO = [4, 5, 6, 7] as const
export type LargoCamino = (typeof LARGOS_CAMINO)[number]
export const LARGO_CAMINO_POR_DEFECTO: LargoCamino = 5
export function esLargoCamino(valor: unknown): valor is LargoCamino {
  return LARGOS_CAMINO.includes(valor as LargoCamino)
}

/** Difficulty is par — the shortest path's steps (the roadmap, Milestone 11). */
export const DIFICULTADES = ['facil', 'media', 'dificil'] as const
export type Dificultad = (typeof DIFICULTADES)[number]
export const DIFICULTAD_POR_DEFECTO: Dificultad = 'media'
export const NOMBRE_DE_DIFICULTAD: Record<Dificultad, string> = {
  facil: 'Fácil',
  media: 'Media',
  dificil: 'Difícil',
}
/** Par, inclusive, by difficulty. */
export const PAR_DE: Record<Dificultad, readonly [number, number]> = {
  facil: [3, 4],
  media: [5, 6],
  dificil: [7, 9],
}
export function esDificultad(valor: unknown): valor is Dificultad {
  return DIFICULTADES.includes(valor as Dificultad)
}

/** Ladders in a race on offer, and the default. */
export const OPCIONES_DE_CAMINOS = [1, 3, 5, 10] as const
export const CAMINOS_POR_DEFECTO = 3
export const MIN_CAMINOS = 1
export const MAX_CAMINOS = 20
export function esNumeroDeCaminos(valor: unknown): valor is number {
  return Number.isInteger(valor) && (valor as number) >= MIN_CAMINOS && (valor as number) <= MAX_CAMINOS
}

export const MIN_JUGADORES = 1
export const MAX_JUGADORES = 8
