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
 *
 * `distancias: null` is a ladder still being walked (the owner, 2026-12-07:
 * the graph at any moment, «hasta durante una palabra»): nothing may say how
 * far the goal is, so the rows count steps from the start instead, among
 * the words walked, and the goal sits alone at the bottom, linked to none.
 */
export function recorridoDe(opciones: {
  readonly inicio: string
  readonly meta: string
  readonly andados: readonly Andado[]
  readonly corto: readonly string[]
  readonly distancias: Readonly<Record<string, number>> | null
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

  const suelta = distancias === null
  const filaDe = suelta ? filasDesdeElInicio(inicio, meta, orden) : distancias
  const conocidas = orden.map((p) => filaDe[p]).filter((d): d is number => d !== undefined)
  const masLejos = conocidas.length > 0 ? Math.max(...conocidas) : 0
  const enCorto = new Set(corto)
  const lista: NodoRecorrido[] = orden.map((palabra) => {
    const n = nodos.get(palabra)!
    return {
      palabra,
      // A word with no way to the goal sits above all the rest.
      fila: palabra === meta ? 0 : (filaDe[palabra] ?? masLejos + 1),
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
      if (suelta && (de === meta || a === meta)) continue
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

/**
 * Rows for a ladder still being walked: the start on top, then each word by
 * its fewest steps from the start among the words walked, and the goal
 * alone at the bottom (row 0), an empty row apart — right under the last
 * word it would look one step away. Says nothing a player has not seen.
 */
function filasDesdeElInicio(inicio: string, meta: string, palabras: readonly string[]): Record<string, number> {
  const otras = palabras.filter((p) => p !== meta)
  const desde = new Map<string, number>([[inicio, 0]])
  const cola = [inicio]
  while (cola.length > 0) {
    const p = cola.shift()!
    for (const q of otras) {
      if (!desde.has(q) && unPaso(p, q)) {
        desde.set(q, desde.get(p)! + 1)
        cola.push(q)
      }
    }
  }
  const lejos = Math.max(0, ...desde.values())
  const filas: Record<string, number> = {}
  for (const p of otras) filas[p] = lejos - (desde.get(p) ?? lejos) + 2
  return filas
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

/** A word's place in the network view, in pixels. */
export type Punto = { readonly x: number; readonly y: number }

/**
 * The network view (the owner, 2026-12-07, with a picture of a social
 * network as the idea): every link the same thin line, the words placed by
 * forces — linked words pull together, every pair pushes apart — with the
 * start held at the top and the goal at the bottom. It starts from the rows
 * of `disponer`, so the same graph always lands the same way.
 */
export function disponerComoRed(recorrido: Recorrido, ancho: number): { lugares: Map<string, Punto>; alto: number } {
  const palabras = recorrido.nodos.map((n) => n.palabra)
  const n = palabras.length
  const alto = Math.max(320, Math.round(Math.sqrt(n) * 120))
  const filas = disponer(recorrido)
  const margenX = 50
  const margenY = 28
  const x = new Map<string, number>()
  const y = new Map<string, number>()
  for (const p of palabras) {
    const l = filas.get(p)!
    x.set(p, margenX + ((l.columna + 0.5) / l.ancho) * (ancho - 2 * margenX))
    y.set(p, margenY + (recorrido.alto === 0 ? 0.5 : 1 - l.fila / recorrido.alto) * (alto - 2 * margenY))
  }
  // The start alone on top, the goal alone at the bottom; everything else between.
  const arriba = margenY + 44
  const abajo = alto - margenY - 44
  const entre = (v: number) => Math.min(abajo, Math.max(arriba, v))
  for (const p of palabras) {
    if (p === recorrido.inicio) y.set(p, margenY)
    else if (p === recorrido.meta) y.set(p, alto - margenY)
    else y.set(p, entre(y.get(p)!))
  }
  const lazos = new Set<string>()
  for (const { de, a } of [...recorrido.aristas, ...recorrido.conexiones]) lazos.add([de, a].sort().join('>'))
  const pares = [...lazos].map((c) => c.split('>') as [string, string])
  const k = Math.sqrt(((ancho - 2 * margenX) * (alto - 2 * margenY)) / Math.max(1, n)) * 0.9
  const fijo = (p: string) => p === recorrido.inicio || p === recorrido.meta
  let temperatura = ancho / 8
  for (let vuelta = 0; vuelta < 250; vuelta++) {
    const dx = new Map(palabras.map((p) => [p, 0]))
    const dy = new Map(palabras.map((p) => [p, 0]))
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const [p, q] = [palabras[i], palabras[j]]
        let ex = x.get(p)! - x.get(q)!
        let ey = y.get(p)! - y.get(q)!
        let d = Math.hypot(ex, ey)
        if (d < 0.01) {
          ex = 0.01 * (i - j)
          ey = 0.01
          d = Math.hypot(ex, ey)
        }
        const f = (k * k) / d
        dx.set(p, dx.get(p)! + (ex / d) * f)
        dy.set(p, dy.get(p)! + (ey / d) * f)
        dx.set(q, dx.get(q)! - (ex / d) * f)
        dy.set(q, dy.get(q)! - (ey / d) * f)
      }
    }
    for (const [p, q] of pares) {
      const ex = x.get(p)! - x.get(q)!
      const ey = y.get(p)! - y.get(q)!
      const d = Math.max(0.01, Math.hypot(ex, ey))
      const f = (d * d) / k
      dx.set(p, dx.get(p)! - (ex / d) * f)
      dy.set(p, dy.get(p)! - (ey / d) * f)
      dx.set(q, dx.get(q)! + (ex / d) * f)
      dy.set(q, dy.get(q)! + (ey / d) * f)
    }
    for (const p of palabras) {
      const mx = dx.get(p)!
      const my = dy.get(p)!
      const d = Math.max(0.01, Math.hypot(mx, my))
      const paso = Math.min(d, temperatura)
      x.set(p, Math.min(ancho - margenX, Math.max(margenX, x.get(p)! + (mx / d) * paso)))
      // The start stays on top and the goal at the bottom; they slide sideways only.
      if (!fijo(p)) y.set(p, entre(y.get(p)! + (my / d) * paso))
    }
    temperatura = Math.max(1, temperatura * 0.97)
  }
  // Last, no two words on top of each other: push apart any pair closer than a pill.
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    let movio = false
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const [p, q] = [palabras[i], palabras[j]]
        const ex = x.get(q)! - x.get(p)!
        const ey = y.get(q)! - y.get(p)!
        const solapeX = 76 - Math.abs(ex)
        const solapeY = 34 - Math.abs(ey)
        if (solapeX > 0 && solapeY > 0) {
          movio = true
          if (solapeX < solapeY * 2) {
            const s = (ex >= 0 ? 1 : -1) * (solapeX / 2 + 0.5)
            x.set(p, Math.min(ancho - margenX, Math.max(margenX, x.get(p)! - s)))
            x.set(q, Math.min(ancho - margenX, Math.max(margenX, x.get(q)! + s)))
          } else {
            const s = (ey >= 0 ? 1 : -1) * (solapeY / 2 + 0.5)
            if (!fijo(p)) y.set(p, entre(y.get(p)! - s))
            if (!fijo(q)) y.set(q, entre(y.get(q)! + s))
          }
        }
      }
    }
    if (!movio) break
  }
  return { lugares: new Map(palabras.map((p) => [p, { x: x.get(p)!, y: y.get(p)! }])), alto }
}
