/**
 * «Los grupos» (Phase 155, the owner, 2026-12-19): every word of a length
 * split into the groups Camino's step joins — two words are neighbours when
 * they differ in one letter, in place — found by breadth-first search. Stand
 * on a word, visit its neighbours, then theirs, until nothing new turns up:
 * that is a group. Then take a word nobody has visited and do it again,
 * until every word has its group.
 *
 * Pure and light: it never imports the word lists, so the panel's page runs
 * it in the browser over the words the server sent. The words come sorted,
 * so an index is also alphabetical order — the first word nobody has visited
 * is the next seed, and neighbours are taken alphabetically, as in
 * `buscarCamino`.
 */

/** Each word's neighbours, as indexes into the sorted list, in order. */
export function vecindario(palabras: readonly string[]): Int32Array[] {
  const cubos = new Map<string, number[]>()
  const claves = (palabra: string) => {
    const letras = [...palabra]
    return letras.map((_, i) => [...letras.slice(0, i), '_', ...letras.slice(i + 1)].join(''))
  }
  palabras.forEach((palabra, i) => {
    for (const clave of claves(palabra)) {
      const cubo = cubos.get(clave)
      if (cubo) cubo.push(i)
      else cubos.set(clave, [i])
    }
  })
  return palabras.map((palabra, i) => {
    const lista: number[] = []
    for (const clave of claves(palabra)) for (const j of cubos.get(clave)!) if (j !== i) lista.push(j)
    return Int32Array.from(lista.sort((a, b) => a - b))
  })
}

export type Grupos = {
  /** Every word, in the order the searches discovered it: group after group, each one breadth-first. */
  readonly orden: Int32Array
  /** For each word, the one whose expansion discovered it; -1 for a seed. */
  readonly padre: Int32Array
  /** For each word, its steps from its group's seed. */
  readonly nivel: Int32Array
  /** For each word, its group's number, counted in the order they were found. */
  readonly grupo: Int32Array
  /** Where each group starts in `orden`; one more entry than groups, the last being every word. */
  readonly inicio: Int32Array
}

/**
 * The search over every word: from `primera` (the first word if none), then
 * from the first word, alphabetically, that no search has reached yet.
 */
export function recorrerGrupos(vecinos: readonly Int32Array[], primera = 0): Grupos {
  const n = vecinos.length
  const orden = new Int32Array(n)
  const padre = new Int32Array(n).fill(-1)
  const nivel = new Int32Array(n)
  const grupo = new Int32Array(n).fill(-1)
  const inicio: number[] = []
  let hechas = 0
  let siguiente = 0
  const desde = (semilla: number) => {
    const g = inicio.length
    inicio.push(hechas)
    grupo[semilla] = g
    orden[hechas++] = semilla
    // The queue is `orden` itself, from where this group starts.
    for (let cabeza = inicio[g]; cabeza < hechas; cabeza++) {
      const p = orden[cabeza]
      for (const v of vecinos[p]) {
        if (grupo[v] !== -1) continue
        grupo[v] = g
        padre[v] = p
        nivel[v] = nivel[p] + 1
        orden[hechas++] = v
      }
    }
  }
  if (n > 0) desde(Math.min(Math.max(0, primera), n - 1))
  while (hechas < n) {
    while (grupo[siguiente] !== -1) siguiente++
    desde(siguiente)
  }
  inicio.push(n)
  return { orden, padre, nivel, grupo, inicio: Int32Array.from(inicio) }
}

/**
 * One group's search from any of its words, in the shape «Buscar un camino»
 * draws: the words in the order discovered, and each one's parent as an
 * index into that same list.
 */
export function buscarDesde(vecinos: readonly Int32Array[], semilla: number): { orden: number[]; padres: number[] } {
  const orden = [semilla]
  const padres = [-1]
  const posicion = new Map([[semilla, 0]])
  for (let cabeza = 0; cabeza < orden.length; cabeza++) {
    for (const v of vecinos[orden[cabeza]]) {
      if (posicion.has(v)) continue
      posicion.set(v, orden.length)
      orden.push(v)
      padres.push(cabeza)
    }
  }
  return { orden, padres }
}
