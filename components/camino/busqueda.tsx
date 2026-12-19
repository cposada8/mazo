'use client'

/**
 * «Buscar un camino» (Phase 136): two words in, and the breadth-first search
 * between them told as it went — the start in the middle, a ring per level,
 * each word appearing as it is discovered, the word being expanded marked,
 * until the goal turns up and the path found draws itself back to the start.
 *
 * The layout is a radial tree: each word sits in its level's ring, inside
 * the slice of its parent, so a word's family stays together. Rings take
 * room by how many words they hold, so a crowded level is a wide band and
 * the drawing keeps an even density from the middle out. The camera follows
 * the front of the search until you move it yourself.
 *
 * Every word is there: zoom in and they get their names, tap one for its
 * chain back to the start, or read them all, level by level, below.
 *
 * Behind the panel's key (`/panel/camino`): it would solve a race's ladder.
 */

import { ExternalLink, Locate, Minus, Pause, Play, Plus, RotateCcw, SkipForward } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { caminoEncontrado, nivelesDe } from '@/lib/engine/camino/busqueda'
import { LARGOS_CAMINO } from '@/lib/engine/camino/opciones'
import { cn } from '@/lib/utils'
import type { RespuestaDeBusqueda } from '@/app/panel/camino/acciones'
import { VERDE } from './grafo'

/** The search as the server sends it: the words as one string, the parents as indexes. */
export type BusquedaEnviada = {
  readonly largo: number
  readonly palabras: string
  readonly padres: readonly number[]
  readonly meta: number | null
  readonly total: number
  /** Words the plain search had found at the goal; past it, a race's players' words (after v2.16.1). */
  readonly corte?: number
}

/** The search as the page holds it. */
export type Resultado = {
  readonly de: string
  readonly a: string
  readonly palabras: readonly string[]
  readonly padres: readonly number[]
  readonly niveles: readonly number[]
  readonly meta: number | null
  readonly camino: readonly string[] | null
  /** Words of that length in the list. */
  readonly total: number
  /**
   * How many of `palabras` the search found: the rest (after v2.16.1) are
   * words a race's players typed farther out than the goal, with the chains
   * they were discovered through — drawn only as the players walk them.
   */
  readonly corte: number
}

/** From what the server sent to what the drawing reads. `hasta` names the goal when it was never found. */
export function leerBusqueda(cuerpo: BusquedaEnviada, hasta: string): Resultado {
  const { largo, meta } = cuerpo
  const letras = [...cuerpo.palabras]
  const palabras: string[] = []
  for (let i = 0; i < letras.length; i += largo) palabras.push(letras.slice(i, i + largo).join(''))
  const padres = [...cuerpo.padres]
  return {
    de: palabras[0],
    a: meta === null ? hasta.trim().toUpperCase() : palabras[meta],
    palabras,
    padres,
    niveles: nivelesDe(padres),
    meta,
    camino: caminoEncontrado({ palabras, padres, meta }),
    total: cuerpo.total,
    corte: Math.min(cuerpo.corte ?? palabras.length, palabras.length),
  }
}

/**
 * A player drawn over the search (Phase 144): every word they typed on the
 * ladder lights in their colour as the search discovers it; once the search
 * and its path are told, each player walks their words step by step (after
 * v2.16.1) — back-steps leave what they undid dashed — and ends on the path
 * they ended with.
 */
export type JugadorEnBusqueda = {
  readonly nombre: string
  /** A CSS colour; `var(--x)` is read from the page. */
  readonly color: string
  readonly palabras: readonly string[]
  readonly camino: readonly string[]
}

/** Asks the server for a ladder's search: the search, or why not. */
export type PedirBusqueda = (escalera: string) => Promise<BusquedaEnviada | { readonly mensaje: string }>

/**
 * The search on one ladder of a race (Phase 144), inside «Ver el grafo»:
 * asked for when opened, then told exactly as the panel's is, with the
 * players chosen in the graph drawn over it.
 */
export function BusquedaDeEscalera({
  escalera,
  meta,
  jugadores,
  pedir,
}: {
  /** The ladder as the race stores it. */
  escalera: string
  meta: string
  jugadores: readonly JugadorEnBusqueda[]
  pedir: PedirBusqueda
}) {
  const [respuesta, setRespuesta] = useState<Resultado | { mensaje: string } | null>(null)
  useEffect(() => {
    let vigente = true
    pedir(escalera)
      .then((cuerpo) => vigente && setRespuesta('mensaje' in cuerpo ? cuerpo : leerBusqueda(cuerpo, meta)))
      .catch(() => vigente && setRespuesta({ mensaje: 'No se pudo traer la búsqueda. ¿Hay conexión?' }))
    return () => {
      vigente = false
    }
  }, [pedir, escalera, meta])
  if (respuesta === null) return <p className="text-muted-foreground py-10 text-center text-sm">Buscando…</p>
  if ('mensaje' in respuesta) {
    return (
      <p role="alert" className="text-destructive py-10 text-center text-sm">
        {respuesta.mensaje}
      </p>
    )
  }
  return <BusquedaEnAccion resultado={respuesta} jugadores={jugadores} />
}

/** The words the search is discovering right now. */
export const AZUL = 'oklch(0.62 0.15 250)'
/** The word being expanded. */
const AMBAR = 'oklch(0.75 0.15 75)'

/** The drawing's radius, in its own units. */
const RADIO = 1000
const ESPERA_INICIAL = 700
const PAUSA_ENTRE_NIVELES = 300
const MS_POR_PALABRA = 320
const MIN_MS_POR_NIVEL = 800
const MAX_MS_POR_NIVEL = 2600
const PAUSA_ANTES_DEL_CAMINO = 600
const MS_POR_PASO_DEL_CAMINO = 380
/** After the path found, the players walk: a pause, then one step each per beat. */
const PAUSA_ANTES_DE_JUGADORES = 700
const MS_POR_MOVIDA = 520
/** Each ring past the search's last, for the words only the players reached. */
const BANDA_DE_JUGADORES = RADIO * 0.16
/** A word just discovered grows in over this long. */
const MS_DE_APARICION = 450
/** Names are drawn when no more than this many words are on screen. */
const MAX_NOMBRES_EN_PANTALLA = 400

const numero = new Intl.NumberFormat('es')

export function BuscadorDeCamino({
  deInicial,
  aInicial,
  completoInicial = false,
  buscar: pedir,
}: {
  deInicial: string
  aInicial: string
  /** Over the whole dictionary (Phase 149). */
  completoInicial?: boolean
  /** The panel's action: the search, or why not. */
  buscar: (de: string, a: string, diccionario: 'comunes' | 'completo') => Promise<RespuestaDeBusqueda>
}) {
  const [de, setDe] = useState(deInicial)
  const [a, setA] = useState(aInicial)
  const [completo, setCompleto] = useState(completoInicial)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const buscar = useCallback(async (desde: string, hasta: string, todo: boolean) => {
    setCargando(true)
    setError(null)
    try {
      const cuerpo = await pedir(desde, hasta, todo ? 'completo' : 'comunes')
      if ('mensaje' in cuerpo) {
        setError(cuerpo.mensaje)
        return
      }
      const leido = leerBusqueda(cuerpo, hasta)
      setResultado(leido)
      const url = new URL(window.location.href)
      url.searchParams.set('de', leido.de)
      url.searchParams.set('a', hasta.trim().toUpperCase())
      if (todo) url.searchParams.set('dic', 'completo')
      else url.searchParams.delete('dic')
      window.history.replaceState(window.history.state, '', url)
    } catch {
      setError('No se pudo buscar. ¿Hay conexión?')
    } finally {
      setCargando(false)
    }
  }, [pedir])

  // A link with both words searches at once.
  const yaBuscada = useRef(false)
  useEffect(() => {
    if (yaBuscada.current || !deInicial || !aInicial) return
    yaBuscada.current = true
    void buscar(deInicial, aInicial, completoInicial)
  }, [buscar, deInicial, aInicial, completoInicial])

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void buscar(de, a, completo)
        }}
      >
        <div role="radiogroup" aria-label="Diccionario" className="bg-card grid grid-cols-2 gap-1 rounded-md border p-1">
          {([false, true] as const).map((todo) => (
            <button
              key={String(todo)}
              type="button"
              role="radio"
              aria-checked={completo === todo}
              onClick={() => setCompleto(todo)}
              className={cn(
                'rounded px-3 py-2 text-sm font-medium transition-colors',
                completo === todo ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {todo ? 'Diccionario completo' : 'Las comunes'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Desde" valor={de} alCambiar={setDe} />
          <Campo etiqueta="Hasta" valor={a} alCambiar={setA} />
        </div>
        <button
          type="submit"
          disabled={cargando || !de.trim() || !a.trim()}
          className="boton"
        >
          {cargando ? 'Buscando…' : 'Buscar'}
        </button>
        <p className="text-muted-foreground text-xs">
          Dos palabras del mismo largo, de {LARGOS_CAMINO.join(', ').replace(/, (\d+)$/, ' o $1')} letras. Un paso cambia
          una letra, en su lugar.{' '}
          {completo
            ? 'Con el diccionario completo, el de antes de la limpieza: también las palabras raras, como ACLLA.'
            : 'Con las palabras del juego: las que se usan.'}
        </p>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </form>

      {resultado && <BusquedaEnAccion key={`${resultado.de}-${resultado.a}`} resultado={resultado} />}
    </div>
  )
}

function Campo({ etiqueta, valor, alCambiar }: { etiqueta: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted-foreground text-xs font-medium">{etiqueta}</span>
      <input
        value={valor}
        onChange={(e) => alCambiar(e.target.value.toUpperCase())}
        maxLength={8}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="bg-card rounded-md border px-3 py-2.5 font-mono text-lg tracking-widest uppercase"
      />
    </label>
  )
}

/** Where each word sits, and the rings. */
type Disposicion = { readonly x: Float32Array; readonly y: Float32Array; readonly radios: readonly number[] }

/** A number in [0, 1) that is always the same for the same word. */
function azar(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

export function disponerBusqueda(
  padres: readonly number[],
  niveles: readonly number[],
  corte: number = padres.length,
): Disposicion {
  const n = padres.length
  const hastaCorte = Math.max(1, Math.min(corte, n))
  const ultimoDelCorte = niveles[hastaCorte - 1] ?? 0
  const ultimo = Math.max(ultimoDelCorte, niveles[n - 1] ?? 0)
  // Each ring's outer edge: its area is its share of the words the search found.
  // Past it, the players' words get a band each, as narrow as a few words need.
  const radios: number[] = []
  let acumulado = 0
  for (let k = 0, i = 0; k <= ultimo; k++) {
    if (k > ultimoDelCorte) {
      radios.push(radios[k - 1] + BANDA_DE_JUGADORES)
      continue
    }
    while (i < hastaCorte && niveles[i] === k) {
      acumulado++
      i++
    }
    radios.push(RADIO * Math.sqrt(acumulado / hastaCorte))
  }
  // Each word's slice of the circle is its share of its parent's, by the words below it.
  const debajo = new Int32Array(n).fill(1)
  for (let i = n - 1; i > 0; i--) debajo[padres[i]] += debajo[i]
  const desde = new Float64Array(n)
  const ancho = new Float64Array(n)
  const libre = new Float64Array(n)
  desde[0] = -Math.PI / 2
  ancho[0] = 2 * Math.PI
  libre[0] = desde[0]
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  for (let i = 1; i < n; i++) {
    const p = padres[i]
    ancho[i] = (ancho[p] * debajo[i]) / (debajo[p] - 1)
    desde[i] = libre[p]
    libre[p] += ancho[i]
    libre[i] = desde[i]
    const angulo = desde[i] + ancho[i] / 2
    const k = niveles[i]
    const dentro = radios[k - 1]
    const fuera = radios[k]
    // Spread over the band, not on one circle, so a crowded ring is a cloud.
    const u = 0.1 + 0.8 * azar(i)
    const r = Math.sqrt(dentro * dentro + u * (fuera * fuera - dentro * dentro))
    x[i] = r * Math.cos(angulo)
    y[i] = r * Math.sin(angulo)
  }
  return { x, y, radios }
}

/** When each word appears, and when the path is drawn. */
type Linea = {
  readonly aparece: Float64Array
  /** When the search ends: the goal found, or the last word seen. */
  readonly finBusqueda: number
  /** When each step of the path, from the goal back, is drawn. */
  readonly pasos: readonly number[]
  readonly total: number
  /** Each level's first word. */
  readonly inicioDeNivel: readonly number[]
  /** When the players' first step is drawn; each next one MS_POR_MOVIDA later. */
  readonly inicioJugadores: number
}

function lineaDeTiempo(niveles: readonly number[], largoDelCamino: number | null, movidas = 0): Linea {
  const n = niveles.length
  const aparece = new Float64Array(n)
  const inicioDeNivel = [0]
  let t = ESPERA_INICIAL
  for (let i = 1; i < n; ) {
    const k = niveles[i]
    let fin = i
    while (fin < n && niveles[fin] === k) fin++
    inicioDeNivel.push(i)
    const cuantas = fin - i
    const dura = Math.min(MAX_MS_POR_NIVEL, Math.max(MIN_MS_POR_NIVEL, cuantas * MS_POR_PALABRA))
    for (let j = 0; j < cuantas; j++) aparece[i + j] = t + (dura * (j + 1)) / cuantas
    t += dura + PAUSA_ENTRE_NIVELES
    i = fin
  }
  const finBusqueda = n > 1 ? aparece[n - 1] : ESPERA_INICIAL
  const pasos: number[] = []
  if (largoDelCamino !== null) {
    for (let s = 1; s < largoDelCamino; s++) pasos.push(finBusqueda + PAUSA_ANTES_DEL_CAMINO + s * MS_POR_PASO_DEL_CAMINO)
  }
  const inicioJugadores = (pasos.at(-1) ?? finBusqueda) + PAUSA_ANTES_DE_JUGADORES
  const total = movidas > 0 ? inicioJugadores + (movidas - 1) * MS_POR_MOVIDA + 600 : (pasos.at(-1) ?? finBusqueda) + 400
  return { aparece, finBusqueda, pasos, total, inicioDeNivel, inicioJugadores }
}

/** How many words have appeared by `t`. */
function vistasEn(aparece: Float64Array, t: number): number {
  let bajo = 1
  let alto = aparece.length
  while (bajo < alto) {
    const medio = (bajo + alto) >> 1
    if (aparece[medio] <= t) bajo = medio + 1
    else alto = medio
  }
  return bajo
}

type Camara = { x: number; y: number; k: number }
type Colores = { tinta: string; tenue: string; fondo: string; borde: string; fuente: string }

function leerColores(elemento: HTMLElement): Colores {
  const estilo = getComputedStyle(elemento)
  const variable = (nombre: string, otro: string) => estilo.getPropertyValue(nombre).trim() || otro
  return {
    tinta: variable('--foreground', '#111'),
    tenue: variable('--muted-foreground', '#888'),
    fondo: variable('--background', '#fff'),
    borde: variable('--border', '#ddd'),
    fuente: estilo.fontFamily,
  }
}

export function BusquedaEnAccion({
  resultado,
  jugadores = [],
  final,
}: {
  resultado: Resultado
  /** The players to draw over it (Phase 144): none in the panel's own search. */
  jugadores?: readonly JugadorEnBusqueda[]
  /**
   * What to say once it is over, when the search has no goal: a whole group
   * walked from its seed («Los grupos», Phase 155).
   */
  final?: React.ReactNode
}) {
  const { palabras, padres, niveles, meta, camino, corte } = resultado
  // What the search found; past `corte`, only words the players walked to.
  const n = corte
  const indiceDe = useMemo(() => new Map(palabras.map((p, i) => [p, i] as const)), [palabras])
  // Each player's words as indexes into the search, and their walk as states:
  // after each step, the path they stood on and how many links they had drawn.
  // A word the search does not hold (the list changed since) is counted apart.
  const sobre = useMemo(
    () =>
      jugadores.map((j) => {
        const tramos: [number, number][] = []
        let pila = [0]
        const estados = [{ pila, tramos: 0 }]
        for (const p of j.palabras) {
          const i = indiceDe.get(p)
          if (i === undefined) continue
          const ya = pila.indexOf(i)
          if (ya >= 0) pila = pila.slice(0, ya + 1)
          else {
            tramos.push([pila[pila.length - 1], i])
            pila = [...pila, i]
          }
          estados.push({ pila, tramos: tramos.length })
        }
        return {
          ...j,
          indices: j.palabras.map((p) => indiceDe.get(p)).filter((i): i is number => i !== undefined),
          tramos,
          estados,
          fuera: j.palabras.filter((p) => !indiceDe.has(p)).length,
        }
      }),
    [jugadores, indiceDe],
  )
  const movidas = Math.max(0, ...sobre.map((j) => j.estados.length - 1))
  const disposicion = useMemo(() => disponerBusqueda(padres, niveles, corte), [padres, niveles, corte])
  const linea = useMemo(
    () => lineaDeTiempo(niveles.slice(0, corte), camino?.length ?? null, movidas),
    [niveles, corte, camino, movidas],
  )
  // How far the drawing must reach once the search is over: its last ring, or a player's farthest word.
  const alcance = useMemo(() => {
    let r = disposicion.radios[niveles[corte - 1] ?? 0] ?? RADIO
    for (const j of sobre) for (const i of j.indices) r = Math.max(r, Math.hypot(disposicion.x[i], disposicion.y[i]) + RADIO * 0.04)
    return r
  }, [disposicion, niveles, corte, sobre])
  // The path's indexes, goal first.
  const indicesDelCamino = useMemo(() => {
    const lista: number[] = []
    if (meta !== null) for (let i = meta; i !== -1; i = padres[i]) lista.push(i)
    return lista
  }, [meta, padres])

  const [t, setTEstado] = useState(0)
  const tActual = useRef(0)
  const setT = useCallback((nuevo: number) => {
    tActual.current = nuevo
    setTEstado(nuevo)
  }, [])
  const [tocando, setTocando] = useState(true)
  const [rapido, setRapido] = useState(false)
  const [siguiendo, setSiguiendo] = useState(true)
  const [elegida, setElegida] = useState<number | null>(null)

  const vistas = vistasEn(linea.aparece, t)
  const nivelActual = niveles[vistas - 1]
  const buscando = t < linea.finBusqueda
  const expandiendo = buscando && vistas < n ? padres[vistas] : null
  const pasosDibujados = linea.pasos.filter((p) => p <= t).length
  const terminado = t >= linea.total
  // The players' walk: steps taken by now, each one's state, and the words each has stood on.
  const caminando = movidas > 0 && t >= linea.inicioJugadores
  const movidasHechas = caminando ? Math.min(movidas, Math.floor((t - linea.inicioJugadores) / MS_POR_MOVIDA) + 1) : 0
  const andando = sobre.map((j) => {
    const estado = j.estados[Math.min(movidasHechas, j.estados.length - 1)]
    const pisadas = new Set<number>(estado.pila)
    for (const [a, b] of j.tramos.slice(0, estado.tramos)) pisadas.add(a).add(b)
    return { ...estado, pisadas, sigue: movidasHechas < j.estados.length - 1 }
  })

  // The clock.
  useEffect(() => {
    if (!tocando) return
    let anterior = performance.now()
    let id = requestAnimationFrame(function cuadro(ahora) {
      const dt = (ahora - anterior) * (rapido ? 4 : 1)
      anterior = ahora
      const siguiente = Math.min(linea.total, tActual.current + dt)
      tActual.current = siguiente
      setT(siguiente)
      if (siguiente >= linea.total) setTocando(false)
      else id = requestAnimationFrame(cuadro)
    })
    return () => cancelAnimationFrame(id)
  }, [tocando, rapido, linea.total, setT])

  // The canvas, its size and its camera.
  const envoltura = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 })
  const camara = useRef<Camara>({ x: 0, y: 0, k: 0 })
  const [, setMovida] = useState(0)
  const redibujar = useCallback(() => setMovida((m) => m + 1), [])

  useEffect(() => {
    const el = envoltura.current
    if (!el) return
    const observador = new ResizeObserver(() => {
      const ancho = el.clientWidth
      setTamano({ ancho, alto: Math.round(Math.min(ancho * 1.05, window.innerHeight * 0.68)) })
    })
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  /** The scale that fits a circle of radius `r` in the canvas. */
  const escalaPara = useCallback(
    (r: number) => (Math.min(tamano.ancho, tamano.alto) / 2 - 16) / Math.max(r, RADIO * 0.02),
    [tamano],
  )

  // Following: the camera eases to hold the search's front, then everything for the path.
  useEffect(() => {
    if (!siguiendo || tamano.ancho === 0) return
    const cam = camara.current
    const radio = buscando ? disposicion.radios[Math.max(1, nivelActual)] ?? RADIO : alcance
    const objetivo = escalaPara(radio * 1.15)
    // Eased while it plays; at once when the slider moves it.
    const paso = cam.k === 0 || !tocando ? 1 : 0.12
    cam.k += (objetivo - cam.k) * paso
    cam.x -= cam.x * paso
    cam.y -= cam.y * paso
  })

  // Drawing.
  const colores = useRef<Colores | null>(null)
  useEffect(() => {
    const canvas = lienzo.current
    if (!canvas || tamano.ancho === 0) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== tamano.ancho * dpr || canvas.height !== tamano.alto * dpr) {
      canvas.width = tamano.ancho * dpr
      canvas.height = tamano.alto * dpr
    }
    colores.current ??= leerColores(canvas)
    const c = colores.current
    const estiloDelLienzo = getComputedStyle(canvas)
    const real = (color: string) => {
      const variable = /^var\((--[\w-]+)\)$/.exec(color)
      return variable ? estiloDelLienzo.getPropertyValue(variable[1]).trim() || c.tinta : color
    }
    const ctx = canvas.getContext('2d')!
    const { x, y, radios } = disposicion
    const cam = camara.current
    const cx = tamano.ancho / 2 + cam.x
    const cy = tamano.alto / 2 + cam.y
    const k = cam.k || escalaPara(RADIO)
    const enPantalla = (i: number) => [cx + x[i] * k, cy + y[i] * k] as const
    const enCamino = pasosDibujados > 0

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, tamano.ancho, tamano.alto)

    // The rings reached so far.
    ctx.lineWidth = 1
    ctx.strokeStyle = c.borde
    ctx.setLineDash([3, 4])
    for (let nivel = 0; nivel < Math.min(nivelActual, radios.length - 1); nivel++) {
      ctx.beginPath()
      ctx.arc(cx, cy, radios[nivel] * k, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.setLineDash([])

    // The links: who discovered whom.
    ctx.globalAlpha = enCamino ? 0.12 : 0.28
    ctx.strokeStyle = c.tenue
    ctx.lineWidth = 0.75
    ctx.beginPath()
    for (let i = 1; i < vistas; i++) {
      const [x0, y0] = enPantalla(padres[i])
      const [x1, y1] = enPantalla(i)
      ctx.moveTo(x0, y0)
      ctx.lineTo(x1, y1)
    }
    ctx.stroke()
    ctx.globalAlpha = 1

    // The words: older levels grey, the level being found blue, a new one growing in.
    const radioPunto = Math.max(1.4, Math.min(4, k * 3))
    let visibles = 0
    for (let i = 0; i < vistas; i++) {
      const [px, py] = enPantalla(i)
      if (px < -10 || py < -10 || px > tamano.ancho + 10 || py > tamano.alto + 10) continue
      visibles++
      const edad = t - linea.aparece[i]
      const crece = edad < MS_DE_APARICION ? 1 + 0.9 * (1 - edad / MS_DE_APARICION) : 1
      const nuevo = niveles[i] === nivelActual && buscando
      ctx.globalAlpha = enCamino ? 0.35 : 1
      ctx.fillStyle = nuevo ? AZUL : c.tenue
      const r = radioPunto * crece
      ctx.fillRect(px - r, py - r, 2 * r, 2 * r)
    }
    ctx.globalAlpha = 1

    // The chain of the word tapped, back to the start.
    if (elegida !== null && (elegida < vistas || andando.some((x) => x.pisadas.has(elegida)))) {
      ctx.strokeStyle = c.tinta
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = elegida; padres[i] !== -1; i = padres[i]) {
        const [x0, y0] = enPantalla(i)
        const [x1, y1] = enPantalla(padres[i])
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
      }
      ctx.stroke()
    }

    // The players walking (after v2.16.1): each step drawn in turn, all at
    // once; the links on the path they stand on solid, what they undid dashed.
    if (caminando) {
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      sobre.forEach((j, cual) => {
        const { pila, tramos } = andando[cual]
        const vivos = new Set(pila.slice(1).map((b, s) => `${pila[s]}>${b}`))
        // Side by side where two players share a step: each a little apart.
        const corrido = (cual - (sobre.length - 1) / 2) * 3
        for (const vivo of [false, true]) {
          ctx.strokeStyle = real(j.color)
          ctx.lineWidth = vivo ? 3 : 1.5
          ctx.globalAlpha = vivo ? 0.9 : 0.5
          ctx.setLineDash(vivo ? [] : [4, 4])
          ctx.beginPath()
          for (const [a, b] of j.tramos.slice(0, tramos)) {
            if (vivos.has(`${a}>${b}`) !== vivo) continue
            const [x0, y0] = enPantalla(a)
            const [x1, y1] = enPantalla(b)
            ctx.moveTo(x0 + corrido, y0 + corrido)
            ctx.lineTo(x1 + corrido, y1 + corrido)
          }
          ctx.stroke()
        }
        ctx.setLineDash([])
      })
      ctx.globalAlpha = 1
    }
    // Every word a player typed, in their colour, as soon as the search finds
    // it — or, past the search, as soon as they walk to it.
    sobre.forEach((j, cual) => {
      ctx.fillStyle = real(j.color)
      ctx.strokeStyle = real(j.color)
      ctx.lineWidth = 2
      for (const i of j.indices) {
        if (i >= vistas && !(caminando && andando[cual].pisadas.has(i))) continue
        const [px, py] = enPantalla(i)
        ctx.beginPath()
        // The first player fills the dot; the others ring it.
        ctx.arc(px, py, 4.5 + 3 * cual, 0, 2 * Math.PI)
        if (cual === 0) ctx.fill()
        else ctx.stroke()
      }
    })

    // The path found, drawn from the goal back.
    if (enCamino) {
      ctx.strokeStyle = VERDE
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let s = 0; s < pasosDibujados; s++) {
        const [x0, y0] = enPantalla(indicesDelCamino[s])
        const [x1, y1] = enPantalla(indicesDelCamino[s + 1])
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
      }
      ctx.stroke()
    }

    // Names: the ones that matter first, then whatever fits.
    ctx.font = `600 11px ${c.fuente}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    const ocupados: [number, number, number, number][] = []
    const nombre = (i: number, tinta: string, relleno: string, forzar = false) => {
      const [px, py] = enPantalla(i)
      const w = ctx.measureText(palabras[i]).width + 10
      const h = 17
      const caja: [number, number, number, number] = [px - w / 2, py - h - 4, w, h]
      if (!forzar && ocupados.some((o) => caja[0] < o[0] + o[2] && o[0] < caja[0] + caja[2] && caja[1] < o[1] + o[3] && o[1] < caja[1] + caja[3])) return
      ocupados.push(caja)
      ctx.fillStyle = relleno
      ctx.beginPath()
      ctx.roundRect(caja[0], caja[1], w, h, 8)
      ctx.fill()
      ctx.fillStyle = tinta
      ctx.fillText(palabras[i], px, caja[1] + h / 2 + 0.5)
    }
    const punto = (i: number, color: string, r: number) => {
      const [px, py] = enPantalla(i)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(px, py, r, 0, 2 * Math.PI)
      ctx.fill()
    }

    punto(0, c.tinta, 6)
    nombre(0, c.fondo, c.tinta, true)
    if (meta !== null && meta < vistas) {
      punto(meta, VERDE, 6)
      nombre(meta, 'white', VERDE, true)
    }
    for (let s = 1; s < pasosDibujados; s++) {
      punto(indicesDelCamino[s], VERDE, 4)
      nombre(indicesDelCamino[s], 'white', VERDE)
    }
    if (caminando) {
      sobre.forEach((j, cual) => {
        const { pila, sigue } = andando[cual]
        const aqui = pila[pila.length - 1]
        // Where each one stands while they walk: a ring in their colour.
        if (sigue) {
          const [px, py] = enPantalla(aqui)
          ctx.strokeStyle = real(j.color)
          ctx.lineWidth = 2.5
          ctx.beginPath()
          ctx.arc(px, py, 9 + 3 * cual, 0, 2 * Math.PI)
          ctx.stroke()
          if (aqui > 0 && aqui !== meta) nombre(aqui, 'white', real(j.color), true)
        }
        for (const i of pila) if (i > 0 && i !== meta) nombre(i, 'white', real(j.color))
      })
      // Then the words they walked through and undid: their colour on the page's.
      sobre.forEach((j, cual) => {
        const { pila, pisadas } = andando[cual]
        for (const i of pisadas) if (i > 0 && i !== meta && !pila.includes(i)) nombre(i, real(j.color), c.fondo)
      })
    }
    if (expandiendo !== null) {
      const [px, py] = enPantalla(expandiendo)
      ctx.strokeStyle = AMBAR
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(px, py, 8, 0, 2 * Math.PI)
      ctx.stroke()
      nombre(expandiendo, c.tinta, AMBAR, true)
    }
    if (elegida !== null && (elegida < vistas || andando.some((x) => x.pisadas.has(elegida)))) {
      punto(elegida, c.tinta, 5)
      nombre(elegida, c.fondo, c.tinta, true)
    }
    if (visibles <= MAX_NOMBRES_EN_PANTALLA) {
      ctx.globalAlpha = enCamino ? 0.6 : 0.9
      for (let i = vistas - 1; i > 0; i--) {
        const [px, py] = enPantalla(i)
        if (px < 0 || py < 0 || px > tamano.ancho || py > tamano.alto) continue
        nombre(i, c.tinta, c.fondo)
      }
      ctx.globalAlpha = 1
    }
  })

  // Touch, drag, pinch and wheel.
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const recorrido = useRef(0)

  const acercar = useCallback(
    (factor: number, sx: number, sy: number) => {
      const cam = camara.current
      const minimo = escalaPara(RADIO) * 0.5
      const maximo = escalaPara(RADIO) * 60
      const k = Math.min(maximo, Math.max(minimo, cam.k * factor))
      // Keep the point under (sx, sy) where it is.
      const ox = sx - tamano.ancho / 2
      const oy = sy - tamano.alto / 2
      cam.x = ox - ((ox - cam.x) * k) / cam.k
      cam.y = oy - ((oy - cam.y) * k) / cam.k
      cam.k = k
      setSiguiendo(false)
      redibujar()
    },
    [escalaPara, tamano, redibujar],
  )

  useEffect(() => {
    const canvas = lienzo.current
    if (!canvas) return
    const rueda = (e: WheelEvent) => {
      e.preventDefault()
      const caja = canvas.getBoundingClientRect()
      acercar(Math.exp(-e.deltaY * 0.0015), e.clientX - caja.left, e.clientY - caja.top)
    }
    canvas.addEventListener('wheel', rueda, { passive: false })
    return () => canvas.removeEventListener('wheel', rueda)
  }, [acercar])

  const tocar = (sx: number, sy: number) => {
    const cam = camara.current
    const cx = tamano.ancho / 2 + cam.x
    const cy = tamano.alto / 2 + cam.y
    let mejor = -1
    let distancia = 18 * 18
    const tocables = [...Array.from({ length: vistas }, (_, i) => i), ...andando.flatMap((a) => [...a.pisadas].filter((i) => i >= vistas))]
    for (const i of tocables) {
      const dx = cx + disposicion.x[i] * cam.k - sx
      const dy = cy + disposicion.y[i] * cam.k - sy
      const d = dx * dx + dy * dy
      if (d < distancia) {
        distancia = d
        mejor = i
      }
    }
    setElegida(mejor === -1 ? null : mejor)
  }

  const centrarEn = (i: number) => {
    const cam = camara.current
    cam.k = Math.max(cam.k, escalaPara(RADIO) * 8)
    cam.x = -disposicion.x[i] * cam.k
    cam.y = -disposicion.y[i] * cam.k
    setSiguiendo(false)
    setElegida(i)
    redibujar()
  }

  const ir = (nuevo: number) => {
    setT(Math.max(0, Math.min(linea.total, nuevo)))
  }

  const caminoEnPalabras = camino && (
    <ol className="flex flex-wrap items-center gap-1">
      {camino.map((palabra, i) => (
        <li key={palabra} className="flex items-center gap-1">
          {i > 0 && <span className="text-muted-foreground text-xs">→</span>}
          <button
            type="button"
            onClick={() => centrarEn(indicesDelCamino[camino.length - 1 - i])}
            className="rounded-full px-2 py-0.5 font-mono text-xs font-semibold text-white"
            style={{ background: VERDE }}
          >
            {palabra}
          </button>
        </li>
      ))}
    </ol>
  )

  return (
    <section className="flex flex-col gap-4">
      <p className="min-h-10 text-sm" aria-live="polite">
        {buscando ? (
          <>
            Nivel <strong>{nivelActual}</strong> · {numero.format(vistas)} palabras descubiertas
            {expandiendo !== null && (
              <>
                {' '}
                · expandiendo{' '}
                <strong className="rounded px-1 font-mono" style={{ background: AMBAR }}>
                  {palabras[expandiendo]}
                </strong>
              </>
            )}
          </>
        ) : final !== undefined ? (
          final
        ) : meta !== null ? (
          <>
            <strong className="font-mono">{resultado.a}</strong>{' '}
            {meta === 0 ? 'es la misma palabra.' : (
              <>
                apareció en el nivel <strong>{niveles[meta]}</strong>, después de descubrir {numero.format(n)} de las{' '}
                {numero.format(resultado.total)} palabras de ese largo.
              </>
            )}
          </>
        ) : (
          <>
            No hay camino: desde <strong className="font-mono">{resultado.de}</strong> se alcanzan{' '}
            {numero.format(n)} palabras, y <strong className="font-mono">{resultado.a}</strong> no es una de ellas.
          </>
        )}
      </p>

      <div ref={envoltura} className="bg-card relative overflow-hidden rounded-lg border">
        <canvas
          ref={lienzo}
          style={{ width: tamano.ancho, height: tamano.alto, touchAction: 'none' }}
          className="block cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            punteros.current.set(e.pointerId, { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })
            recorrido.current = 0
          }}
          onPointerMove={(e) => {
            const antes = punteros.current.get(e.pointerId)
            if (!antes) return
            const ahora = { x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY }
            const cam = camara.current
            if (punteros.current.size === 1) {
              cam.x += ahora.x - antes.x
              cam.y += ahora.y - antes.y
              recorrido.current += Math.hypot(ahora.x - antes.x, ahora.y - antes.y)
              if (recorrido.current > 6) setSiguiendo(false)
              punteros.current.set(e.pointerId, ahora)
              redibujar()
            } else if (punteros.current.size === 2) {
              const otro = [...punteros.current.entries()].find(([id]) => id !== e.pointerId)![1]
              const antesD = Math.hypot(antes.x - otro.x, antes.y - otro.y)
              const ahoraD = Math.hypot(ahora.x - otro.x, ahora.y - otro.y)
              punteros.current.set(e.pointerId, ahora)
              recorrido.current += 100
              if (antesD > 0) acercar(ahoraD / antesD, (ahora.x + otro.x) / 2, (ahora.y + otro.y) / 2)
            }
          }}
          onPointerUp={(e) => {
            const p = punteros.current.get(e.pointerId)
            punteros.current.delete(e.pointerId)
            if (p && punteros.current.size === 0 && recorrido.current < 6) tocar(p.x, p.y)
          }}
          onPointerCancel={(e) => punteros.current.delete(e.pointerId)}
        />
        <div className="absolute top-2 right-2 flex flex-col gap-1">
          <BotonIcono etiqueta="Acercar" onClick={() => acercar(1.6, tamano.ancho / 2, tamano.alto / 2)}>
            <Plus className="size-4" />
          </BotonIcono>
          <BotonIcono etiqueta="Alejar" onClick={() => acercar(1 / 1.6, tamano.ancho / 2, tamano.alto / 2)}>
            <Minus className="size-4" />
          </BotonIcono>
          <BotonIcono etiqueta="Seguir la búsqueda" activo={siguiendo} onClick={() => setSiguiendo(true)}>
            <Locate className="size-4" />
          </BotonIcono>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <BotonIcono
          etiqueta={tocando ? 'Pausa' : 'Seguir'}
          onClick={() => {
            if (terminado) setT(0)
            setTocando(!tocando)
          }}
        >
          {tocando ? <Pause className="size-4" /> : <Play className="size-4" />}
        </BotonIcono>
        <BotonIcono
          etiqueta="Desde el principio"
          onClick={() => {
            ir(0)
            setSiguiendo(true)
            setTocando(true)
          }}
        >
          <RotateCcw className="size-4" />
        </BotonIcono>
        <input
          type="range"
          min={0}
          max={linea.total}
          step={10}
          value={t}
          onChange={(e) => {
            setTocando(false)
            ir(Number(e.target.value))
          }}
          aria-label="Momento de la búsqueda"
          className="flex-1"
        />
        <button
          type="button"
          onClick={() => setRapido(!rapido)}
          className={cn('rounded-md border px-2 py-1.5 font-mono text-xs tabular-nums', rapido && 'bg-accent')}
          aria-pressed={rapido}
        >
          ×{rapido ? 4 : 1}
        </button>
        <BotonIcono
          etiqueta="Al final"
          onClick={() => {
            ir(linea.total)
            setTocando(false)
          }}
        >
          <SkipForward className="size-4" />
        </BotonIcono>
      </div>

      <Leyenda conMeta={final === undefined} />
      {sobre.length > 0 && (
        <div className="flex flex-col gap-1 text-xs">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {sobre.map((j) => (
              <span key={j.nombre} className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-4 rounded-full" style={{ background: j.color }} />
                {j.nombre} · {j.camino.length - 1} {j.camino.length - 1 === 1 ? 'paso' : 'pasos'}
              </span>
            ))}
          </div>
          <p className="text-muted-foreground">
            Después del camino encontrado, cada uno recorre sus palabras paso a paso: la línea llena es el camino en
            que va, la punteada lo que deshizo.{' '}
            {palabras.length > corte &&
              'Las palabras más lejos del inicio que la meta, a las que la búsqueda no llegó, aparecen cuando alguien pasa por ellas.'}
          </p>
          {sobre.some((j) => j.fuera > 0) && (
            <p className="text-muted-foreground">
              Algunas palabras que escribieron ya no están en el diccionario, así que no se dibujan.
            </p>
          )}
        </div>
      )}

      {pasosDibujados > 0 && caminoEnPalabras && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">
            El primer camino encontrado · {camino!.length - 1} {camino!.length - 1 === 1 ? 'paso' : 'pasos'}
          </h2>
          {caminoEnPalabras}
        </div>
      )}

      {elegida !== null && (
        <div className="bg-card flex flex-col gap-2 rounded-lg border p-3 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <strong className="font-mono text-base">{palabras[elegida]}</strong>
            <span className="text-muted-foreground text-xs">
              Nivel {niveles[elegida]} · {niveles[elegida]} {niveles[elegida] === 1 ? 'paso' : 'pasos'} desde {resultado.de}
            </span>
          </div>
          <p className="text-muted-foreground font-mono text-xs break-words">
            {cadenaDe(elegida, padres).map((i) => palabras[i]).join(' → ')}
          </p>
          <a
            href={`https://dle.rae.es/${palabras[elegida].toLowerCase()}`}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-xs underline-offset-2 hover:underline"
          >
            Qué significa <ExternalLink className="size-3" aria-hidden />
          </a>
        </div>
      )}

      {!buscando && <PalabrasPorNivel palabras={palabras.slice(0, corte)} inicioDeNivel={linea.inicioDeNivel} alElegir={centrarEn} meta={meta} />}
    </section>
  )
}

/** The chain from the start to word `i`. */
function cadenaDe(i: number, padres: readonly number[]): number[] {
  const cadena: number[] = []
  for (let j = i; j !== -1; j = padres[j]) cadena.push(j)
  return cadena.reverse()
}

function Leyenda({ conMeta }: { conMeta: boolean }) {
  const muestra = (color: string, texto: string, redondo = true) => (
    <span className="flex items-center gap-1.5">
      <span className={cn('inline-block size-2.5', redondo && 'rounded-full')} style={{ background: color }} />
      {texto}
    </span>
  )
  return (
    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {muestra('var(--foreground)', 'Inicio')}
      {muestra(AMBAR, 'Expandiendo')}
      {muestra(AZUL, 'Recién descubiertas', false)}
      {muestra('var(--muted-foreground)', 'Ya vistas', false)}
      {conMeta && muestra(VERDE, 'Meta y camino')}
    </div>
  )
}

function PalabrasPorNivel({
  palabras,
  inicioDeNivel,
  meta,
  alElegir,
}: {
  palabras: readonly string[]
  inicioDeNivel: readonly number[]
  meta: number | null
  alElegir: (i: number) => void
}) {
  return (
    <details className="group rounded-lg border">
      <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium">
        Todas las palabras, por nivel ({numero.format(palabras.length)})
      </summary>
      <div className="flex flex-col gap-1 px-3 pb-3">
        {inicioDeNivel.map((desde, nivel) => (
          <Nivel
            key={nivel}
            nivel={nivel}
            desde={desde}
            hasta={inicioDeNivel[nivel + 1] ?? palabras.length}
            palabras={palabras}
            meta={meta}
            alElegir={alElegir}
          />
        ))}
      </div>
    </details>
  )
}

function Nivel({
  nivel,
  desde,
  hasta,
  palabras,
  meta,
  alElegir,
}: {
  nivel: number
  desde: number
  hasta: number
  palabras: readonly string[]
  meta: number | null
  alElegir: (i: number) => void
}) {
  // Only an open level renders its words: one can hold thousands.
  const [abierto, setAbierto] = useState(false)
  return (
    <details onToggle={(e) => setAbierto(e.currentTarget.open)} className="border-t pt-1">
      <summary className="text-muted-foreground cursor-pointer py-1 text-xs">
        Nivel {nivel} · {numero.format(hasta - desde)} {hasta - desde === 1 ? 'palabra' : 'palabras'}
      </summary>
      {abierto && (
        <div className="flex flex-wrap gap-1 pt-1 pb-2">
          {palabras.slice(desde, hasta).map((palabra, j) => (
            <button
              key={palabra}
              type="button"
              onClick={() => alElegir(desde + j)}
              className={cn(
                'hover:bg-accent rounded px-1.5 py-0.5 font-mono text-xs',
                desde + j === meta && 'font-semibold text-white',
              )}
              style={desde + j === meta ? { background: VERDE } : undefined}
            >
              {palabra}
            </button>
          ))}
        </div>
      )}
    </details>
  )
}

export function BotonIcono({
  etiqueta,
  activo,
  onClick,
  children,
}: {
  etiqueta: string
  activo?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={cn(
        'bg-background/90 hover:bg-accent flex size-8 items-center justify-center rounded-md border backdrop-blur',
        activo && 'bg-accent',
      )}
    >
      {children}
    </button>
  )
}
