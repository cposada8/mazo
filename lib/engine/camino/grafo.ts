/**
 * The word graph (Phase 124): two words are joined when they differ in
 * exactly one letter, in place — Carroll's step. Every real word of a length
 * is a node, and any of them is a step a player may take. The common ones
 * (Palabras' answers) are where ladders start and end.
 *
 * Par is the breadth-first distance through **every** word (Phase 129): a
 * real shortest path, the owner's ask after finding shorter ones than a par
 * walked through «known» words only. Among the shortest, the one shown is
 * the one with the most common words, so it reads as well as one can.
 *
 * Server only: it holds the word lists.
 */

import { aceptadasDe, respuestasDe, versionDelDiccionario } from '../comun/diccionario/listas'

export type Grafo = {
  readonly largo: number
  readonly palabras: ReadonlySet<string>
  readonly comunes: ReadonlySet<string>
  vecinos(palabra: string): readonly string[]
}

const grafos = new Map<number, Grafo>()
/** The dictionary's version the graphs were built on (Phase 147): the panel may change the lists. */
let construidosCon = versionDelDiccionario()

/** The graph of one length, built once per process — again when the panel changes the lists. */
export function grafoDe(largo: number): Grafo {
  if (construidosCon !== versionDelDiccionario()) {
    grafos.clear()
    hastaLaMetaGuardadas.clear()
    construidosCon = versionDelDiccionario()
  }
  let grafo = grafos.get(largo)
  if (grafo) return grafo
  grafo = construirGrafo(largo, aceptadasDe(largo), new Set(respuestasDe(largo)))
  grafos.set(largo, grafo)
  return grafo
}

/**
 * A graph over any set of words — the game's lists through `grafoDe`, or
 * the whole dictionary for the panel's search (Phase 149).
 */
export function construirGrafo(largo: number, palabras: ReadonlySet<string>, comunes: ReadonlySet<string>): Grafo {
  // A word with one letter blanked is the key its neighbours share.
  const cubos = new Map<string, string[]>()
  const clavesDe = (palabra: string) => {
    const letras = [...palabra]
    return letras.map((_, i) => [...letras.slice(0, i), '_', ...letras.slice(i + 1)].join(''))
  }
  for (const palabra of palabras) {
    for (const clave of clavesDe(palabra)) {
      const cubo = cubos.get(clave)
      if (cubo) cubo.push(palabra)
      else cubos.set(clave, [palabra])
    }
  }
  const memo = new Map<string, readonly string[]>()
  return {
    largo,
    palabras,
    comunes,
    vecinos(palabra) {
      let lista = memo.get(palabra)
      if (!lista) {
        lista = clavesDe(palabra)
          .flatMap((clave) => cubos.get(clave) ?? [])
          .filter((otra) => otra !== palabra)
          .sort()
        memo.set(palabra, lista)
      }
      return lista
    },
  }
}

/** One letter changed, in place: Carroll's step. */
export function esPaso(de: string, a: string): boolean {
  const x = [...de]
  const y = [...a]
  if (x.length !== y.length) return false
  let distintas = 0
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) distintas++
  return distintas === 1
}

/** Steps from `origen` to every word reachable, breadth first, in that order; stops past `hasta`. */
export function distanciasDesde(grafo: Grafo, origen: string, hasta = Infinity): Map<string, number> {
  const distancia = new Map([[origen, 0]])
  let frente = [origen]
  for (let d = 1; frente.length > 0 && d <= hasta; d++) {
    const siguiente: string[] = []
    for (const palabra of frente) {
      for (const vecina of grafo.vecinos(palabra)) {
        if (distancia.has(vecina)) continue
        distancia.set(vecina, d)
        siguiente.push(vecina)
      }
    }
    frente = siguiente
  }
  return distancia
}

/** Goals whose distances are kept: a race has at most a few dozen ladders. */
const METAS_GUARDADAS = 256
const hastaLaMetaGuardadas = new Map<string, ReadonlyMap<string, number>>()

/**
 * Steps from every word to `meta` — one breadth-first search from the goal,
 * kept: the view, the hints and the graph all ask it again and again.
 */
export function distanciasALaMeta(grafo: Grafo, meta: string): ReadonlyMap<string, number> {
  const clave = `${grafo.largo}:${meta}`
  let distancias = hastaLaMetaGuardadas.get(clave)
  if (!distancias) {
    distancias = distanciasDesde(grafo, meta)
    if (hastaLaMetaGuardadas.size >= METAS_GUARDADAS) {
      hastaLaMetaGuardadas.delete(hastaLaMetaGuardadas.keys().next().value!)
    }
    hastaLaMetaGuardadas.set(clave, distancias)
  }
  return distancias
}

const comunesGuardados = new WeakMap<ReadonlyMap<string, number>, Map<string, number>>()

/**
 * For every word in `distancias` (a breadth-first search from some word X),
 * the most common words a shortest path from X to it can hold — the word
 * itself counted, X not.
 */
export function comunesPorElCamino(grafo: Grafo, distancias: ReadonlyMap<string, number>): Map<string, number> {
  const comunes = new Map<string, number>()
  for (const [palabra, d] of distancias) {
    let mejor = 0
    if (d > 0) {
      for (const v of grafo.vecinos(palabra)) {
        if (distancias.get(v) === d - 1) mejor = Math.max(mejor, comunes.get(v) ?? 0)
      }
    }
    comunes.set(palabra, d === 0 ? 0 : mejor + (grafo.comunes.has(palabra) ? 1 : 0))
  }
  return comunes
}

/**
 * One shortest path from `de` to `a`, both ends included; null if there is
 * none. Of all the shortest, the one with the most common words; among
 * those, the first alphabetically at each step — so the same pair always
 * shows the same path.
 */
export function caminoMasCorto(grafo: Grafo, de: string, a: string): string[] | null {
  if (!grafo.palabras.has(de) || !grafo.palabras.has(a)) return null
  const hastaLaMeta = distanciasALaMeta(grafo, a)
  const total = hastaLaMeta.get(de)
  if (total === undefined) return null
  let comunes = comunesGuardados.get(hastaLaMeta)
  if (!comunes) {
    comunes = comunesPorElCamino(grafo, hastaLaMeta)
    comunesGuardados.set(hastaLaMeta, comunes)
  }
  const camino = [de]
  let aqui = de
  for (let falta = total - 1; falta >= 0; falta--) {
    let mejor: string | null = null
    for (const v of grafo.vecinos(aqui)) {
      if (hastaLaMeta.get(v) !== falta) continue
      if (mejor === null || comunes.get(v)! > comunes.get(mejor)!) mejor = v
    }
    aqui = mejor!
    camino.push(aqui)
  }
  return camino
}
