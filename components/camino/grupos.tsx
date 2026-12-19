'use client'

/**
 * «Los grupos» (Phase 155, the owner, 2026-12-19): every word of a length,
 * split into the groups Camino's step joins, and the breadth-first search
 * that finds them told as it goes.
 *
 * The map holds every word as a dot and every group as a circle, its area
 * by its words, the biggest in the middle. Playing it is the search over
 * everything: from the seed (the first word alphabetically, or the one
 * written), each word lights as it is discovered — a group's words are laid
 * out in a sunflower in the order they were found, so its levels open as
 * rings from its middle — and when a group is done, the next starts from the
 * first word nobody has visited.
 *
 * Any group, from any of its words, can then be walked on its own with
 * «Buscar un camino»'s drawing: tap a word, write one, or ask for a group
 * not seen yet.
 */

import { packEnclose, packSiblings } from 'd3-hierarchy'
import { Dices, Minus, Pause, Play, Plus, RotateCcw, Shrink, SkipForward } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { nivelesDe } from '@/lib/engine/camino/busqueda'
import { buscarDesde, type Grupos, recorrerGrupos, vecindario } from '@/lib/engine/camino/grupos'
import { LARGOS_CAMINO } from '@/lib/engine/camino/opciones'
import { cn } from '@/lib/utils'
import type { RespuestaDeGrupos } from '@/app/panel/camino/acciones'
import { AZUL, BotonIcono, BusquedaEnAccion, type Resultado } from './busqueda'

const numero = new Intl.NumberFormat('es')
const porciento = new Intl.NumberFormat('es', { style: 'percent', maximumFractionDigits: 1 })

/** The words of one length and dictionary, as the page holds them. */
type Datos = {
  readonly largo: number
  readonly completo: boolean
  readonly palabras: readonly string[]
  readonly indice: ReadonlyMap<string, number>
  readonly vecinos: readonly Int32Array[]
  readonly totales: { readonly comunes: number; readonly completo: number }
}

/** A word in play form: uppercase, tildes dropped, Ñ kept (as `normalizar`, which the page cannot import). */
function aPalabra(texto: string): string {
  return texto
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/N\u0303/g, 'Ñ')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
}

export function GruposDePalabras({
  largoInicial,
  completoInicial,
  semillaInicial,
  pedir,
}: {
  largoInicial: number
  completoInicial: boolean
  semillaInicial: string
  pedir: (largo: number, diccionario: 'comunes' | 'completo') => Promise<RespuestaDeGrupos>
}) {
  const [largo, setLargo] = useState(largoInicial)
  const [completo, setCompleto] = useState(completoInicial)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [semilla, setSemilla] = useState(0)
  const [texto, setTexto] = useState(semillaInicial)
  const [aviso, setAviso] = useState<string | null>(null)
  const [detalle, setDetalle] = useState<number | null>(null)
  const [vistos, setVistos] = useState<ReadonlySet<number>>(new Set())
  const cache = useRef(new Map<string, Datos>())
  const semillaPendiente = useRef(semillaInicial)
  const seccionDetalle = useRef<HTMLElement>(null)
  const irAlDetalle = useRef(false)

  // The words, asked for whenever the length or the dictionary changes.
  useEffect(() => {
    let vigente = true
    const clave = `${largo}-${completo}`
    const listo = (d: Datos) => {
      if (!vigente) return
      // A seed from the link (or the one written) holds if this dictionary has it.
      const pedida = aPalabra(semillaPendiente.current)
      semillaPendiente.current = ''
      const i = pedida ? d.indice.get(pedida) : undefined
      setDatos(d)
      setSemilla(i ?? 0)
      setDetalle(i ?? null)
      setVistos(new Set())
      setError(null)
    }
    const guardado = cache.current.get(clave)
    if (guardado) {
      listo(guardado)
      return
    }
    setDatos(null)
    pedir(largo, completo ? 'completo' : 'comunes')
      .then((cuerpo) => {
        if (!vigente) return
        if ('mensaje' in cuerpo) {
          setError(cuerpo.mensaje)
          return
        }
        const letras = [...cuerpo.palabras]
        const palabras: string[] = []
        for (let i = 0; i < letras.length; i += cuerpo.largo) palabras.push(letras.slice(i, i + cuerpo.largo).join(''))
        const d: Datos = {
          largo: cuerpo.largo,
          completo,
          palabras,
          indice: new Map(palabras.map((p, i) => [p, i] as const)),
          vecinos: vecindario(palabras),
          totales: { comunes: cuerpo.comunes, completo: cuerpo.completo },
        }
        cache.current.set(clave, d)
        listo(d)
      })
      .catch(() => vigente && setError('No se pudieron traer las palabras. ¿Hay conexión?'))
    return () => {
      vigente = false
    }
  }, [largo, completo, pedir])

  const grupos = useMemo(() => (datos ? recorrerGrupos(datos.vecinos, semilla) : null), [datos, semilla])
  const cuantos = grupos ? grupos.inicio.length - 1 : 0
  const tamanoDe = useCallback((g: number) => (grupos ? grupos.inicio[g + 1] - grupos.inicio[g] : 0), [grupos])

  // The link says what is on screen.
  useEffect(() => {
    if (!datos) return
    const url = new URL(window.location.href)
    url.searchParams.set('largo', String(datos.largo))
    if (datos.completo) url.searchParams.set('dic', 'completo')
    else url.searchParams.delete('dic')
    if (detalle !== null) url.searchParams.set('semilla', datos.palabras[detalle])
    else url.searchParams.delete('semilla')
    window.history.replaceState(window.history.state, '', url)
  }, [datos, detalle])

  const abrir = useCallback(
    (palabra: number) => {
      if (!grupos) return
      setDetalle(palabra)
      setVistos((antes) => new Set(antes).add(grupos.grupo[palabra]))
      setAviso(null)
      irAlDetalle.current = true
    },
    [grupos],
  )

  // Once the group asked for is on the page, down to it.
  useEffect(() => {
    if (!irAlDetalle.current || detalle === null) return
    irAlDetalle.current = false
    seccionDetalle.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [detalle])

  const desdeTexto = () => {
    if (!datos) return
    const palabra = aPalabra(texto)
    if (!palabra) return
    if ([...palabra].length !== datos.largo) {
      setAviso(`La semilla debe tener ${datos.largo} letras.`)
      return
    }
    const i = datos.indice.get(palabra)
    if (i === undefined) {
      setAviso(
        datos.completo
          ? `${palabra} no está en el diccionario.`
          : `${palabra} no está entre las comunes. Prueba con el diccionario completo.`,
      )
      return
    }
    setSemilla(i)
    abrir(i)
  }

  const alAzar = () => {
    if (!grupos || !datos) return
    // A group not seen yet, with more than one word while there are any.
    const actual = detalle === null ? -1 : grupos.grupo[detalle]
    const libres: number[] = []
    const sueltos: number[] = []
    for (let g = 0; g < cuantos; g++) {
      if (vistos.has(g) || g === actual) continue
      ;(tamanoDe(g) > 1 ? libres : sueltos).push(g)
    }
    const de = libres.length > 0 ? libres : sueltos
    if (de.length === 0) {
      setAviso('Ya viste todos los grupos.')
      return
    }
    const g = de[Math.floor(Math.random() * de.length)]
    const palabra = grupos.orden[grupos.inicio[g] + Math.floor(Math.random() * tamanoDe(g))]
    setTexto(datos.palabras[palabra])
    abrir(palabra)
  }

  const resultado = useMemo<Resultado | null>(() => {
    if (!datos || detalle === null) return null
    const { orden, padres } = buscarDesde(datos.vecinos, detalle)
    const palabras = orden.map((i) => datos.palabras[i])
    return {
      de: palabras[0],
      a: '',
      palabras,
      padres,
      niveles: nivelesDe(padres),
      meta: null,
      camino: null,
      total: palabras.length,
      corte: palabras.length,
    }
  }, [datos, detalle])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div role="radiogroup" aria-label="Letras" className="bg-card grid grid-cols-4 gap-1 rounded-md border p-1">
          {LARGOS_CAMINO.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={largo === l}
              onClick={() => {
                semillaPendiente.current = ''
                setLargo(l)
              }}
              className={cn(
                'rounded px-3 py-2 text-sm font-medium tabular-nums transition-colors',
                largo === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {l} letras
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Diccionario" className="bg-card grid grid-cols-2 gap-1 rounded-md border p-1">
          {([false, true] as const).map((todo) => {
            const total = datos?.largo === largo ? (todo ? datos.totales.completo : datos.totales.comunes) : null
            return (
              <button
                key={String(todo)}
                type="button"
                role="radio"
                aria-checked={completo === todo}
                onClick={() => {
                  // The word on screen stays the seed if the other dictionary has it.
                  semillaPendiente.current = detalle !== null && datos ? datos.palabras[detalle] : ''
                  setCompleto(todo)
                }}
                className={cn(
                  'flex flex-col items-center rounded px-3 py-2 text-sm font-medium transition-colors',
                  completo === todo ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {todo ? 'Diccionario completo' : 'Las comunes'}
                <span className="text-xs font-normal tabular-nums opacity-80">
                  {total === null ? '…' : `${numero.format(total)} palabras`}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-muted-foreground text-xs">
          {completo
            ? 'El diccionario completo, el de antes de la limpieza: también las palabras raras.'
            : 'Las palabras del juego: las que se usan.'}{' '}
          Dos palabras son vecinas si cambian en una letra, en su lugar.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {!error && (!datos || !grupos) && <p className="text-muted-foreground py-10 text-center text-sm">Trayendo las palabras…</p>}

      {datos && grupos && (
        <>
          <Resumen datos={datos} grupos={grupos} />

          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              desdeTexto()
            }}
          >
            <label htmlFor="semilla" className="text-muted-foreground text-xs font-medium">
              Semilla: la palabra desde la que empieza el recorrido
            </label>
            <div className="flex gap-2">
              <input
                id="semilla"
                value={texto}
                onChange={(e) => setTexto(e.target.value.toUpperCase())}
                placeholder={datos.palabras[0]}
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="bg-card min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-lg tracking-widest uppercase"
              />
              <button type="submit" disabled={!texto.trim()} className="boton">
                Recorrer
              </button>
            </div>
            <button
              type="button"
              onClick={alAzar}
              className="hover:bg-accent flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium"
            >
              <Dices className="size-4" aria-hidden />
              Otro grupo al azar
            </button>
            <p className="text-muted-foreground text-xs">
              Grupos vistos: {numero.format(vistos.size)} de {numero.format(cuantos)}. Sin semilla, el mapa empieza por{' '}
              <span className="font-mono">{datos.palabras[0]}</span>, la primera en orden alfabético.
            </p>
            {aviso && (
              <p role="alert" className="text-destructive text-sm">
                {aviso}
              </p>
            )}
          </form>

          <section className="flex flex-col gap-3">
            <h2 className="rotulo">Todos los grupos</h2>
            <MapaDeGrupos
              key={`${datos.largo}-${datos.completo}-${semilla}`}
              palabras={datos.palabras}
              grupos={grupos}
              resaltado={detalle === null ? null : grupos.grupo[detalle]}
              abrir={abrir}
            />
          </section>

          {resultado && detalle !== null && (
            <section ref={seccionDetalle} className="flex scroll-mt-4 flex-col gap-3">
              <h2 className="rotulo">
                El grupo {numero.format(grupos.grupo[detalle] + 1)} de {numero.format(cuantos)}, desde{' '}
                <span className="font-mono">{datos.palabras[detalle]}</span>
              </h2>
              <BusquedaEnAccion
                key={`${datos.largo}-${datos.completo}-${detalle}`}
                resultado={resultado}
                final={<FinalDelGrupo resultado={resultado} total={datos.palabras.length} />}
              />
            </section>
          )}

          <ListaDeGrupos palabras={datos.palabras} grupos={grupos} abrir={abrir} />
        </>
      )}
    </div>
  )
}

function Resumen({ datos, grupos }: { datos: Datos; grupos: Grupos }) {
  const { inicio, orden } = grupos
  const cuantos = inicio.length - 1
  let mayor = 0
  let sueltas = 0
  for (let g = 0; g < cuantos; g++) {
    const t = inicio[g + 1] - inicio[g]
    if (t > inicio[mayor + 1] - inicio[mayor]) mayor = g
    if (t === 1) sueltas++
  }
  const n = datos.palabras.length
  const tamanoMayor = inicio[mayor + 1] - inicio[mayor]
  return (
    <p className="text-sm text-balance">
      Las <strong>{numero.format(n)}</strong> palabras de {datos.largo} letras forman{' '}
      <strong>{numero.format(cuantos)}</strong> {cuantos === 1 ? 'grupo' : 'grupos'}. El más grande tiene{' '}
      <strong>{numero.format(tamanoMayor)}</strong> ({porciento.format(tamanoMayor / n)}), el de{' '}
      <span className="font-mono">{datos.palabras[orden[inicio[mayor]]]}</span>
      {sueltas > 0 && (
        <>
          ; <strong>{numero.format(sueltas)}</strong> {sueltas === 1 ? 'está suelta' : 'están sueltas'}, sin ningún vecino
        </>
      )}
      .
    </p>
  )
}

function FinalDelGrupo({ resultado, total }: { resultado: Resultado; total: number }) {
  const n = resultado.palabras.length
  const lejos = resultado.niveles[n - 1] ?? 0
  if (n === 1) {
    return (
      <>
        <strong className="font-mono">{resultado.de}</strong> está sola: ninguna palabra cambia en una letra para llegar a
        ella.
      </>
    )
  }
  return (
    <>
      Desde <strong className="font-mono">{resultado.de}</strong> se alcanzan <strong>{numero.format(n)}</strong> palabras
      {n / total >= 0.001 && <> ({porciento.format(n / total)} de todas)</>}; la más lejana está a <strong>{lejos}</strong> {lejos === 1 ? 'paso' : 'pasos'}:{' '}
      <span className="font-mono">{resultado.palabras[n - 1]}</span>.
    </>
  )
}

/** Every group, in the order the search found them; the lonely words together at the end. */
function ListaDeGrupos({
  palabras,
  grupos,
  abrir,
}: {
  palabras: readonly string[]
  grupos: Grupos
  abrir: (palabra: number) => void
}) {
  const { inicio, orden } = grupos
  const cuantos = inicio.length - 1
  const [abierto, setAbierto] = useState(false)
  const [mostrar, setMostrar] = useState(100)
  const [porTamano, setPorTamano] = useState(true)
  const lista = useMemo(() => {
    const conVecinos: number[] = []
    const sueltas: number[] = []
    for (let g = 0; g < cuantos; g++) (inicio[g + 1] - inicio[g] > 1 ? conVecinos : sueltas).push(orden[inicio[g]])
    return { conVecinos, sueltas }
  }, [inicio, orden, cuantos])
  const filas = useMemo(() => {
    const gs = Array.from({ length: cuantos }, (_, g) => g).filter((g) => inicio[g + 1] - inicio[g] > 1)
    if (porTamano) gs.sort((a, b) => inicio[b + 1] - inicio[b] - (inicio[a + 1] - inicio[a]) || a - b)
    return gs
  }, [inicio, cuantos, porTamano])

  return (
    <details onToggle={(e) => setAbierto(e.currentTarget.open)} className="rounded-lg border">
      <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium">
        La lista de los grupos ({numero.format(cuantos)})
      </summary>
      {abierto && (
        <div className="flex flex-col gap-3 px-3 pb-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Ordenados</span>
            {[true, false].map((t) => (
              <button
                key={String(t)}
                type="button"
                onClick={() => setPorTamano(t)}
                aria-pressed={porTamano === t}
                className={cn('rounded-md border px-2 py-1', porTamano === t && 'bg-accent')}
              >
                {t ? 'por tamaño' : 'como se encontraron'}
              </button>
            ))}
          </div>
          <ol className="flex flex-col">
            {filas.slice(0, mostrar).map((g) => {
              const t = inicio[g + 1] - inicio[g]
              const muestra = Array.from({ length: Math.min(t, 6) }, (_, j) => palabras[orden[inicio[g] + j]])
              return (
                <li key={g} className="border-t first:border-t-0">
                  <button
                    type="button"
                    onClick={() => abrir(orden[inicio[g]])}
                    className="hover:bg-accent flex w-full items-baseline gap-2 rounded px-1 py-1.5 text-left text-xs"
                  >
                    <span className="text-muted-foreground w-10 shrink-0 tabular-nums">#{g + 1}</span>
                    <span className="w-20 shrink-0 font-semibold tabular-nums">
                      {numero.format(t)} {t === 1 ? 'palabra' : 'palabras'}
                    </span>
                    <span className="text-muted-foreground min-w-0 truncate font-mono">
                      {muestra.join(' ')}
                      {t > muestra.length && ' …'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          {filas.length > mostrar && (
            <button type="button" onClick={() => setMostrar(mostrar + 200)} className="w-fit text-xs underline underline-offset-2">
              Ver más ({numero.format(filas.length - mostrar)} quedan)
            </button>
          )}
          {lista.sueltas.length > 0 && (
            <details className="border-t pt-2">
              <summary className="text-muted-foreground cursor-pointer text-xs">
                Las sueltas, sin ningún vecino ({numero.format(lista.sueltas.length)})
              </summary>
              <p className="pt-2 font-mono text-xs leading-relaxed break-words">
                {lista.sueltas.map((i) => palabras[i]).join(' ')}
              </p>
            </details>
          )}
        </div>
      )}
    </details>
  )
}

/* ——— The map ——— */

/** How long the search over everything takes at ×1. */
const DURACION = 60_000
const ESPERA_INICIAL = 500
/** A group's share of the time grows slower than its words: a big one still takes a while, a lonely word a blink. */
const PESO = 0.75
/** A word just discovered grows in over this long, and is blue while it is new. */
const MS_DE_APARICION = 500
const VELOCIDADES = [1, 4, 16] as const
const ANGULO_DE_ORO = Math.PI * (3 - Math.sqrt(5))
/** Colours by level, from the seed out: green to violet, never through yellow. */
const TONOS = 9
const COLOR_DE_TONO = Array.from({ length: TONOS }, (_, i) => `oklch(0.66 0.13 ${155 + (i * 145) / (TONOS - 1)})`)
const MAX_NOMBRES = 220

type Mapa = {
  /** Each word's place, by its position in the search's order. */
  readonly x: Float32Array
  readonly y: Float32Array
  /** Each word's colour, by position: its level over its group's deepest. */
  readonly tono: Uint8Array
  /** Each group's circle. */
  readonly cx: Float32Array
  readonly cy: Float32Array
  readonly cr: Float32Array
  /** The circle around everything. */
  readonly radio: number
}

function disponerMapa(grupos: Grupos): Mapa {
  const { orden, nivel, inicio } = grupos
  const cuantos = inicio.length - 1
  const n = orden.length
  // Area by words: a word to a unit of area, plus a rim.
  const circulos = Array.from({ length: cuantos }, (_, g) => ({ g, r: Math.sqrt(inicio[g + 1] - inicio[g]) + 0.6, x: 0, y: 0 }))
  const porTamano = [...circulos].sort((a, b) => b.r - a.r || a.g - b.g)
  packSiblings(porTamano)
  const borde = packEnclose(circulos) ?? { x: 0, y: 0, r: 1 }
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const tono = new Uint8Array(n)
  const cx = new Float32Array(cuantos)
  const cy = new Float32Array(cuantos)
  const cr = new Float32Array(cuantos)
  for (const c of circulos) {
    cx[c.g] = c.x - borde.x
    cy[c.g] = c.y - borde.y
    cr[c.g] = c.r
    const desde = inicio[c.g]
    const hasta = inicio[c.g + 1]
    const hondo = nivel[orden[hasta - 1]]
    // A sunflower in the order found: the seed in the middle, each level a ring around the last.
    for (let j = 0; j < hasta - desde; j++) {
      const r = Math.sqrt(j + 0.5)
      x[desde + j] = cx[c.g] + r * Math.cos(j * ANGULO_DE_ORO)
      y[desde + j] = cy[c.g] + r * Math.sin(j * ANGULO_DE_ORO)
      tono[desde + j] = hondo === 0 ? 0 : Math.round((nivel[orden[desde + j]] / hondo) * (TONOS - 1))
    }
  }
  return { x, y, tono, cx, cy, cr, radio: borde.r }
}

/** When each word, by its position in the search's order, is discovered. */
function lineaDelMapa(inicio: Int32Array): { aparece: Float64Array; total: number } {
  const cuantos = inicio.length - 1
  const n = inicio[cuantos]
  let pesos = 0
  for (let g = 0; g < cuantos; g++) pesos += Math.pow(inicio[g + 1] - inicio[g], PESO)
  const aparece = new Float64Array(n)
  let t = ESPERA_INICIAL
  for (let g = 0; g < cuantos; g++) {
    const t0 = inicio[g]
    const tamano = inicio[g + 1] - t0
    const dura = (DURACION * Math.pow(tamano, PESO)) / pesos
    for (let j = 0; j < tamano; j++) aparece[t0 + j] = t + (dura * j) / tamano
    t += dura
  }
  return { aparece, total: t + 300 }
}

/** How many words have been discovered by `t`. */
function vistasEn(aparece: Float64Array, t: number): number {
  let bajo = 0
  let alto = aparece.length
  while (bajo < alto) {
    const medio = (bajo + alto) >> 1
    if (aparece[medio] <= t) bajo = medio + 1
    else alto = medio
  }
  return bajo
}

/** The group a position in the search's order belongs to. */
function grupoEn(inicio: Int32Array, posicion: number): number {
  let bajo = 0
  let alto = inicio.length - 2
  while (bajo < alto) {
    const medio = (bajo + alto + 1) >> 1
    if (inicio[medio] <= posicion) bajo = medio
    else alto = medio - 1
  }
  return bajo
}

type Camara = { x: number; y: number; k: number }

function MapaDeGrupos({
  palabras,
  grupos,
  resaltado,
  abrir,
}: {
  palabras: readonly string[]
  grupos: Grupos
  /** The group walked below, ringed on the map. */
  resaltado: number | null
  abrir: (palabra: number) => void
}) {
  const { orden, inicio, nivel, grupo } = grupos
  const cuantos = inicio.length - 1
  const n = orden.length
  const mapa = useMemo(() => disponerMapa(grupos), [grupos])
  const linea = useMemo(() => lineaDelMapa(inicio), [inicio])
  // Where each word sits in the search's order.
  const posicionDe = useMemo(() => {
    const p = new Int32Array(n)
    for (let o = 0; o < n; o++) p[orden[o]] = o
    return p
  }, [orden, n])

  const [t, setTEstado] = useState(0)
  const tActual = useRef(0)
  const setT = useCallback((nuevo: number) => {
    tActual.current = nuevo
    setTEstado(nuevo)
  }, [])
  const [tocando, setTocando] = useState(true)
  const [velocidad, setVelocidad] = useState(0)
  const [elegida, setElegida] = useState<number | null>(null)

  const vistas = vistasEn(linea.aparece, t)
  const terminado = t >= linea.total
  const actual = vistas === 0 ? null : grupoEn(inicio, vistas - 1)
  const buscando = !terminado && vistas < n

  // The clock.
  useEffect(() => {
    if (!tocando) return
    let anterior = performance.now()
    let id = requestAnimationFrame(function cuadro(ahora) {
      const dt = (ahora - anterior) * VELOCIDADES[velocidad]
      anterior = ahora
      const siguiente = Math.min(linea.total, tActual.current + dt)
      setT(siguiente)
      if (siguiente >= linea.total) setTocando(false)
      else id = requestAnimationFrame(cuadro)
    })
    return () => cancelAnimationFrame(id)
  }, [tocando, velocidad, linea.total, setT])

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
      setTamano({ ancho, alto: Math.round(Math.min(ancho, window.innerHeight * 0.7)) })
    })
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  const escalaInicial = useMemo(
    () => (Math.min(tamano.ancho, tamano.alto) / 2 - 10) / Math.max(1, mapa.radio),
    [tamano, mapa.radio],
  )

  // Drawing.
  useEffect(() => {
    const canvas = lienzo.current
    if (!canvas || tamano.ancho === 0) return
    const dpr = window.devicePixelRatio || 1
    if (canvas.width !== tamano.ancho * dpr || canvas.height !== tamano.alto * dpr) {
      canvas.width = tamano.ancho * dpr
      canvas.height = tamano.alto * dpr
    }
    const estilo = getComputedStyle(canvas)
    const variable = (nombre: string, otro: string) => estilo.getPropertyValue(nombre).trim() || otro
    const tinta = variable('--foreground', '#111')
    const fondo = variable('--background', '#fff')
    const bordeColor = variable('--border', '#ddd')
    const ctx = canvas.getContext('2d')!
    const cam = camara.current
    if (cam.k === 0) cam.k = escalaInicial
    const k = cam.k
    const ox = tamano.ancho / 2 + cam.x
    const oy = tamano.alto / 2 + cam.y
    const { x, y, tono, cx, cy, cr } = mapa

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, tamano.ancho, tamano.alto)
    const fuera = (px: number, py: number, m: number) => px < -m || py < -m || px > tamano.ancho + m || py > tamano.alto + m

    // Every group's circle, waiting; the ones the search has finished, faintly filled.
    ctx.lineWidth = 1
    ctx.strokeStyle = bordeColor
    ctx.beginPath()
    for (let g = 0; g < cuantos; g++) {
      if (inicio[g + 1] - inicio[g] < 2) continue
      const px = ox + cx[g] * k
      const py = oy + cy[g] * k
      const r = cr[g] * k
      if (r < 1.5 || fuera(px, py, r)) continue
      ctx.moveTo(px + r, py)
      ctx.arc(px, py, r, 0, 2 * Math.PI)
    }
    ctx.stroke()

    // The words still waiting: specks. Words sit about 1.8 units apart, so a dot never covers the next.
    const lado = Math.max(1, Math.min(6, k * 1.2))
    const mitad = lado / 2
    const mota = Math.max(0.8, lado * 0.45)
    ctx.fillStyle = bordeColor
    ctx.beginPath()
    for (let o = vistas; o < n; o++) {
      const px = ox + x[o] * k
      const py = oy + y[o] * k
      if (fuera(px, py, 4)) continue
      ctx.rect(px - mota / 2, py - mota / 2, mota, mota)
    }
    ctx.fill()

    // The words found, coloured by their level in their group; the newest blue, growing in.
    const nuevasDesde = vistasEn(linea.aparece, t - MS_DE_APARICION)
    for (let c = 0; c < TONOS; c++) {
      ctx.fillStyle = COLOR_DE_TONO[c]
      ctx.beginPath()
      for (let o = 0; o < nuevasDesde; o++) {
        if (tono[o] !== c) continue
        const px = ox + x[o] * k
        const py = oy + y[o] * k
        if (fuera(px, py, 4)) continue
        ctx.rect(px - mitad, py - mitad, lado, lado)
      }
      ctx.fill()
    }
    ctx.fillStyle = AZUL
    for (let o = nuevasDesde; o < vistas; o++) {
      const edad = t - linea.aparece[o]
      const r = mitad * (1 + 1.2 * (1 - edad / MS_DE_APARICION))
      const px = ox + x[o] * k
      const py = oy + y[o] * k
      ctx.fillRect(px - r, py - r, 2 * r, 2 * r)
    }

    // The seeds of the groups found: a dot in the ink's colour in each one's middle, where there is room to see it.
    ctx.fillStyle = tinta
    for (let g = 0; g < cuantos && inicio[g] < vistas; g++) {
      if (inicio[g + 1] - inicio[g] < 2 || cr[g] * k < 10) continue
      const o = inicio[g]
      const px = ox + x[o] * k
      const py = oy + y[o] * k
      if (fuera(px, py, 4)) continue
      ctx.beginPath()
      ctx.arc(px, py, Math.max(2, lado * 0.8), 0, 2 * Math.PI)
      ctx.fill()
    }

    // The group being searched, and the one walked below, ringed.
    const anillo = (g: number, color: string, ancho: number) => {
      ctx.strokeStyle = color
      ctx.lineWidth = ancho
      ctx.beginPath()
      ctx.arc(ox + cx[g] * k, oy + cy[g] * k, Math.max(cr[g] * k, 5) + ancho, 0, 2 * Math.PI)
      ctx.stroke()
    }
    if (resaltado !== null) anillo(resaltado, tinta, 2)
    if (buscando && actual !== null) anillo(actual, AZUL, 2.5)

    // Names: the ones that matter first, then whatever fits.
    ctx.font = `600 11px ${estilo.fontFamily}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    const ocupados: [number, number, number, number][] = []
    const nombre = (o: number, color: string, relleno: string, forzar = false) => {
      const px = ox + x[o] * k
      const py = oy + y[o] * k
      if (!forzar && fuera(px, py, 0)) return false
      const texto = palabras[orden[o]]
      const w = ctx.measureText(texto).width + 10
      const h = 17
      const caja: [number, number, number, number] = [px - w / 2, py - h - 4, w, h]
      const choca = ocupados.some((b) => caja[0] < b[0] + b[2] && b[0] < caja[0] + caja[2] && caja[1] < b[1] + b[3] && b[1] < caja[1] + caja[3])
      if (!forzar && choca) return false
      ocupados.push(caja)
      ctx.fillStyle = relleno
      ctx.beginPath()
      ctx.roundRect(caja[0], caja[1], w, h, 8)
      ctx.fill()
      ctx.fillStyle = color
      ctx.fillText(texto, px, caja[1] + h / 2 + 0.5)
      return true
    }
    if (elegida !== null) {
      const o = posicionDe[elegida]
      const px = ox + x[o] * k
      const py = oy + y[o] * k
      ctx.strokeStyle = tinta
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(px, py, mitad + 5, 0, 2 * Math.PI)
      ctx.stroke()
      nombre(o, fondo, tinta, true)
    }
    if (buscando && actual !== null) nombre(inicio[actual], 'white', AZUL, true)
    // The biggest groups' seeds, by size.
    const porTamano: number[] = []
    for (let g = 0; g < cuantos && inicio[g] < vistas; g++) if (inicio[g + 1] - inicio[g] > 1) porTamano.push(g)
    porTamano.sort((a, b) => inicio[b + 1] - inicio[b] - (inicio[a + 1] - inicio[a]))
    let puestos = 0
    for (const g of porTamano) {
      if (cr[g] * k < 14) break
      if (nombre(inicio[g], fondo, tinta) && ++puestos >= 40) break
    }
    // Zoomed in, every word found that fits.
    let visibles = 0
    for (let o = 0; o < vistas && visibles <= MAX_NOMBRES; o++) if (!fuera(ox + x[o] * k, oy + y[o] * k, 0)) visibles++
    if (visibles <= MAX_NOMBRES) {
      ctx.globalAlpha = 0.9
      for (let o = 0; o < vistas; o++) nombre(o, tinta, fondo)
      ctx.globalAlpha = 1
    }
  })

  // Touch, drag, pinch and wheel.
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const recorrido = useRef(0)
  const acercar = useCallback(
    (factor: number, sx: number, sy: number) => {
      const cam = camara.current
      if (cam.k === 0) cam.k = escalaInicial
      const k = Math.min(escalaInicial * 400, Math.max(escalaInicial * 0.5, cam.k * factor))
      const px = sx - tamano.ancho / 2
      const py = sy - tamano.alto / 2
      cam.x = px - ((px - cam.x) * k) / cam.k
      cam.y = py - ((py - cam.y) * k) / cam.k
      cam.k = k
      redibujar()
    },
    [escalaInicial, tamano, redibujar],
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
    const ox = tamano.ancho / 2 + cam.x
    const oy = tamano.alto / 2 + cam.y
    let mejor = -1
    let distancia = 16 * 16
    for (let o = 0; o < n; o++) {
      const dx = ox + mapa.x[o] * cam.k - sx
      const dy = oy + mapa.y[o] * cam.k - sy
      const d = dx * dx + dy * dy
      if (d < distancia) {
        distancia = d
        mejor = o
      }
    }
    // A tap inside a group's circle but off its dots picks its seed.
    if (mejor === -1) {
      for (let g = 0; g < cuantos; g++) {
        const dx = ox + mapa.cx[g] * cam.k - sx
        const dy = oy + mapa.cy[g] * cam.k - sy
        if (dx * dx + dy * dy <= (mapa.cr[g] * cam.k) ** 2) {
          mejor = inicio[g]
          break
        }
      }
    }
    setElegida(mejor === -1 ? null : orden[mejor])
  }

  const ir = (nuevo: number) => setT(Math.max(0, Math.min(linea.total, nuevo)))
  const encuadrar = () => {
    camara.current = { x: 0, y: 0, k: escalaInicial }
    redibujar()
  }

  const g = elegida === null ? null : grupo[elegida]
  const enActual = actual === null ? 0 : vistas - inicio[actual]

  return (
    <div className="flex flex-col gap-3">
      <p className="min-h-10 text-sm" aria-live="polite">
        {vistas === 0 ? (
          <>Cada punto es una palabra; cada círculo, un grupo.</>
        ) : buscando && actual !== null ? (
          <>
            Grupo <strong>{numero.format(actual + 1)}</strong> de {numero.format(cuantos)} · desde{' '}
            <strong className="rounded px-1 font-mono text-white" style={{ background: AZUL }}>
              {palabras[orden[inicio[actual]]]}
            </strong>{' '}
            · {numero.format(enActual)} de {numero.format(inicio[actual + 1] - inicio[actual])} palabras · nivel{' '}
            {nivel[orden[vistas - 1]]}
          </>
        ) : (
          <>
            Listo: <strong>{numero.format(n)}</strong> palabras en <strong>{numero.format(cuantos)}</strong>{' '}
            {cuantos === 1 ? 'grupo' : 'grupos'}. Toca uno para recorrerlo.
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
          <BotonIcono etiqueta="Acercar" onClick={() => acercar(1.8, tamano.ancho / 2, tamano.alto / 2)}>
            <Plus className="size-4" />
          </BotonIcono>
          <BotonIcono etiqueta="Alejar" onClick={() => acercar(1 / 1.8, tamano.ancho / 2, tamano.alto / 2)}>
            <Minus className="size-4" />
          </BotonIcono>
          <BotonIcono etiqueta="Ver todo" onClick={encuadrar}>
            <Shrink className="size-4" />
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
          aria-label="Momento del recorrido"
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          onClick={() => setVelocidad((velocidad + 1) % VELOCIDADES.length)}
          className={cn('w-11 rounded-md border px-2 py-1.5 font-mono text-xs tabular-nums', velocidad > 0 && 'bg-accent')}
          aria-label="Velocidad"
        >
          ×{VELOCIDADES[velocidad]}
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

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="bg-foreground inline-block size-2.5 rounded-full" />
          Semilla
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5" style={{ background: AZUL }} />
          Recién descubiertas
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-10 rounded-sm"
            style={{ background: `linear-gradient(to right, ${COLOR_DE_TONO.join(', ')})` }}
          />
          Cerca de la semilla → lejos
        </span>
      </div>

      {elegida !== null && g !== null && (
        <div className="bg-card flex flex-col gap-2 rounded-lg border p-3 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <strong className="font-mono text-base">{palabras[elegida]}</strong>
            <span className="text-muted-foreground text-xs">
              Grupo {numero.format(g + 1)} · {numero.format(inicio[g + 1] - inicio[g])}{' '}
              {inicio[g + 1] - inicio[g] === 1 ? 'palabra' : 'palabras'}
            </span>
          </div>
          <p className="text-muted-foreground text-xs">
            {nivel[elegida] === 0 ? (
              <>Es la semilla de su grupo.</>
            ) : (
              <>
                A {nivel[elegida]} {nivel[elegida] === 1 ? 'paso' : 'pasos'} de{' '}
                <span className="font-mono">{palabras[orden[inicio[g]]]}</span>, la semilla de su grupo.
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => abrir(elegida)} className="boton text-sm">
              Recorrer desde {palabras[elegida]}
            </button>
            {nivel[elegida] !== 0 && (
              <button
                type="button"
                onClick={() => abrir(orden[inicio[g]])}
                className="hover:bg-accent rounded-md border px-3 py-2 text-sm"
              >
                Desde la semilla
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
