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

/**
 * The search on a race's ladder with its players on it (the owner, after
 * v2.16.1): the same search, told up to the goal exactly as `buscarCamino`'s,
 * then carried on until it has met every word the players typed — so a walk
 * that wandered farther than the goal still has each of its words in the
 * drawing, in the ring of its true distance from the start.
 *
 * Of what the search met after the goal, only those words are kept, with
 * the chain each was discovered through: the rest is thousands of words
 * nobody needs. `corte` is how many words the plain search had found when
 * it stopped; every word from there on is one of those extras.
 */
export function buscarConJugadores(
  grafo: Grafo,
  de: string,
  a: string,
  tambien: Iterable<string>,
): Busqueda & { readonly corte: number } {
  const pendientes = new Set([...tambien].filter((p) => p !== de && grafo.palabras.has(p)))
  const palabras = [de]
  const padres = [-1]
  const indice = new Map([[de, 0]])
  let meta: number | null = de === a ? 0 : null
  let corte = meta === 0 ? 1 : 0
  for (let cabeza = 0; cabeza < palabras.length && (meta === null || pendientes.size > 0); cabeza++) {
    for (const vecina of grafo.vecinos(palabras[cabeza])) {
      if (indice.has(vecina)) continue
      indice.set(vecina, palabras.length)
      palabras.push(vecina)
      padres.push(cabeza)
      pendientes.delete(vecina)
      if (vecina === a && meta === null) {
        meta = palabras.length - 1
        corte = palabras.length
      }
    }
  }
  if (meta === null) corte = palabras.length
  // Past the cut, keep the players' words and the chains they hang from.
  const quedan = new Set<number>()
  for (const p of tambien) {
    for (let i = indice.get(p) ?? -1; i >= corte && !quedan.has(i); i = padres[i]) quedan.add(i)
  }
  const nuevo = new Map<number, number>()
  for (let i = 0; i < corte; i++) nuevo.set(i, i)
  const extras = [...quedan].sort((x, y) => x - y)
  for (const i of extras) nuevo.set(i, nuevo.size)
  return {
    largo: grafo.largo,
    palabras: [...palabras.slice(0, corte), ...extras.map((i) => palabras[i])],
    padres: [...padres.slice(0, corte), ...extras.map((i) => nuevo.get(padres[i])!)],
    meta,
    corte,
  }
}
