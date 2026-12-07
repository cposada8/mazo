/**
 * A ladder's graph (Phase 131): what one or more players walked on it, and
 * one shortest path, as nodes and edges ready to draw.
 *
 * Nothing new is stored for it. Every word a player typed is already kept,
 * in order — going back is a try too, and a hint rides among them — so the
 * walk is rebuilt from the tries: a new word is a step (an edge from the
 * word you were on), a word already on your path is a jump back (no edge),
 * and what was dropped on the way back is a dead end.
 *
 * A word's row is its distance to the goal: the start sits at par, the goal
 * at 0, and a step that went away from the goal visibly climbs. Within a
 * row words are ordered to cross as few edges as can be.
 *
 * Pure and light: no word lists. The distances come from the server's view,
 * so the board can import this by its own path.
 */

/** Who walked an edge: a seat, or the shortest path. */
export type Quien = number | 'corto'

export type NodoRecorrido = {
  readonly palabra: string
  /** Steps from it to the goal. */
  readonly fila: number
  readonly inicio: boolean
  readonly meta: boolean
  /** On the shortest path shown. */
  readonly corto: boolean
  /** Seats whose finished path goes through it. */
  readonly finales: readonly number[]
  /** Seats that stood on it and left it by going back: a dead end for them. */
  readonly callejones: readonly number[]
  /** Every seat that stood on it, and at which of their steps first (1-based; 0 the start). */
  readonly visitas: readonly { readonly asiento: number; readonly paso: number }[]
  /** Hints asked from it, by seat. */
  readonly pistas: Readonly<Record<number, number>>
}

export type AristaRecorrido = {
  readonly de: string
  readonly a: string
  readonly quien: Quien
  /** On that player's finished path (always, for the shortest one). */
  readonly final: boolean
  /** Its place among that player's steps, 1-based. */
  readonly orden: number
  /** When it was taken, ms from the race's start; absent for the shortest path and older races. */
  readonly en?: number
}

/** One thing a player did, in order: what a replay plays. */
export type EventoRecorrido = {
  readonly asiento: number
  readonly tipo: 'paso' | 'volver' | 'pista'
  /** The word reached (for a hint, the word it was asked from). */
  readonly palabra: string
  /** The word they were on. */
  readonly desde: string
  readonly orden: number
  readonly en?: number
}

/** Two words on the graph one letter apart that nobody stepped between (the owner, 2026-12-07). */
export type ConexionRecorrido = { readonly de: string; readonly a: string }

export type Recorrido = {
  readonly inicio: string
  readonly meta: string
  readonly nodos: readonly NodoRecorrido[]
  readonly aristas: readonly AristaRecorrido[]
  /**
   * Every other pair of words on the graph that are one step apart — «todas
   * las palabras que se hayan usado deben ser tenidas en cuenta para las
   * conexiones». Not a path anyone walked: the ways that were there.
   */
  readonly conexiones: readonly ConexionRecorrido[]
  /** Each seat's doings, in order. */
  readonly eventos: readonly EventoRecorrido[]
  /** The highest row. */
  readonly alto: number
}

/** One player's tries on a ladder: what `recorridoDe` reads. */
export type Andado = {
  readonly asiento: number
  readonly intentos: readonly { readonly palabra: string; readonly en?: number; readonly pista?: unknown }[]
}

/** What asks for a hint among the tries (the engine's `PISTA`). */
const PISTA = '?'

/** One letter changed, in place (the engine's `esPaso`, here without the word lists). */
function unPaso(de: string, a: string): boolean {
  const x = [...de]
  const y = [...a]
  if (x.length !== y.length) return false
  let distintas = 0
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) distintas++
  return distintas === 1
}

/**
 * The graph of one ladder: `andados` are the players to draw, `corto` the
 * shortest path (empty to leave it out), `distancias` each word's steps to
 * the goal as the server counted them.
 */
export function recorridoDe(opciones: {
  readonly inicio: string
  readonly meta: string
  readonly andados: readonly Andado[]
  readonly corto: readonly string[]
  readonly distancias: Readonly<Record<string, number>>
}): Recorrido {
  const { inicio, meta, andados, corto, distancias } = opciones
  type Nodo = {
    palabra: string
    finales: Set<number>
    pisaron: Set<number>
    visitas: { asiento: number; paso: number }[]
    pistas: Record<number, number>
  }
  const nodos = new Map<string, Nodo>()
  const orden: string[] = []
  const nodo = (palabra: string) => {
    let n = nodos.get(palabra)
    if (!n) {
      n = { palabra, finales: new Set(), pisaron: new Set(), visitas: [], pistas: {} }
      nodos.set(palabra, n)
      orden.push(palabra)
    }
    return n
  }
  const aristas: AristaRecorrido[] = []
  const eventos: EventoRecorrido[] = []

  nodo(inicio)
  // The shortest path first: it anchors the layout, down the middle.
  for (let i = 1; i < corto.length; i++) {
    nodo(corto[i])
    aristas.push({ de: corto[i - 1], a: corto[i], quien: 'corto', final: true, orden: i })
  }
  nodo(meta)

  for (const { asiento, intentos } of andados) {
    const camino = [inicio]
    const visitar = (palabra: string, paso: number) => {
      const n = nodo(palabra)
      if (!n.pisaron.has(asiento)) n.visitas.push({ asiento, paso })
      n.pisaron.add(asiento)
    }
    visitar(inicio, 0)
    const pasos: { de: string; a: string; orden: number; en?: number }[] = []
    let n = 0
    for (const intento of intentos) {
      const aqui = camino[camino.length - 1]
      n++
      if (intento.palabra === PISTA) {
        const p = nodo(aqui).pistas
        p[asiento] = (p[asiento] ?? 0) + 1
        eventos.push({ asiento, tipo: 'pista', palabra: aqui, desde: aqui, orden: n, ...(intento.en !== undefined ? { en: intento.en } : {}) })
        continue
      }
      const ya = camino.indexOf(intento.palabra)
      const en = intento.en !== undefined ? { en: intento.en } : {}
      if (ya >= 0) {
        camino.length = ya + 1
        eventos.push({ asiento, tipo: 'volver', palabra: intento.palabra, desde: aqui, orden: n, ...en })
        continue
      }
      camino.push(intento.palabra)
      visitar(intento.palabra, camino.length - 1)
      pasos.push({ de: aqui, a: intento.palabra, orden: n, ...en })
      eventos.push({ asiento, tipo: 'paso', palabra: intento.palabra, desde: aqui, orden: n, ...en })
    }
    for (const palabra of camino) nodos.get(palabra)!.finales.add(asiento)
    const enElFinal = new Set(camino.slice(1).map((a, i) => `${camino[i]}>${a}`))
    // The same step taken twice (into a dead end, back, and in again) is one edge: the last time.
    const ultimos = new Map<string, (typeof pasos)[number]>()
    for (const p of pasos) ultimos.set(`${p.de}>${p.a}`, p)
    for (const [clave, p] of ultimos) aristas.push({ ...p, quien: asiento, final: enElFinal.has(clave) })
  }

  const conocidas = orden.map((p) => distancias[p]).filter((d): d is number => d !== undefined)
  const masLejos = conocidas.length > 0 ? Math.max(...conocidas) : 0
  const enCorto = new Set(corto)
  const lista: NodoRecorrido[] = orden.map((palabra) => {
    const n = nodos.get(palabra)!
    return {
      palabra,
      // A word with no way to the goal sits above all the rest.
      fila: palabra === meta ? 0 : (distancias[palabra] ?? masLejos + 1),
      inicio: palabra === inicio,
      meta: palabra === meta,
      corto: enCorto.has(palabra),
      finales: [...n.finales],
      callejones: [...n.pisaron].filter((a) => !n.finales.has(a)),
      visitas: n.visitas,
      pistas: n.pistas,
    }
  })
  const andadas = new Set(aristas.map(({ de, a }) => [de, a].sort().join('>')))
  const conexiones: ConexionRecorrido[] = []
  for (let i = 0; i < orden.length; i++) {
    for (let j = i + 1; j < orden.length; j++) {
      const [de, a] = [orden[i], orden[j]]
      if (unPaso(de, a) && !andadas.has([de, a].sort().join('>'))) conexiones.push({ de, a })
    }
  }
  return {
    inicio,
    meta,
    nodos: lista,
    aristas,
    conexiones,
    eventos,
    alto: Math.max(0, ...lista.map((n) => n.fila)),
  }
}

/** Where each word goes: its row, and its place in that row (0-based) of `ancho`. */
export type Lugar = { readonly fila: number; readonly columna: number; readonly ancho: number }

/**
 * Places every word of a graph: rows by distance to the goal; within a row,
 * the shortest path first, then in the order they were first reached, then
 * each word moved to the average place of its neighbours — down the rows
 * and back up, twice — so edges cross as little as they can.
 */
export function disponer(recorrido: Recorrido): Map<string, Lugar> {
  const filas = new Map<number, string[]>()
  for (const n of recorrido.nodos) {
    const fila = filas.get(n.fila)
    if (fila) fila.push(n.palabra)
    else filas.set(n.fila, [n.palabra])
  }
  const vecinos = new Map<string, string[]>()
  for (const { de, a } of [...recorrido.aristas, ...recorrido.conexiones]) {
    vecinos.set(de, [...(vecinos.get(de) ?? []), a])
    vecinos.set(a, [...(vecinos.get(a) ?? []), de])
  }
  const lugar = new Map<string, number>()
  const anotar = () => {
    for (const fila of filas.values()) {
      fila.forEach((p, i) => lugar.set(p, (i + 0.5) / fila.length))
    }
  }
  anotar()
  const numeros = [...filas.keys()].sort((a, b) => b - a)
  const barrer = (orden: number[], hacia: (fila: number) => number) => {
    for (const f of orden) {
      const fila = filas.get(f)!
      const peso = (p: string) => {
        const cerca = (vecinos.get(p) ?? []).filter((v) => filas.get(hacia(f))?.includes(v))
        return cerca.length === 0 ? lugar.get(p)! : cerca.reduce((s, v) => s + lugar.get(v)!, 0) / cerca.length
      }
      const pesos = new Map(fila.map((p) => [p, peso(p)]))
      fila.sort((a, b) => pesos.get(a)! - pesos.get(b)!)
      fila.forEach((p, i) => lugar.set(p, (i + 0.5) / fila.length))
    }
  }
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    // Down from the start: each row placed against the one above; then up against the one below.
    barrer(numeros.slice(1), (f) => f + 1)
    barrer([...numeros].reverse().slice(1), (f) => f - 1)
  }
  const lugares = new Map<string, Lugar>()
  for (const [f, fila] of filas) fila.forEach((p, columna) => lugares.set(p, { fila: f, columna, ancho: fila.length }))
  return lugares
}
