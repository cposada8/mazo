'use client'

/**
 * «Ver el grafo» (Phases 132–133): one ladder drawn as a graph — the start
 * above, the goal below, each word in the row of its steps to the goal —
 * with the paths walked on it, their dead ends, and the shortest one.
 *
 * The replay tells the walk in beats, as the table tells every move: each
 * step draws its line in turn, a going-back drops what came after, and the
 * shortest path comes in last. The layout is the finished graph's, so no
 * word ever moves while it plays.
 *
 * Everything comes from the server's view (the tries, the shortest path,
 * the distances): this file holds no word list.
 */

import { useEscape } from '@/components/capa'
import { ExternalLink, Lightbulb, Pause, Play, X } from 'lucide-react'
import { Estrella, useInteres } from '@/components/interes'
import { useEffect, useMemo, useState } from 'react'
import type { IntentoCamino } from '@/lib/engine/camino'
import { type AristaRecorrido, type EventoRecorrido, disponer, disponerComoRed, recorridoDe } from '@/lib/engine/camino/recorrido'
import { cn } from '@/lib/utils'

/** The shortest path's colour: the board's «already in place» green. */
export const VERDE = 'oklch(0.6 0.12 148)'
/** Players' colours, in the order they are chosen (Phase 133; `--jugador-n` in globals.css). */
export const COLORES_DE_JUGADOR = ['var(--jugador-1)', 'var(--jugador-2)', 'var(--jugador-3)'] as const
/** How many players are drawn at once: the colours that stay apart for every reader. */
export const MAX_A_LA_VEZ = COLORES_DE_JUGADOR.length
/** One beat of the replay. */
const MS_POR_PASO = 650

const ANCHO_DE_COLUMNA = 78
const ALTO_DE_FILA = 54
const ALTO_DE_FICHA = 26
const MARGEN = 18
const MARGEN_IZQUIERDO = 30
/** The network view's width: a phone's, less the margins. */
const ANCHO_DE_RED = 360

/**
 * Two ways to draw it: by rows of distance to the goal (Phase 132), or as a
 * network (the owner, 2026-12-07) — every link alike, each path told by its
 * colour on the words and the links it ends with, not a line per try.
 */
export type FormaDeGrafo = 'filas' | 'red'
/** Room above the top row for a step within it to arc into. */
const ARRIBA = 28

/** One player on the graph. */
export type AndadoEnGrafo = {
  readonly asiento: number
  readonly nombre: string
  readonly intentos: readonly IntentoCamino[]
  /** Their colour; the ink when only one is drawn. */
  readonly color: string
}

/** The order a replay plays: on the race's clock when every step has its time, else turn by turn. */
export function ordenDeEventos(eventos: readonly EventoRecorrido[]): EventoRecorrido[] {
  const conReloj = eventos.every((e) => e.en !== undefined)
  return [...eventos].sort((a, b) =>
    conReloj ? a.en! - b.en! || a.asiento - b.asiento : a.orden - b.orden || a.asiento - b.asiento,
  )
}

export function GrafoDeCamino({
  inicio,
  meta,
  par,
  andados,
  corto,
  distancias,
  verCorto = true,
  verCallejones = true,
  forma = 'filas',
}: {
  inicio: string
  meta: string
  par: number
  andados: readonly AndadoEnGrafo[]
  corto: readonly string[]
  /** Null while the ladder is still being walked: no distances, no shortest path, the goal loose. */
  distancias: Readonly<Record<string, number>> | null
  verCorto?: boolean
  verCallejones?: boolean
  forma?: FormaDeGrafo
}) {
  const red = forma === 'red'
  // The whole graph, for the layout: every player drawn, and the shortest path.
  const completo = useMemo(
    () => recorridoDe({ inicio, meta, andados, corto, distancias }),
    [inicio, meta, andados, corto, distancias],
  )
  const lugares = useMemo(() => disponer(completo), [completo])
  const comoRed = useMemo(() => (red ? disponerComoRed(completo, ANCHO_DE_RED) : null), [red, completo])
  const eventos = useMemo(() => ordenDeEventos(completo.eventos), [completo])
  const total = eventos.length

  const [paso, setPaso] = useState(total)
  const [tocando, setTocando] = useState(false)
  const [elegida, setElegida] = useState<string | null>(null)
  // A different set of players starts the replay over, at its end.
  const [visto, setVisto] = useState(total)
  if (visto !== total) {
    setVisto(total)
    setPaso(total)
    setTocando(false)
  }

  useEffect(() => {
    if (!tocando || paso >= total) return
    const id = setTimeout(() => {
      setPaso(paso + 1)
      if (paso + 1 >= total) setTocando(false)
    }, MS_POR_PASO)
    return () => clearTimeout(id)
  }, [tocando, paso, total])

  // What stood at this beat: each player's tries up to their last event in it.
  const ahora = useMemo(() => {
    const hasta = new Map<number, number>()
    for (const e of eventos.slice(0, paso)) hasta.set(e.asiento, Math.max(hasta.get(e.asiento) ?? 0, e.orden))
    return recorridoDe({
      inicio,
      meta,
      andados: andados.map((a) => ({ ...a, intentos: a.intentos.slice(0, hasta.get(a.asiento) ?? 0) })),
      corto: paso === total && verCorto ? corto : [],
      distancias,
    })
  }, [eventos, paso, total, inicio, meta, andados, corto, distancias, verCorto])
  const ultimo = paso > 0 ? eventos[paso - 1] : null

  const color = new Map(andados.map((a) => [a.asiento, a.color]))
  const anchoMaximo = Math.max(1, ...[...lugares.values()].map((l) => l.ancho))
  const ancho = comoRed ? ANCHO_DE_RED : Math.max(300, MARGEN_IZQUIERDO + anchoMaximo * ANCHO_DE_COLUMNA + MARGEN)
  const alto = comoRed ? comoRed.alto : (completo.alto + 1) * ALTO_DE_FILA + MARGEN + ARRIBA
  const centro = (palabra: string) => {
    if (comoRed) return comoRed.lugares.get(palabra) ?? null
    const l = lugares.get(palabra)
    if (!l) return null
    const libre = ancho - MARGEN_IZQUIERDO - MARGEN
    return {
      x: MARGEN_IZQUIERDO + (libre - l.ancho * ANCHO_DE_COLUMNA) / 2 + (l.columna + 0.5) * ANCHO_DE_COLUMNA,
      y: (completo.alto - l.fila) * ALTO_DE_FILA + ALTO_DE_FILA / 2 + MARGEN / 2 + ARRIBA,
    }
  }

  // Where each player stands at this beat: the end of their path.
  const dondeEstan = new Map<string, number[]>()
  for (const a of andados) {
    const suyo = ahora.nodos.filter((n) => n.finales.includes(a.asiento))
    // The path's last word is the one farthest along it: the latest visit among its words.
    const ultimoSuyo = [...ahora.eventos].reverse().find((e) => e.asiento === a.asiento && e.tipo !== 'pista')
    const aqui = ultimoSuyo ? ultimoSuyo.palabra : inicio
    if (suyo.some((n) => n.palabra === aqui)) dondeEstan.set(aqui, [...(dondeEstan.get(aqui) ?? []), a.asiento])
  }

  // Edges: the shortest path under, then the dead ends, then the final paths on top.
  // As a network, a step into a dead end is just one more link: drawn with them, uncoloured.
  const aristas = ahora.aristas.filter((a) => a.quien === 'corto' || a.final || (verCallejones && !red))
  const capa = (a: AristaRecorrido) => (a.quien === 'corto' ? 0 : a.final ? 2 : 1)
  // Players' lines on the same pair run side by side.
  const porPar = new Map<string, number[]>()
  for (const a of aristas) {
    if (a.quien === 'corto') continue
    const clave = [a.de, a.a].sort().join('>')
    porPar.set(clave, [...(porPar.get(clave) ?? []), a.quien])
  }
  const nuevaClave = ultimo?.tipo === 'paso' && paso < total + 1 ? `${ultimo.asiento}:${ultimo.desde}>${ultimo.palabra}` : null

  const nodos = ahora.nodos.filter((n) => verCallejones || n.finales.length > 0 || n.corto || n.inicio || n.meta)
  const visibles = new Set(nodos.map((n) => n.palabra))
  const elegidoNodo = elegida ? completo.nodos.find((n) => n.palabra === elegida) : null
  const nombre = new Map(andados.map((a) => [a.asiento, a.nombre]))
  // Palabras de interés (Phase 123), here too: a star on the words you starred.
  const interes = useInteres()

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border">
        <svg
          width={ancho}
          height={alto}
          viewBox={`0 0 ${ancho} ${alto}`}
          className="block"
          role="group"
          aria-label={`El grafo de ${inicio} a ${meta}, par ${par}. Flechas para moverse entre palabras, Enter para ver una.`}
          onKeyDown={(e) => {
            // By keyboard (Phase 153): arrows go to the nearest word that way.
            const direccion = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
            const desde = (e.target as Element).closest?.('[data-palabra]')?.getAttribute('data-palabra')
            if (!direccion || !desde) return
            const aqui = centro(desde)
            if (!aqui) return
            let mejor: string | null = null
            let menor = Infinity
            for (const n of nodos) {
              const c = centro(n.palabra)
              if (!c || n.palabra === desde) continue
              const dx = c.x - aqui.x
              const dy = c.y - aqui.y
              const avance = dx * direccion[0] + dy * direccion[1]
              if (avance <= 1) continue
              // Ahead counts once; off to the side counts double.
              const costo = avance + 2 * Math.abs(dx * direccion[1] + dy * direccion[0])
              if (costo < menor) {
                menor = costo
                mejor = n.palabra
              }
            }
            if (!mejor) return
            e.preventDefault()
            e.currentTarget.querySelector<SVGGElement>(`[data-palabra="${mejor}"]`)?.focus()
          }}
        >
          {/* The rows: steps left to the goal — unnumbered while it is still being walked. */}
          {!red && Array.from({ length: completo.alto + 1 }, (_, i) => {
            const y = (completo.alto - i) * ALTO_DE_FILA + ALTO_DE_FILA / 2 + MARGEN / 2 + ARRIBA
            return (
              <g key={i}>
                <line x1={MARGEN_IZQUIERDO - 6} x2={ancho - 4} y1={y} y2={y} className="stroke-border" strokeWidth={1} strokeDasharray="2 4" />
                {distancias && (
                  <text x={6} y={y + 4} className="fill-muted-foreground text-[11px] tabular-nums">
                    {i}
                  </text>
                )}
              </g>
            )
          })}

          {/* Every other one-letter link between the words shown, faint, under all the walks. */}
          {[
            ...ahora.conexiones,
            ...(red ? ahora.aristas.filter((a) => a.quien !== 'corto' && !a.final) : []),
          ]
            .filter(({ de: p, a: q }, i, todas) => todas.findIndex((o) => o.de === p && o.a === q) === i)
            .map(({ de: p, a: q }) => {
            const de = centro(p)
            const hasta = centro(q)
            if (!de || !hasta || !visibles.has(p) || !visibles.has(q)) return null
            const enFila = !red && Math.abs(hasta.y - de.y) < 1
            // Within a row they arc below it; the steps walked arc above.
            const curva = enFila ? Math.min(19, 7 + Math.abs(hasta.x - de.x) / 10) : 0
            const d = enFila
              ? `M ${de.x} ${de.y} Q ${(de.x + hasta.x) / 2} ${de.y + curva * 2} ${hasta.x} ${hasta.y}`
              : `M ${de.x} ${de.y} L ${hasta.x} ${hasta.y}`
            return (
              <path
                key={`c:${p}>${q}`}
                d={d}
                fill="none"
                stroke="var(--muted-foreground)"
                strokeWidth={red ? 1.25 : 1}
                strokeOpacity={red ? 0.6 : 0.45}
              />
            )
          })}

          {[...aristas].sort((a, b) => capa(a) - capa(b)).map((a) => {
            const de = centro(a.de)
            const hasta = centro(a.a)
            if (!de || !hasta) return null
            const clave = `${a.quien}:${a.de}>${a.a}`
            let dx = 0
            let dy = 0
            if (a.quien !== 'corto') {
              const juntos = porPar.get([a.de, a.a].sort().join('>'))!
              if (juntos.length > 1) {
                const i = juntos.indexOf(a.quien)
                const largo = Math.hypot(hasta.x - de.x, hasta.y - de.y) || 1
                const corrimiento = (i - (juntos.length - 1) / 2) * 4
                dx = (-(hasta.y - de.y) / largo) * corrimiento
                dy = ((hasta.x - de.x) / largo) * corrimiento
              }
            }
            const nueva = clave === nuevaClave && tocando
            // A dead end keeps its player's colour, dashed and fainter.
            const trazo = a.quien === 'corto' ? VERDE : color.get(a.quien)
            // A step within a row arcs over the words between, never through them.
            const enFila = !red && Math.abs(hasta.y - de.y) < 1
            const curva = enFila ? Math.min(26, 10 + Math.abs(hasta.x - de.x) / 8) : 0
            const d = enFila
              ? `M ${de.x + dx} ${de.y + dy} Q ${(de.x + hasta.x) / 2 + dx} ${de.y + dy - curva * 2} ${hasta.x + dx} ${hasta.y + dy}`
              : `M ${de.x + dx} ${de.y + dy} L ${hasta.x + dx} ${hasta.y + dy}`
            return (
              <path
                key={clave}
                d={d}
                fill="none"
                stroke={trazo}
                strokeWidth={a.quien === 'corto' ? 7 : a.final ? (red ? 3 : 2.5) : 1.5}
                strokeOpacity={a.quien === 'corto' ? 0.45 : a.final ? 1 : 0.6}
                strokeLinecap="round"
                strokeDasharray={!nueva && a.quien !== 'corto' && !a.final ? '4 4' : nueva ? '1' : undefined}
                pathLength={nueva ? 1 : undefined}
                className={cn(nueva && 'grafo-traza')}
              />
            )
          })}

          {nodos.map((n) => {
            const c = centro(n.palabra)
            if (!c) return null
            const w = 14 + [...n.palabra].length * 9.5
            const enUnCamino = n.finales.length > 0
            const callejon = !enUnCamino && n.callejones.length > 0
            const soloCorto = !enUnCamino && !callejon && n.corto
            const borde = enUnCamino
              ? n.finales.length === 1
                ? color.get(n.finales[0])
                : 'var(--foreground)'
              : soloCorto
                ? VERDE
                : 'var(--muted-foreground)'
            const pistas = Object.values(n.pistas).reduce((s, x) => s + x, 0)
            const aqui = dondeEstan.get(n.palabra)
            return (
              <g
                key={n.palabra}
                transform={`translate(${c.x - w / 2} ${c.y - ALTO_DE_FICHA / 2})`}
                onClick={() => setElegida((e) => (e === n.palabra ? null : n.palabra))}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  setElegida((x) => (x === n.palabra ? null : n.palabra))
                }}
                className="nodo-grafo cursor-pointer outline-none"
                role="button"
                tabIndex={0}
                data-palabra={n.palabra}
                aria-pressed={elegida === n.palabra}
                aria-label={[
                  n.palabra,
                  n.inicio ? 'el inicio' : n.meta ? 'la meta' : null,
                  distancias && distancias[n.palabra] !== undefined && !n.meta
                    ? `a ${distancias[n.palabra]} ${distancias[n.palabra] === 1 ? 'paso' : 'pasos'} de la meta`
                    : null,
                  callejon ? 'callejón' : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
              >
                <rect x={-5} y={-5} width={w + 10} height={ALTO_DE_FICHA + 10} rx={17} fill="none" strokeWidth={2} className="anillo-de-foco" />
                {aqui && paso < total && (
                  <rect x={-4} y={-4} width={w + 8} height={ALTO_DE_FICHA + 8} rx={16} fill="none" stroke={color.get(aqui[0])} strokeWidth={2} strokeOpacity={0.5} className="grafo-aqui" />
                )}
                <rect
                  width={w}
                  height={ALTO_DE_FICHA}
                  rx={12}
                  className={cn(soloCorto ? 'fill-background' : 'fill-card', elegida === n.palabra && 'fill-accent')}
                  stroke={borde}
                  strokeWidth={n.inicio || n.meta ? 2.5 : enUnCamino || soloCorto ? 1.75 : 1.25}
                  strokeDasharray={callejon ? '3 3' : undefined}
                />
                <text
                  x={w / 2}
                  y={ALTO_DE_FICHA / 2 + 4.5}
                  textAnchor="middle"
                  className={cn(
                    'font-mono text-[13px] tracking-wide',
                    n.inicio || n.meta ? 'font-bold' : 'font-semibold',
                    callejon ? 'fill-muted-foreground' : 'fill-foreground',
                  )}
                  style={soloCorto ? { fill: VERDE } : undefined}
                >
                  {n.palabra}
                </text>
                {callejon && (
                  <text x={w - 1} y={-2} textAnchor="middle" className="fill-muted-foreground text-[11px] font-bold">
                    ✗
                  </text>
                )}
                {/* Who stood here, when several are drawn: a dot in each one's colour. */}
                {andados.length > 1 &&
                  n.visitas
                    .filter((v) => color.has(v.asiento))
                    .map((v, i, todas) => (
                      <circle
                        key={v.asiento}
                        cx={w / 2 + (i - (todas.length - 1) / 2) * 8}
                        cy={ALTO_DE_FICHA + 5}
                        r={3}
                        fill={color.get(v.asiento)}
                        className="stroke-background"
                        strokeWidth={1}
                      />
                    ))}
                {interes.activo && interes.marcada(n.palabra) && (
                  <text x={4} y={-1} className="fill-amber-500 text-[12px]" aria-hidden>
                    ★
                  </text>
                )}
                {pistas > 0 && (
                  <g transform={`translate(${w - 6} -9)`}>
                    <circle r={7.5} className="fill-sky-500" />
                    <text y={3.5} textAnchor="middle" className="fill-white text-[10px] font-bold">
                      {pistas}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      {elegidoNodo && (
        <div aria-live="polite" className="bg-card flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-sm">
          <span className="flex items-center gap-1.5">
            <Estrella palabra={elegidoNodo.palabra} />
            <span className="font-mono font-semibold">{elegidoNodo.palabra}</span>
          </span>
          <span className="text-muted-foreground text-xs">
            {elegidoNodo.meta
              ? distancias
                ? 'la meta'
                : 'la meta: se une al grafo cuando llegues'
              : !distancias
                ? ''
                : distancias[elegidoNodo.palabra] !== undefined
                ? `a ${distancias[elegidoNodo.palabra]} ${distancias[elegidoNodo.palabra] === 1 ? 'paso' : 'pasos'} de la meta`
                : 'desde aquí no se llega a la meta'}
          </span>
          {elegidoNodo.visitas.length > 0 && (
            <span className="text-muted-foreground w-full text-xs">
              {elegidoNodo.visitas
                .filter((v) => nombre.has(v.asiento))
                .map((v) => `${nombre.get(v.asiento)}, ${v.paso === 0 ? 'al empezar' : `en su paso ${v.paso}`}${elegidoNodo.callejones.includes(v.asiento) ? ' (callejón)' : ''}`)
                .join(' · ')}
              {Object.keys(elegidoNodo.pistas).length > 0 && (
                <span className="ml-1 inline-flex items-center gap-0.5 text-sky-700 dark:text-sky-300">
                  · <Lightbulb className="size-3" aria-hidden />
                  {Object.entries(elegidoNodo.pistas)
                    .map(([a, n]) => `${nombre.get(Number(a)) ?? '—'} pidió ${n}`)
                    .join(', ')}
                </span>
              )}
            </span>
          )}
          <a
            href={`https://dle.rae.es/${elegidoNodo.palabra.toLowerCase()}`}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
          >
            Qué significa <ExternalLink className="size-3" aria-hidden />
          </a>
        </div>
      )}

      {total > 0 && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (tocando) return setTocando(false)
              if (paso >= total) setPaso(0)
              setTocando(true)
            }}
            aria-label={tocando ? 'Pausar' : 'Repetir el recorrido'}
            className="border-input hover:bg-accent flex size-9 shrink-0 items-center justify-center rounded-full border"
          >
            {tocando ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <input
            type="range"
            min={0}
            max={total}
            value={paso}
            onChange={(e) => {
              setTocando(false)
              setPaso(Number(e.target.value))
            }}
            aria-label="Ir a un paso"
            className="min-w-0 flex-1 accent-current"
          />
          <span className="text-muted-foreground w-28 shrink-0 text-right text-xs tabular-nums">
            {paso === total ? 'Todo el recorrido' : ultimo ? textoDeEvento(ultimo, nombre, andados.length > 1) : 'El inicio'}
          </span>
        </div>
      )}
    </div>
  )
}

function textoDeEvento(e: EventoRecorrido, nombre: ReadonlyMap<number, string>, conNombre: boolean) {
  const quien = conNombre ? `${nombre.get(e.asiento) ?? '—'}: ` : ''
  if (e.tipo === 'pista') return `${quien}pista en ${e.palabra}`
  if (e.tipo === 'volver') return `${quien}vuelve a ${e.palabra}`
  return `${quien}${e.palabra}`
}

/** The key under the graph: what each kind of line means. */
export function LeyendaDelGrafo({
  conCallejones,
  conCorto,
  tinta,
  deQuien = 'Tu camino',
}: {
  conCallejones: boolean
  conCorto: boolean
  tinta?: string
  /** What the one path drawn in `tinta` is called. */
  deQuien?: string
}) {
  const muestra = (props: { stroke: string; width: number; dash?: string; opacity?: number }) => (
    <svg width={26} height={10} aria-hidden>
      <line x1={2} x2={24} y1={5} y2={5} stroke={props.stroke} strokeWidth={props.width} strokeDasharray={props.dash} strokeOpacity={props.opacity} strokeLinecap="round" />
    </svg>
  )
  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {tinta && (
        <li className="flex items-center gap-1.5">
          {muestra({ stroke: tinta, width: 2.5 })} {deQuien}
        </li>
      )}
      {conCallejones && (
        <li className="flex items-center gap-1.5">
          {muestra({ stroke: tinta ?? 'var(--muted-foreground)', width: 1.5, dash: '4 4', opacity: 0.6 })} Callejones ✗
        </li>
      )}
      {conCorto && (
        <li className="flex items-center gap-1.5">
          {muestra({ stroke: VERDE, width: 7, opacity: 0.45 })} El corto
        </li>
      )}
      <li className="flex items-center gap-1.5">
        {muestra({ stroke: 'var(--muted-foreground)', width: 1, opacity: 0.45 })} Otras conexiones
      </li>
    </ul>
  )
}

/** The graph full-screen, over the finish table, with its title and key. */
export function VentanaDelGrafo({
  titulo,
  children,
  onCerrar,
}: {
  titulo: React.ReactNode
  children: React.ReactNode
  onCerrar: () => void
}) {
  useEscape(true, onCerrar)
  return (
    <div className="bg-background fixed inset-0 z-30 overflow-y-auto" role="dialog" aria-modal>
      <div className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="hover:bg-accent -mr-2 rounded-md p-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
