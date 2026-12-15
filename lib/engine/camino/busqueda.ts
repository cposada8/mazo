/**
 * «Buscar un camino» (Phase 136): a breadth-first search between two words
 * the player names, kept in the order it went, so the page can tell it.
 *
 * The search is the plain one: a queue, each word's neighbours taken in
 * alphabetical order, and it stops the moment the goal is discovered. The
 * path it shows is the first one found — the goal's chain of parents back
 * to the start. That is always a shortest path, but not always the one
 * `caminoMasCorto` picks (that one prefers common words).
 *
 * Server only: it walks the graph, which holds the word lists.
 */

import type { Grafo } from './grafo'

export type Busqueda = {
  readonly largo: number
  /** Every word discovered, in the order it was; the start first. */
  readonly palabras: readonly string[]
  /** For each word, the index of the word whose expansion discovered it; -1 for the start. */
  readonly padres: readonly number[]
  /** The goal's index, or null when no path joins the two (then the search saw all it could reach). */
  readonly meta: number | null
}

export function buscarCamino(grafo: Grafo, de: string, a: string): Busqueda {
  const palabras = [de]
  const padres = [-1]
  const indice = new Map([[de, 0]])
  if (de === a) return { largo: grafo.largo, palabras, padres, meta: 0 }
  // The queue is the list itself: words are expanded in the order they were discovered.
  for (let cabeza = 0; cabeza < palabras.length; cabeza++) {
    for (const vecina of grafo.vecinos(palabras[cabeza])) {
      if (indice.has(vecina)) continue
      indice.set(vecina, palabras.length)
      palabras.push(vecina)
      padres.push(cabeza)
      if (vecina === a) return { largo: grafo.largo, palabras, padres, meta: palabras.length - 1 }
    }
  }
  return { largo: grafo.largo, palabras, padres, meta: null }
}

/** The path the search found, start to goal; null when there is none. */
export function caminoEncontrado(busqueda: Pick<Busqueda, 'palabras' | 'padres' | 'meta'>): string[] | null {
  if (busqueda.meta === null) return null
  const camino: string[] = []
  for (let i = busqueda.meta; i !== -1; i = busqueda.padres[i]) camino.push(busqueda.palabras[i])
  return camino.reverse()
}

/** Each word's level — its steps from the start — from the parents alone. */
export function nivelesDe(padres: readonly number[]): number[] {
  const niveles: number[] = []
  for (let i = 0; i < padres.length; i++) niveles.push(padres[i] === -1 ? 0 : niveles[padres[i]] + 1)
  return niveles
}
