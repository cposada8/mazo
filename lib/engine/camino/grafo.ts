/**
 * The word graph (Phase 124): two words are joined when they differ in
 * exactly one letter, in place — Carroll's step. Every real word of a length
 * is a node, and any of them is a step a player may take. The common ones
 * (Palabras' answers) are where ladders start and end. Par and the path
 * shown at the end walk only the *known* words — the common ones, plurals,
 * infinitives, and a common word's other gender — since a shortest path
 * through «deñar» or «aupes» is one nobody would find (measured 2026-12-04).
 * A player who does find such a shortcut finishes under par.
 *
 * Server only: it holds the word lists.
 */

import { aceptadasDe, respuestasDe } from '../comun/diccionario/listas'

export type Grafo = {
  readonly largo: number
  readonly palabras: ReadonlySet<string>
  readonly comunes: ReadonlySet<string>
  /** The words par is counted through; the common ones among them. */
  readonly conocidas: ReadonlySet<string>
  vecinos(palabra: string): readonly string[]
}

const grafos = new Map<number, Grafo>()

/** The graph of one length, built once per process. */
export function grafoDe(largo: number): Grafo {
  let grafo = grafos.get(largo)
  if (grafo) return grafo
  const palabras = aceptadasDe(largo)
  const comunes = new Set(respuestasDe(largo))
  const conocidas = new Set(
    [...palabras].filter(
      (p) =>
        comunes.has(p) ||
        /[AEIOU]S$/.test(p) ||
        /(AR|ER|IR)$/.test(p) ||
        // The other gender of a common word: GATA beside GATO, never MISS beside MISA.
        (p.endsWith('A') && comunes.has(`${p.slice(0, -1)}O`)) ||
        (p.endsWith('O') && comunes.has(`${p.slice(0, -1)}A`)),
    ),
  )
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
  grafo = {
    largo,
    palabras,
    comunes,
    conocidas,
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
  grafos.set(largo, grafo)
  return grafo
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

/**
 * Steps from `origen` to every word reachable, breadth first; stops past
 * `hasta` steps. With `soloConocidas`, through known words only.
 */
export function distanciasDesde(
  grafo: Grafo,
  origen: string,
  hasta = Infinity,
  soloConocidas = false,
): Map<string, number> {
  const distancia = new Map([[origen, 0]])
  let frente = [origen]
  for (let d = 1; frente.length > 0 && d <= hasta; d++) {
    const siguiente: string[] = []
    for (const palabra of frente) {
      for (const vecina of grafo.vecinos(palabra)) {
        if (distancia.has(vecina) || (soloConocidas && !grafo.conocidas.has(vecina))) continue
        distancia.set(vecina, d)
        siguiente.push(vecina)
      }
    }
    frente = siguiente
  }
  return distancia
}

/**
 * One shortest path from `de` to `a`, both ends included; null if there is
 * none. Among the shortest, each step takes a common word when it can, then
 * the first alphabetically — so the same pair always shows the same path.
 * With `soloConocidas`, through known words only: the par path.
 */
export function caminoMasCorto(grafo: Grafo, de: string, a: string, soloConocidas = false): string[] | null {
  if (!grafo.palabras.has(de) || !grafo.palabras.has(a)) return null
  const hastaLaMeta = distanciasDesde(grafo, a, Infinity, soloConocidas)
  const total = hastaLaMeta.get(de)
  if (total === undefined) return null
  const camino = [de]
  let aqui = de
  for (let falta = total - 1; falta >= 0; falta--) {
    const opciones = grafo.vecinos(aqui).filter((v) => hastaLaMeta.get(v) === falta)
    aqui = opciones.find((v) => grafo.comunes.has(v)) ?? opciones[0]
    camino.push(aqui)
  }
  return camino
}
