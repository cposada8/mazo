/**
 * Palabras de interés (Phase 123): words a signed-in player starred to come
 * back to and learn. A star toggles: starred again, the word is let go.
 *
 * Only real words are kept — any length of the shared dictionary: Palabras'
 * five to eight letters, and Camino's four too. Which words a
 * player has *seen* is the screens' business: a star is only drawn on a
 * word already revealed, and starring one you typed yourself reveals nothing.
 */

import { LARGOS_DEL_DICCIONARIO, aceptadasDe } from '@/lib/engine/comun/diccionario/listas'
import { prisma } from './db'

export type Origen = 'partida' | 'estadisticas'

export type PalabraDeInteres = {
  readonly palabra: string
  readonly largo: number
  readonly origen: Origen
  /** Epoch ms. */
  readonly en: number
}

/** The play form of what was sent, or null if it is not a word the games know. */
export function palabraValida(texto: unknown): string | null {
  if (typeof texto !== 'string') return null
  const palabra = texto.trim().toUpperCase()
  const largo = [...palabra].length
  if (!/^[A-ZÑ]+$/.test(palabra) || !(LARGOS_DEL_DICCIONARIO as readonly number[]).includes(largo)) return null
  return aceptadasDe(largo).has(palabra) ? palabra : null
}

export async function listarInteres(usuario: string): Promise<PalabraDeInteres[]> {
  const filas = await prisma.palabraDeInteres.findMany({
    where: { usuario },
    orderBy: { creadaEn: 'desc' },
  })
  return filas.map((f) => ({
    palabra: f.palabra,
    largo: f.largo,
    origen: f.origen === 'estadisticas' ? 'estadisticas' : 'partida',
    en: f.creadaEn.getTime(),
  }))
}

/** Star or unstar; returns whether it is starred now. */
export async function alternarInteres(usuario: string, palabra: string, origen: Origen): Promise<boolean> {
  const borradas = await prisma.palabraDeInteres.deleteMany({ where: { usuario, palabra } })
  if (borradas.count > 0) return false
  try {
    await prisma.palabraDeInteres.create({
      data: { usuario, palabra, largo: [...palabra].length, origen },
    })
  } catch {
    // Two taps at once: the other one starred it.
  }
  return true
}
