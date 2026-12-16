'use client'

/**
 * The Camino de palabras board (Phase 125): the start at the top, the goal
 * at the bottom, your path growing between them. The row you write in
 * starts as the word you are on: touch a letter, type the new one — only
 * one letter ever differs, so a step is never refused for changing two.
 * Touch a word on your path to go back to it.
 *
 * It holds no ladder but the one in play and could not: everything it draws
 * is this player's view, built by the server.
 */

import { sonar } from '@/lib/sonido'
import { InterruptorDeSonido } from '@/components/sonido'
import { Hoja } from '@/components/hoja'
import { enUnCampo } from '@/lib/teclas'
import { CircleHelp, CornerUpLeft, Delete, Lightbulb, LogOut, Network } from 'lucide-react'
import { type ReactNode, createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ALTO_DE_TABLERO, CuentaAtras, Ficha, Hud, Progreso, Reloj, type Sustantivo, TiraDePasar, formatoDeTiempo } from '@/components/carrera/comun'
import type { CaminoTerminado, Pista, VistaCamino } from '@/lib/engine/camino'
import { useCapa } from '@/components/capa'
import { cn } from '@/lib/utils'
import { BusquedaDeEscalera, type PedirBusqueda } from './busqueda'
import { COLORES_DE_JUGADOR, type FormaDeGrafo, GrafoDeCamino, LeyendaDelGrafo, MAX_A_LA_VEZ, VERDE as VERDE_DEL_CORTO, VentanaDelGrafo } from './grafo'

const FILAS_DE_TECLADO = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'] as const
/** What asks the server for a hint (the engine's `PISTA`): no word has a «?». */
const PISTA = '?'
/** How long an ended ladder stays on screen before the next comes in. */
const MS_FIN_DE_CAMINO = 1_800

/** A ladder's three parts, from its stored form `INICIO>META>PAR`. */
export function leerEscalera(secreto: string) {
  const [inicio = '', meta = '', par = '0'] = secreto.split('>')
  return { inicio, meta, par: Number(par) }
}

/** The path a list of steps walked: a word already on it takes the path back. */
function caminoDe(inicio: string, intentos: readonly { palabra: string }[]): string[] {
  const camino = [inicio]
  for (const { palabra } of intentos) {
    if (palabra === PISTA) continue
    const ya = camino.indexOf(palabra)
    if (ya >= 0) camino.length = ya + 1
    else camino.push(palabra)
  }
  return camino
}

/** Hints asked on a ladder (Phase 130). */
function pistasDe(intentos: readonly { palabra: string }[]): number {
  return intentos.filter((i) => i.palabra === PISTA).length
}

/** «+2 · 1 pista»: a score, and the hints in it when there were any. */
function puntosYPistas(puntos: number, pistas: number): string {
  return pistas === 0 ? textoDePuntos(puntos) : `${textoDePuntos(puntos)} · ${pistas} ${pistas === 1 ? 'pista' : 'pistas'}`
}

const ORDINALES = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta']

/** What a hint says, in words. */
export function textoDePista(pista: Pista): string {
  if (pista.faltan === null) return 'Desde aquí no se llega a la meta: devuélvete.'
  if (pista.siguiente) return `Prueba ${pista.siguiente}.`
  if (pista.letra !== undefined) return `Cambia la ${ORDINALES[pista.letra]} letra.`
  // A hint from before: only the steps left.
  return `Te ${pista.faltan === 1 ? 'falta 1 paso' : `faltan ${pista.faltan} pasos`}.`
}

/** A score as golf says it: «par», «+2», «−1». */
export function textoDePuntos(puntos: number): string {
  return puntos === 0 ? 'par' : puntos > 0 ? `+${puntos}` : `−${-puntos}`
}

export function mensajeDeCamino(code: string): string {
  switch (code) {
    case 'UNA_LETRA':
      return 'Cambia una sola letra.'
    case 'YA_ESTAS':
      return 'Ya estás en esa palabra.'
    case 'NO_ES_PALABRA':
      return 'No está en el diccionario.'
    case 'LARGO':
      return 'Faltan letras.'
    case 'SIN_PISTAS':
      return 'Esta carrera es sin pistas.'
    case 'YA_PUSISTE':
      return 'Ya pusiste tu palabra.'
    default:
      return ''
  }
}

type Props = {
  vista: VistaCamino
  nombres: ReadonlyMap<number, string>
  soyHost: boolean
  enviando: boolean
  error: { texto: string; code: string; vez: number } | null
  ahora: () => number
  onEnviar: (palabra: string) => Promise<unknown>
  /** Set the ladder in play aside, or go back to one (Phase 135). */
  onPasar?: (hacia?: number) => Promise<unknown>
  onCerrar: () => void
  onSalir: () => void
  reglas: ReactNode
  /** The breadth-first search on an ended ladder (Phase 144); the server refuses any other. */
  onBuscar?: PedirBusqueda
  /** «Camino a dos» (Phase 145): put your word for the pair. */
  onPoner?: (palabra: string) => Promise<unknown>
}

/** How a graph deep in the board asks for a ladder's search, without threading it through every layer. */
const BuscarEnEscalera = createContext<PedirBusqueda | null>(null)

const CAMINO: Sustantivo = { uno: 'camino', varios: 'caminos', articulo: 'lo' }

export function TableroCamino(props: Props) {
  return (
    <BuscarEnEscalera value={props.onBuscar ?? null}>
      <Tablero {...props} />
    </BuscarEnEscalera>
  )
}

function Tablero({
  vista,
  nombres,
  soyHost,
  enviando,
  error,
  ahora,
  onEnviar,
  onPasar,
  onCerrar,
  onSalir,
  reglas,
  onPoner,
}: Props) {
  const propio = vista.propio
  const actual = vista.actual
  const [tic, setTic] = useState(() => ({ reloj: ahora(), local: Date.now() }))
  const reloj = tic.reloj
  useEffect(() => {
    const id = setInterval(() => setTic({ reloj: ahora(), local: Date.now() }), 250)
    return () => clearInterval(id)
  }, [ahora])

  // The phone's back closes it, not the page (components/capa.ts).
  const [capaReglas, abrirReglas, cerrarReglas] = useCapa<true>()
  const verReglas = capaReglas !== null
  /** The graph mid-race (the owner, 2026-12-07: «en cualquier momento»), by the ladder's place in the list. */
  const [capaGrafo, abrirGrafo, cerrarGrafo] = useCapa<number>()
  /** A ladder just ended, held on screen for a moment. */
  const [cierre, setCierre] = useState<CaminoTerminado | null>(null)
  const empezo = reloj >= vista.inicio
  const seAcaboElTiempo = vista.fin !== null && reloj >= vista.fin
  const termine =
    (propio?.terminoEn !== null && propio?.terminoEn !== undefined) || vista.cerrada || seAcaboElTiempo
  const conTiempo = vista.modo === 'tiempo'

  // The row being written: the word you are on, with at most one letter changed.
  const aqui = actual ? actual.camino[actual.camino.length - 1] : ''
  const [fila, setFila] = useState<{ base: string; letras: string[]; cursor: number }>(() => ({
    base: aqui,
    letras: [...aqui],
    cursor: 0,
  }))
  // A new word to stand on starts the row again from it.
  if (fila.base !== aqui) setFila({ base: aqui, letras: [...aqui], cursor: Math.min(fila.cursor, Math.max(0, [...aqui].length - 1)) })

  const puedeEscribir = Boolean(propio && actual) && empezo && !termine && !enviando && !cierre && !verReglas && capaGrafo === null
  const avisoDelServidor = error && tic.local - error.vez < 1800 ? mensajeDeCamino(error.code) || error.texto : null
  // A refused step sounds as it shakes (Phase 151).
  const vezDelError = error?.vez ?? 0
  useEffect(() => {
    if (vezDelError) sonar('error')
  }, [vezDelError])

  const enviarPalabra = useCallback(
    async (palabra: string) => {
      if (!propio) return
      const antes = propio.terminadas.length
      const r = (await onEnviar(palabra).catch(() => null)) as
        | { ok: true; mesa: { vista: VistaCamino } }
        | { ok: false }
        | null
      if (!r?.ok) return
      const despues = r.mesa.vista.propio
      // A step lands; the goal rings (Phase 151).
      if (despues && despues.terminadas.length > antes) {
        sonar('acierto')
        setCierre(despues.terminadas[antes])
        setTimeout(() => setCierre(null), MS_FIN_DE_CAMINO)
      } else sonar('paso')
    },
    [propio, onEnviar],
  )

  const tecla = useCallback(
    (valor: string) => {
      if (!puedeEscribir) return
      const base = [...fila.base]
      if (valor === 'ENVIAR') {
        const palabra = fila.letras.join('')
        if (palabra === fila.base) return
        return void enviarPalabra(palabra)
      }
      sonar('tecla')
      if (valor === 'BORRAR') return setFila((f) => ({ ...f, letras: base }))
      if (valor === 'IZQUIERDA') return setFila((f) => ({ ...f, cursor: Math.max(0, f.cursor - 1) }))
      if (valor === 'DERECHA') return setFila((f) => ({ ...f, cursor: Math.min(base.length - 1, f.cursor + 1) }))
      // One letter changed at most: writing here puts every other one back.
      setFila((f) => ({ ...f, letras: base.map((l, i) => (i === f.cursor ? valor : l)) }))
    },
    [puedeEscribir, fila, enviarPalabra],
  )

  const teclaRef = useRef(tecla)
  useEffect(() => {
    teclaRef.current = tecla
  }, [tecla])
  useEffect(() => {
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.metaKey || evento.ctrlKey || evento.altKey || enUnCampo(evento)) return
      if (evento.key === 'Enter') teclaRef.current('ENVIAR')
      else if (evento.key === 'Backspace' || evento.key === 'Escape') teclaRef.current('BORRAR')
      else if (evento.key === 'ArrowLeft') teclaRef.current('IZQUIERDA')
      else if (evento.key === 'ArrowRight') teclaRef.current('DERECHA')
      else {
        const mayuscula = evento.key.toUpperCase()
        // Ñ is its own letter; any other accent just goes.
        const letra = mayuscula === 'Ñ' ? 'Ñ' : mayuscula.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        if (/^[A-ZÑ]$/.test(letra)) teclaRef.current(letra)
        else return
      }
      evento.preventDefault()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [])

  const numero =
    vista.pasar && propio && !cierre && !termine
      ? propio.enJuego + 1
      : Math.max(1, Math.min((propio?.terminadas.length ?? 0) + (cierre || termine ? 0 : 1), vista.total))
  const tiempo = conTiempo
    ? Math.max(0, (vista.fin ?? reloj) - Math.max(reloj, vista.inicio))
    : propio?.terminoEn != null
      ? (propio.tiempo ?? 0)
      : Math.max(0, reloj - vista.inicio)
  const puntosHastaAhora = (propio?.terminadas ?? []).reduce((s, t) => s + (t.puntos ?? 0), 0)
  // The ladder you are on, by its place in the list; else the last you ended.
  const lugarActual = actual && propio ? (vista.pasar ? propio.enJuego : propio.terminadas.length) : null
  const ultima = propio?.terminadas.at(-1)
  const ultimaTerminada = ultima ? (ultima.indice ?? propio!.terminadas.length - 1) : null
  const lugarDelGrafo = lugarActual ?? ultimaTerminada

  // «Camino a dos» (Phase 145): before the ladder, each one puts a word.
  if (vista.pareja && vista.puestas && !vista.puestas.abierta && !vista.cerrada) {
    return (
      <PonerPalabra
        vista={vista}
        nombres={nombres}
        enviando={enviando}
        aviso={avisoDelServidor}
        onPoner={onPoner}
        onSalir={onSalir}
      />
    )
  }

  if (termine && !cierre) {
    return (
      <Final
        vista={vista}
        nombres={nombres}
        soyHost={soyHost}
        terminada={vista.cerrada || seAcaboElTiempo}
        onCerrar={onCerrar}
        onSalir={onSalir}
      />
    )
  }

  return (
    // Exactly the screen: the path scrolls, the keyboard never moves (Phase 128).
    <main className={ALTO_DE_TABLERO}>
      <Hud
        izquierda={
          <>
            <button type="button" onClick={onSalir} aria-label="Salir de la carrera" className="boton-hud">
              <LogOut className="size-[18px]" aria-hidden />
            </button>
            <button type="button" onClick={() => abrirReglas(true)} aria-label="Cómo se juega" className="boton-hud">
              <CircleHelp className="size-[18px]" aria-hidden />
            </button>
            {empezo && lugarDelGrafo !== null && (
              <button type="button" onClick={() => abrirGrafo(lugarDelGrafo)} aria-label="Ver el grafo" className="boton-hud">
                <Network className="size-[18px]" aria-hidden />
              </button>
            )}
          </>
        }
        centro={
          conTiempo ? (
            <>
              <span className="text-muted-foreground text-xs font-semibold">Camino</span>
              <span className="text-sm font-bold tabular-nums">{propio?.terminadas.length ?? 0} ✓</span>
            </>
          ) : (
            <Progreso rotulo="Camino" n={numero} total={vista.total} hechas={propio?.terminadas.length} />
          )
        }
        derecha={
          <>
            <Reloj ms={tiempo} poco={conTiempo && tiempo <= 30_000} />
            <span className="text-muted-foreground pr-1 text-[11px] tabular-nums">
              {propio && propio.terminadas.length > 0 ? `vas ${textoDePuntos(puntosHastaAhora)}` : ' '}
            </span>
          </>
        }
      />

      <RivalesDeCamino vista={vista} nombres={nombres} />

      {empezo && !termine && onPasar && (
        <TiraDePasar vista={vista} sustantivo={CAMINO} activo={puedeEscribir} onPasar={(hacia) => void onPasar(hacia)} />
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
        {!empezo && (
          <CuentaAtras
            restan={vista.inicio - reloj}
            titulo={
              vista.pareja && actual ? (
                <>
                  Hay camino: el más corto de <span className="font-mono">{actual.inicio}</span> a{' '}
                  <span className="font-mono">{actual.meta}</span> tiene {actual.par} {actual.par === 1 ? 'paso' : 'pasos'}.
                </>
              ) : undefined
            }
          />
        )}
        {cierre ? (
          <FinDeCamino terminado={cierre} />
        ) : actual ? (
          <Escalera
            inicio={actual.inicio}
            meta={actual.meta}
            par={actual.par}
            camino={actual.camino}
            fila={fila}
            activo={puedeEscribir}
            aviso={avisoDelServidor}
            vez={error?.vez ?? 0}
            onVolver={(palabra) => puedeEscribir && void enviarPalabra(palabra)}
            onCursor={(cursor) => setFila((f) => ({ ...f, cursor }))}
            conPistas={vista.conPistas}
            pistas={actual.pistas}
            onPista={() => puedeEscribir && void enviarPalabra(PISTA)}
          />
        ) : null}
      </div>

      <Teclado activo={puedeEscribir} onTecla={tecla} />

      {capaGrafo !== null && (
        <GrafosEnJuego vista={vista} nombres={nombres} lugar={capaGrafo} lugarActual={lugarActual} onElegir={abrirGrafo} onCerrar={cerrarGrafo} />
      )}

      {verReglas && (
        <Hoja titulo="Cómo se juega" detalle="Camino de palabras" onCerrar={cerrarReglas}>
          <InterruptorDeSonido className="mb-5" />
          {reglas}
        </Hoja>
      )}
    </main>
  )
}

/** A word as tiles: the changed letter marked, the letters already where the goal has them tinted. */
function Fichas({
  palabra,
  anterior,
  meta,
  tam = 'md',
  cursor,
  marcada,
  onFicha,
}: {
  palabra: string
  anterior?: string
  meta?: string
  tam?: 'sm' | 'md'
  cursor?: number
  /** The letter a hint says to change (Phase 130). */
  marcada?: number
  onFicha?: (i: number) => void
}) {
  const letras = [...palabra]
  const antes = anterior ? [...anterior] : null
  const destino = meta ? [...meta] : null
  // Seven letters (Phase 148) at the big size would be 384 px: a step down so a phone holds them.
  const larga = letras.length >= 7
  return (
    <span className={cn('flex', tam === 'md' ? (larga ? 'gap-1.5' : 'gap-2') : larga ? 'gap-0.5' : 'gap-1')}>
      {letras.map((letra, i) => {
        const cambio = antes !== null && antes[i] !== letra
        const enSuSitio = destino !== null && destino[i] === letra
        const clase = cn(
          'flex items-center justify-center font-extrabold uppercase',
          tam === 'md' ? (larga ? 'size-10 text-xl' : 'size-12 text-2xl') : larga ? 'size-7 text-xs' : 'size-8 text-sm',
          enSuSitio ? 'ficha-pintada bg-[oklch(0.6_0.12_148)]' : 'ficha',
          tam === 'sm' && 'rounded-md',
          cambio && 'ring-2 ring-amber-500 ring-offset-2 ring-offset-[var(--escena-fondo)]',
          cursor === i && 'ficha-cursor',
          marcada === i && 'outline-2 outline-offset-2 outline-dashed outline-sky-500',
        )
        return onFicha ? (
          <button key={i} type="button" onClick={() => onFicha(i)} className={clase} aria-label={`Letra ${i + 1}: ${letra}`}>
            {letra}
          </button>
        ) : (
          <span key={i} className={clase}>
            {letra}
          </span>
        )
      })}
    </span>
  )
}

function Escalera({
  inicio,
  meta,
  par,
  camino,
  fila,
  activo,
  aviso,
  vez,
  onVolver,
  onCursor,
  conPistas,
  pistas,
  onPista,
}: {
  inicio: string
  meta: string
  par: number
  camino: readonly string[]
  fila: { base: string; letras: string[]; cursor: number }
  activo: boolean
  aviso: string | null
  vez: number
  onVolver: (palabra: string) => void
  onCursor: (i: number) => void
  conPistas: boolean
  pistas: readonly Pista[]
  onPista: () => void
}) {
  const pasos = camino.length - 1
  const pista = pistas.at(-1)
  // All a hint can say from here is said: the word itself, or that there is no way on.
  const sinMas = pista !== undefined && (pista.siguiente !== undefined || pista.faltan === null)
  const final = useRef<HTMLDivElement>(null)
  useEffect(() => {
    final.current?.scrollIntoView({ block: 'nearest' })
  }, [camino.length, pistas.length])
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2">
      <p className="text-muted-foreground shrink-0 text-xs">
        De <span className="text-foreground font-mono font-semibold">{inicio}</span> a{' '}
        <span className="text-foreground font-mono font-semibold">{meta}</span> · el más corto:{' '}
        <span className="text-foreground tabular-nums">{par}</span> {par === 1 ? 'paso' : 'pasos'} · llevas{' '}
        <span className="text-foreground tabular-nums">{pasos}</span>
      </p>
      {/* The ladder reads downward: the path, then the row you write in right under it. */}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto py-1">
      <ol className="flex w-full flex-col items-center gap-2">
        {camino.map((palabra, i) => {
          const ultima = i === camino.length - 1
          return (
            <li key={`${i}-${palabra}`} className="flex items-center gap-2">
              <span className="text-muted-foreground w-4 text-right text-[11px] tabular-nums">{i === 0 ? '' : i}</span>
              {ultima ? (
                <Fichas palabra={palabra} anterior={camino[i - 1]} meta={meta} tam="sm" />
              ) : (
                <button
                  type="button"
                  disabled={!activo}
                  onClick={() => onVolver(palabra)}
                  className="group flex items-center gap-2 opacity-80 hover:opacity-100 disabled:hover:opacity-80"
                  aria-label={`Volver a ${palabra}`}
                >
                  <Fichas palabra={palabra} anterior={camino[i - 1]} meta={meta} tam="sm" />
                </button>
              )}
              <span className="w-4">
                {!ultima && activo && <CornerUpLeft className="text-muted-foreground size-3.5" aria-hidden />}
              </span>
            </li>
          )
        })}
      </ol>

      <div key={aviso ? vez : 'fila'} className={cn('flex flex-col items-center gap-1 pt-1', aviso && 'palabras-sacudir')}>
        <Fichas
          palabra={fila.letras.join('')}
          anterior={fila.base}
          meta={meta}
          cursor={activo ? fila.cursor : undefined}
          marcada={pista?.letra}
          onFicha={activo ? onCursor : undefined}
        />
        <p aria-live="polite" className={cn('h-4 text-xs', aviso ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
          {aviso ?? (activo && !pista ? 'Toca una letra y escribe la nueva.' : '')}
        </p>
        {pista && (
          <p className="text-sky-700 dark:text-sky-300 flex items-center gap-1.5 text-sm font-medium" aria-live="polite">
            <Lightbulb className="size-4 shrink-0" aria-hidden />
            {textoDePista(pista)}
          </p>
        )}
        {conPistas && activo && !sinMas && (
          <button
            type="button"
            onClick={onPista}
            className="boton boton-suave mt-1 min-h-9 rounded-full px-3.5 text-xs"
          >
            <Lightbulb className="size-3.5" aria-hidden />
            {pista ? 'Pista: la palabra' : 'Pista: la letra'} <span className="tabular-nums">(+1)</span>
          </button>
        )}
        <div ref={final} />
      </div>
      </div>

      <div className="flex w-full shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[var(--hud-borde)] bg-[var(--hud)] py-2">
        <span className="rotulo text-xs">Meta</span>
        <Fichas palabra={meta} tam="sm" />
      </div>
    </div>
  )
}

function FinDeCamino({ terminado }: { terminado: CaminoTerminado }) {
  const { inicio, meta, par } = leerEscalera(terminado.palabra)
  const camino = caminoDe(inicio, terminado.intentos)
  const puntos = terminado.puntos ?? camino.length - 1 - par
  const pistas = pistasDe(terminado.intentos)
  return (
    <div className="animate-in fade-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <p className="titulo medalla text-4xl">¡Llegaste!</p>
      <p className="text-muted-foreground text-sm">
        {inicio} → {meta} en {camino.length - 1} {camino.length - 1 === 1 ? 'paso' : 'pasos'} · par {par}
      </p>
      <p className="bg-primary text-primary-foreground rounded-full px-5 py-1.5 text-3xl font-extrabold tabular-nums shadow-[0_4px_0_color-mix(in_oklch,var(--primary)_60%,black)]">{textoDePuntos(puntos)}</p>
      {pistas > 0 && (
        <p className="text-muted-foreground text-sm">
          con {pistas} {pistas === 1 ? 'pista' : 'pistas'}
        </p>
      )}
    </div>
  )
}

function RivalesDeCamino({ vista, nombres }: { vista: VistaCamino; nombres: ReadonlyMap<number, string> }) {
  if (vista.rivales.length === 0) return null
  const conTiempo = vista.modo === 'tiempo'
  return (
    <ul className="flex shrink-0 gap-2 overflow-x-auto pb-1">
      {vista.rivales.map((rival) => {
        const llego = conTiempo ? rival.termino : rival.tiempo !== null
        return (
          <li key={rival.asiento} className={cn('flex shrink-0 items-center gap-2 rounded-2xl border border-[var(--hud-borde)] bg-[var(--hud)] py-1.5 pr-2.5 pl-1.5 leading-tight', rival.retirado && 'opacity-40')}>
            <Ficha asiento={rival.asiento} nombre={nombres.get(rival.asiento) ?? '?'} />
            <span className="flex flex-col">
            <span className="max-w-24 truncate text-xs font-semibold">{nombres.get(rival.asiento) ?? '—'}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              {llego
                ? conTiempo
                  ? `${rival.acertadas} ✓ · fuera`
                  : `llegó · ${formatoDeTiempo(rival.tiempo!)}`
                : conTiempo
                  ? `${rival.acertadas} ✓ · ${vista.pasos[rival.asiento] ?? 0} pasos`
                  : `${Math.min(rival.terminadas + 1, vista.total)}/${vista.total} · ${vista.pasos[rival.asiento] ?? 0} ${vista.pasos[rival.asiento] === 1 ? 'paso' : 'pasos'}`}
            </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Teclado({ activo, onTecla }: { activo: boolean; onTecla: (valor: string) => void }) {
  const base = 'tecla bg-[var(--tecla)] text-white'
  return (
    <div data-teclado className={cn('flex shrink-0 flex-col gap-2 transition-opacity', !activo && 'opacity-60')}>
      {FILAS_DE_TECLADO.map((fila, n) => (
        <div key={fila} className="flex gap-1">
          {n === 2 && (
            <button type="button" onClick={() => onTecla('ENVIAR')} className="tecla bg-primary text-primary-foreground h-13 flex-[1.6] text-xs font-extrabold">
              ENVIAR
            </button>
          )}
          {[...fila].map((letra) => (
            <button key={letra} type="button" onClick={() => onTecla(letra)} className={cn(base, 'h-13 min-w-0 flex-1 text-base font-bold')}>
              {letra}
            </button>
          ))}
          {n === 2 && (
            <button type="button" onClick={() => onTecla('BORRAR')} aria-label="Deshacer el cambio" className={cn(base, 'flex h-13 flex-[1.6] items-center justify-center')}>
              <Delete className="size-5" aria-hidden />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

/** One player's path on a ladder, for the graph: their tries, and their score once they ended it. */
type CaminoEnGrafo = {
  readonly asiento: number
  readonly intentos: CaminoTerminado['intentos']
  readonly puntos: number | null
  /** Got to the goal; false for a walk the race closed on (or the one you are on). */
  readonly llego: boolean
}

/** «+1», «par · 1 pista», or «no llegó» («no llegaste», yours) for a walk that never got there. */
function resultadoDe({ intentos, puntos, llego }: CaminoEnGrafo, inicio: string, par: number, mio = false): string {
  const pistas = pistasDe(intentos)
  const no = mio ? 'no llegaste' : 'no llegó'
  if (!llego) return pistas === 0 ? no : `${no} · ${pistas} ${pistas === 1 ? 'pista' : 'pistas'}`
  return puntosYPistas(puntos ?? caminoDe(inicio, intentos).length - 1 - par, pistas)
}

/**
 * Every ladder you ended, in the list's order — with passing (Phase 134) not
 * the order they were ended in — with each player's path on it you may see.
 */
function escalerasTerminadas(vista: VistaCamino) {
  const yo = vista.propio?.asiento ?? 0
  return (vista.propio?.terminadas ?? [])
    .map((t, i) => ({ t, lugar: t.indice ?? i }))
    .sort((a, b) => a.lugar - b.lugar)
    .map(({ t, lugar }) => ({
      secreto: t.palabra,
      lugar,
      caminos: [
        { asiento: yo, intentos: t.intentos, puntos: t.puntos ?? null, llego: true },
        ...vista.rivales.flatMap((r) => {
          // By the ladder itself: with passing (Phase 134) each ends them in their own order.
          const suyo = r.palabras?.find((p) => p.palabra === t.palabra)
          return suyo ? [{ asiento: r.asiento, intentos: suyo.intentos, puntos: suyo.puntos ?? null, llego: true }] : []
        }),
      ] satisfies CaminoEnGrafo[],
    }))
}

/**
 * The graph mid-race: the ladder you are on — your walk so far, the goal
 * loose, no shortest path — or any you already ended, whole, with the
 * rivals who ended it too. A row of numbers picks which.
 */
function GrafosEnJuego({
  vista,
  nombres,
  lugar,
  lugarActual,
  onElegir,
  onCerrar,
}: {
  vista: VistaCamino
  nombres: ReadonlyMap<number, string>
  lugar: number
  lugarActual: number | null
  onElegir: (lugar: number) => void
  onCerrar: () => void
}) {
  const yo = vista.propio?.asiento ?? 0
  const nombre = (asiento: number) => (asiento === yo ? 'Tú' : (nombres.get(asiento) ?? '—'))
  // Kept while the view stands: the clock re-renders the board four times a second.
  const terminadas = useMemo(() => escalerasTerminadas(vista), [vista])
  const intentos = vista.propio?.intentos
  const caminoEnCurso = useMemo(() => [{ asiento: yo, intentos: intentos ?? [], puntos: null, llego: false }], [yo, intentos])
  const actual = vista.actual
  const opciones = [
    ...terminadas.map((e) => ({ lugar: e.lugar, enCurso: false })),
    ...(actual && lugarActual !== null ? [{ lugar: lugarActual, enCurso: true }] : []),
  ].sort((a, b) => a.lugar - b.lugar)
  const terminada = terminadas.find((e) => e.lugar === lugar)
  const enCurso = !terminada && lugar === lugarActual && actual
  if (!terminada && !enCurso) return null
  const arriba =
    opciones.length > 1 ? (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Qué escalera">
        {opciones.map((o) => (
          <button
            key={o.lugar}
            type="button"
            aria-pressed={o.lugar === lugar}
            onClick={() => onElegir(o.lugar)}
            className={cn(
              'flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs tabular-nums',
              o.lugar === lugar ? 'border-foreground/40 bg-accent font-semibold' : 'text-muted-foreground hover:bg-accent',
            )}
          >
            {o.lugar + 1}
            <span className="text-muted-foreground font-normal">{o.enCurso ? '· en curso' : '✓'}</span>
          </button>
        ))}
      </div>
    ) : null
  return terminada ? (
    <GrafoDeEscalera
      key={lugar}
      numero={lugar + 1}
      escalera={terminada.secreto}
      {...leerEscalera(terminada.secreto)}
      caminos={terminada.caminos}
      corto={vista.soluciones[terminada.secreto] ?? []}
      distancias={vista.distancias[terminada.secreto] ?? {}}
      yo={yo}
      nombre={nombre}
      onCerrar={onCerrar}
      arriba={arriba}
    />
  ) : (
    <GrafoDeEscalera
      key={lugar}
      numero={lugar + 1}
      inicio={actual!.inicio}
      meta={actual!.meta}
      par={actual!.par}
      caminos={caminoEnCurso}
      corto={[]}
      distancias={null}
      yo={yo}
      nombre={nombre}
      onCerrar={onCerrar}
      arriba={arriba}
    />
  )
}

/**
 * The finish table's ladders: every one you may see that anybody walked —
 * the ones you ended, and, once the race is closed, the ones rivals ended
 * that you never did and those the close caught half-walked (the owner,
 * 2026-12-07: stuck on the third, you still see Pedrito's path on it, the
 * others' and the shortest). In the list's order; you first on each.
 */
function escalerasDelFinal(vista: VistaCamino) {
  const yo = vista.propio?.asiento ?? 0
  const porSecreto = new Map<string, { secreto: string; lugar: number; caminos: CaminoEnGrafo[] }>()
  const poner = (secreto: string, lugar: number, camino: CaminoEnGrafo) => {
    const e = porSecreto.get(secreto) ?? { secreto, lugar, caminos: [] }
    if (!e.caminos.some((c) => c.asiento === camino.asiento)) e.caminos.push(camino)
    e.lugar = Math.min(e.lugar, lugar)
    porSecreto.set(secreto, e)
  }
  ;(vista.propio?.terminadas ?? []).forEach((t, i) =>
    poner(t.palabra, t.indice ?? i, { asiento: yo, intentos: t.intentos, puntos: t.puntos ?? null, llego: true }),
  )
  for (const r of vista.rivales) {
    ;(r.palabras ?? []).forEach((t, i) =>
      poner(t.palabra, t.indice ?? i, { asiento: r.asiento, intentos: t.intentos, puntos: t.puntos ?? null, llego: true }),
    )
  }
  for (const t of vista.sinTerminar) poner(t.secreto, t.indice, { asiento: t.asiento, intentos: t.intentos, puntos: null, llego: false })
  return [...porSecreto.values()]
    .sort((a, b) => a.lugar - b.lugar)
    .map((e) => ({
      ...e,
      // You first, then by seat.
      caminos: [...e.caminos].sort((a, b) => (a.asiento === yo ? -1 : b.asiento === yo ? 1 : a.asiento - b.asiento)),
    }))
}

/** Your race is over: the standings, then every ladder with the paths and the par path. */
function Final({
  vista,
  nombres,
  soyHost,
  terminada,
  onCerrar,
  onSalir,
}: {
  vista: VistaCamino
  nombres: ReadonlyMap<number, string>
  soyHost: boolean
  terminada: boolean
  onCerrar: () => void
  onSalir: () => void
}) {
  const yo = vista.propio?.asiento
  const nombre = (asiento: number) => (asiento === yo ? 'Tú' : (nombres.get(asiento) ?? '—'))
  const mio = vista.clasificacion.find((p) => p.asiento === yo)
  const faltan = vista.clasificacion.filter((p) => !p.termino && !p.retirado).length
  const conTiempo = vista.modo === 'tiempo'
  /** The ladder whose graph is open, by its place in the list. */
  // The phone's back closes it and leaves you on the finish table (components/capa.ts).
  const [grafo, abrirGrafo, cerrarGrafo] = useCapa<number>()
  // Kept while the view stands: the clock re-renders the board four times a second.
  const escaleras = useMemo(() => escalerasDelFinal(vista), [vista])
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-4">
      <header className="flex items-center justify-between">
        <button type="button" onClick={onSalir} className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <LogOut className="size-4" aria-hidden /> Salir
        </button>
        <span className="rotulo">Camino de palabras</span>
      </header>

      <section className="flex flex-col items-center gap-1 text-center">
        <p className="text-2xl font-semibold">
          {vista.clasificacion.length === 1
            ? '¡Llegaste!'
            : !terminada
              ? 'Llegaste'
              : mio?.lugar === 1
                ? '¡Ganaste!'
                : 'Se acabó'}
        </p>
        {mio && (
          <p className="text-muted-foreground text-sm">
            {conTiempo
              ? `${mio.acertadas} ${mio.acertadas === 1 ? 'camino' : 'caminos'}`
              : `${textoDePuntos(mio.puntos)} en total`}
            {mio.tiempo !== null && ` · ${formatoDeTiempo(mio.tiempo)}`}
          </p>
        )}
        {!terminada && faltan > 0 && (
          <p className="text-muted-foreground text-sm">{faltan === 1 ? 'Falta uno por llegar.' : `Faltan ${faltan} por llegar.`}</p>
        )}
      </section>

      {vista.clasificacion.length > 1 && (
        <ol className="flex flex-col">
          {vista.clasificacion.map((p) => (
            <li key={p.asiento} className={cn('flex items-center gap-3 border-t py-2 text-sm first:border-t-0', p.asiento === yo && 'font-semibold')}>
              <span className="text-muted-foreground w-5 tabular-nums">{p.lugar}°</span>
              <span className="flex-1 truncate">{nombre(p.asiento)}</span>
              <span className="tabular-nums">
                {p.retirado ? 'salió' : conTiempo ? `${p.acertadas} ✓` : p.termino ? textoDePuntos(p.puntos) : `${p.acertadas}/${vista.total}`}
              </span>
              <span className="text-muted-foreground w-14 text-right font-mono text-xs tabular-nums">
                {p.tiempo !== null ? formatoDeTiempo(p.tiempo) : '—'}
              </span>
            </li>
          ))}
        </ol>
      )}

      <section className="flex flex-col gap-4">
        {escaleras.map(({ secreto, caminos }, i) => {
          const { inicio, meta, par } = leerEscalera(secreto)
          const corto = vista.soluciones[secreto]
          return (
            <article key={secreto} className="flex flex-col gap-2 rounded-lg border p-3">
              <h3 className="flex items-baseline justify-between gap-2 text-sm">
                <span>
                  <span className="text-muted-foreground tabular-nums">{i + 1}.</span>{' '}
                  <span className="font-mono font-semibold">{inicio}</span> → <span className="font-mono font-semibold">{meta}</span>
                </span>
                <span className="text-muted-foreground text-xs">par {par}</span>
              </h3>
              {caminos.map((c) => {
                const camino = caminoDe(inicio, c.intentos)
                return (
                  <p key={c.asiento} className="flex flex-wrap items-baseline gap-x-1.5 text-xs">
                    <span className={cn('w-14 shrink-0 truncate', c.asiento === yo && 'font-semibold')}>{nombre(c.asiento)}</span>
                    <span className={cn('font-mono tracking-wide', !c.llego && 'text-muted-foreground')}>
                      {camino.join(' · ')}
                      {!c.llego && ' …'}
                    </span>
                    <span className="text-muted-foreground tabular-nums">({resultadoDe(c, inicio, par, c.asiento === yo)})</span>
                  </p>
                )
              })}
              {!caminos.some((c) => c.asiento === yo) && (
                <p className="text-muted-foreground flex items-baseline gap-x-1.5 text-xs">
                  <span className="w-14 shrink-0 font-semibold">Tú</span>
                  <span>no alcanzaste a jugarla</span>
                </p>
              )}
              {corto && (
                <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-1.5 border-t pt-2 text-xs">
                  <span className="w-14 shrink-0">El corto</span>
                  <span className="font-mono tracking-wide">{corto.join(' · ')}</span>
                </p>
              )}
              {vista.distancias[secreto] && (
                <button
                  type="button"
                  onClick={() => abrirGrafo(i)}
                  className="text-muted-foreground hover:text-foreground hover:bg-accent flex items-center gap-1.5 self-start rounded-md border px-2.5 py-1 text-xs"
                >
                  <Network className="size-3.5" aria-hidden /> Ver el grafo
                </button>
              )}
            </article>
          )
        })}
      </section>

      {grafo !== null && escaleras[grafo] && (
        <GrafoDeEscalera
          numero={grafo + 1}
          escalera={escaleras[grafo].secreto}
          {...leerEscalera(escaleras[grafo].secreto)}
          caminos={escaleras[grafo].caminos}
          corto={vista.soluciones[escaleras[grafo].secreto] ?? []}
          distancias={vista.distancias[escaleras[grafo].secreto] ?? {}}
          yo={yo!}
          nombre={nombre}
          onCerrar={cerrarGrafo}
        />
      )}

      {soyHost && !terminada && faltan > 0 && (
        <button type="button" onClick={onCerrar} className="border-input hover:bg-accent rounded-md border px-4 py-2.5 text-sm">
          Cerrar la carrera ahora
        </button>
      )}
    </main>
  )
}

/**
 * One ladder's graph, over the finish table (Phases 132–133): yours first,
 * and a chip for every player whose path on it you may see — they ended it,
 * and so did you — and one for the shortest path. Up to three players at
 * once, each in the colour they were given when chosen; a colour stays with
 * its player while they are shown.
 */
function GrafoDeEscalera({
  numero,
  inicio,
  meta,
  par,
  caminos,
  corto,
  distancias,
  yo,
  nombre,
  onCerrar,
  arriba,
  escalera,
}: {
  numero: number
  /** The ladder as the race stores it, for its search (Phase 144); none for the one you are on. */
  escalera?: string
  inicio: string
  meta: string
  par: number
  caminos: readonly CaminoEnGrafo[]
  corto: readonly string[]
  /** Null for the ladder you are still on: the goal stays loose and the shortest path hidden. */
  distancias: Readonly<Record<string, number>> | null
  yo: number
  nombre: (asiento: number) => string
  onCerrar: () => void
  /** Over the graph: which ladder, when there is a choice (the board, mid-race). */
  arriba?: ReactNode
}) {
  const enCurso = distancias === null
  /** Seat → colour slot, for the players shown. You first. */
  // You, if you walked it; else whoever comes first.
  const [colorDe, setColorDe] = useState<ReadonlyMap<number, number>>(
    () => new Map([[caminos.some((c) => c.asiento === yo) ? yo : (caminos[0]?.asiento ?? yo), 0]]),
  )
  const [verCorto, setVerCorto] = useState(true)
  const [verCallejones, setVerCallejones] = useState(true)
  const [forma, setForma] = useState<FormaDeGrafo>('filas')
  // The search (Phase 144): only on a ladder you ended — the server holds to the same rule.
  const pedirBusqueda = use(BuscarEnEscalera)
  const conBusqueda = !enCurso && pedirBusqueda !== null && escalera !== undefined
  const [verBusqueda, setVerBusqueda] = useState(false)
  const lleno = colorDe.size >= MAX_A_LA_VEZ
  const alternar = (asiento: number) =>
    setColorDe((antes) => {
      const despues = new Map(antes)
      if (despues.has(asiento)) despues.delete(asiento)
      else {
        if (despues.size >= MAX_A_LA_VEZ) return antes
        const libre = COLORES_DE_JUGADOR.findIndex((_, i) => ![...despues.values()].includes(i))
        despues.set(asiento, libre)
      }
      return despues
    })
  const andados = useMemo(
    () =>
      caminos
        .filter(({ asiento }) => colorDe.has(asiento))
        .map(({ asiento, intentos }) => ({
          asiento,
          nombre: nombre(asiento),
          intentos,
          color: COLORES_DE_JUGADOR[colorDe.get(asiento)!],
        })),
    // `nombre` is rebuilt on every render of the table; the names it gives are not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [caminos, colorDe],
  )
  const jugadoresEnBusqueda = useMemo(
    () =>
      andados.map((a) => ({
        nombre: a.nombre,
        color: a.color,
        palabras: a.intentos.map((i) => i.palabra).filter((p) => p !== PISTA),
        camino: caminoDe(inicio, a.intentos),
      })),
    [andados, inicio],
  )
  const varios = caminos.length > 1
  const conCorto = verCorto && !enCurso
  return (
    <VentanaDelGrafo
      titulo={
        <>
          <span className="text-muted-foreground tabular-nums">{numero}.</span> <span className="font-mono">{inicio}</span> →{' '}
          <span className="font-mono">{meta}</span> <span className="text-muted-foreground text-sm font-normal">· par {par}</span>
        </>
      }
      onCerrar={onCerrar}
    >
      {arriba}
      {conBusqueda && (
        <div className="flex rounded-lg border p-0.5 text-sm" role="tablist" aria-label="Qué ver">
          {([false, true] as const).map((b) => (
            <button
              key={String(b)}
              type="button"
              role="tab"
              aria-selected={verBusqueda === b}
              onClick={() => setVerBusqueda(b)}
              className={cn(
                'flex-1 rounded-md px-3 py-1.5 font-medium transition-colors',
                verBusqueda === b ? 'bg-accent text-foreground' : 'text-muted-foreground',
              )}
            >
              {b ? 'Ver la búsqueda' : 'Grafo'}
            </button>
          ))}
        </div>
      )}
      {verBusqueda && conBusqueda ? (
        <p className="text-muted-foreground text-xs">
          La búsqueda en anchura de {inicio} a {meta}: desde el inicio, todas las palabras a un paso, luego a dos, y
          así hasta dar con la meta. Los caminos elegidos abajo se ven encima, cada uno en su color.
        </p>
      ) : (
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-xs">
          {enCurso
            ? forma === 'filas'
              ? 'Vas en camino: cada fila es cuántos pasos hay desde el inicio, arriba. La meta queda suelta abajo; el camino más corto aparece cuando llegues.'
              : 'Vas en camino: todas las conexiones por igual. La meta queda suelta abajo; el camino más corto aparece cuando llegues.'
            : forma === 'filas'
              ? 'Cada fila es cuántos pasos faltan para la meta: el inicio arriba, la meta abajo.'
              : 'Todas las conexiones por igual; cada camino es su color. El inicio arriba, la meta abajo.'}{' '}
          Toca una palabra para ver más.
        </p>
        <div className="flex shrink-0 rounded-md border p-0.5 text-xs" role="group" aria-label="Cómo dibujarlo">
          {(['filas', 'red'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={forma === f}
              onClick={() => setForma(f)}
              className={cn('rounded px-2 py-0.5', forma === f ? 'bg-accent text-foreground' : 'text-muted-foreground')}
            >
              {f === 'filas' ? 'Filas' : 'Red'}
            </button>
          ))}
        </div>
      </div>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Qué caminos ver">
        {varios &&
          caminos.map((c) => {
            const { asiento } = c
            const activo = colorDe.has(asiento)
            const pasos = caminoDe(inicio, c.intentos).length - 1
            return (
              <button
                key={asiento}
                type="button"
                aria-pressed={activo}
                disabled={!activo && lleno}
                onClick={() => alternar(asiento)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-40',
                  activo ? 'border-foreground/40 bg-accent' : 'text-muted-foreground hover:bg-accent',
                )}
              >
                <span
                  className="size-2.5 rounded-full border"
                  style={activo ? { background: COLORES_DE_JUGADOR[colorDe.get(asiento)!], borderColor: 'transparent' } : undefined}
                  aria-hidden
                />
                {nombre(asiento)}
                <span className="text-muted-foreground tabular-nums">
                  {pasos} · {resultadoDe(c, inicio, par, asiento === yo)}
                </span>
              </button>
            )
          })}
        {!enCurso && !verBusqueda && (
        <button
          type="button"
          aria-pressed={verCorto}
          onClick={() => setVerCorto((v) => !v)}
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors',
            verCorto ? 'border-foreground/40 bg-accent' : 'text-muted-foreground hover:bg-accent',
          )}
        >
          <span className="h-1.5 w-3.5 rounded-full" style={{ background: verCorto ? VERDE_DEL_CORTO : undefined, opacity: 0.7 }} aria-hidden />
          El corto <span className="text-muted-foreground tabular-nums">{par}</span>
        </button>
        )}
        {!verBusqueda && (
        <button
          type="button"
          aria-pressed={verCallejones}
          onClick={() => setVerCallejones((v) => !v)}
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors',
            verCallejones ? 'border-foreground/40 bg-accent' : 'text-muted-foreground hover:bg-accent',
          )}
        >
          Callejones ✗
        </button>
        )}
      </div>
      {varios && lleno && (
        <p className="text-muted-foreground -mt-1 text-[11px]">
          Hasta {MAX_A_LA_VEZ} a la vez, para que los colores se distingan: quita uno para ver otro.
        </p>
      )}
      {verBusqueda && conBusqueda ? (
        <BusquedaDeEscalera escalera={escalera} meta={meta} jugadores={jugadoresEnBusqueda} pedir={pedirBusqueda} />
      ) : (
      <>
      <LeyendaDelGrafo
        tinta={varios ? undefined : COLORES_DE_JUGADOR[0]}
        deQuien={caminos[0] && caminos[0].asiento !== yo ? `El camino de ${nombre(caminos[0].asiento)}` : 'Tu camino'}
        conCallejones={verCallejones}
        conCorto={conCorto}
      />
      <GrafoDeCamino
        inicio={inicio}
        meta={meta}
        par={par}
        andados={andados}
        corto={enCurso ? [] : corto}
        distancias={distancias}
        verCorto={conCorto}
        verCallejones={verCallejones}
        forma={forma}
      />
      </>
      )}
    </VentanaDelGrafo>
  )
}

/**
 * «Camino a dos» (Phase 145): your word for the pair, while the other puts
 * theirs. Neither sees the other's until the ladder opens; a pair with no
 * path is said, and both put another.
 */
function PonerPalabra({
  vista,
  nombres,
  enviando,
  aviso,
  onPoner,
  onSalir,
}: {
  vista: VistaCamino
  nombres: ReadonlyMap<number, string>
  enviando: boolean
  aviso: string | null
  onPoner?: (palabra: string) => Promise<unknown>
  onSalir: () => void
}) {
  const [palabra, setPalabra] = useState('')
  const puestas = vista.puestas!
  const pareja = vista.pareja!
  const yo = vista.propio?.asiento
  const nombreDe = (asiento: number) => (asiento === yo ? 'tú' : (nombres.get(asiento) ?? '—'))
  const invitado = puestas.quien.find((q) => q.asiento !== pareja.anfitrion)?.asiento
  const otro = puestas.quien.find((q) => q.asiento !== yo)
  const largo = vista.largo
  const lista = palabra.length === largo
  const { sinCamino } = pareja
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="titulo text-4xl">Camino a dos</h1>
        <p className="text-muted-foreground text-sm text-balance">
          Cada uno escribe una palabra de {largo} letras, sin ver la del otro. El camino irá de la palabra de{' '}
          <b className="text-foreground">{nombreDe(pareja.anfitrion)}</b> a la de{' '}
          <b className="text-foreground">{invitado === undefined ? 'el invitado' : nombreDe(invitado)}</b>, si hay uno
          entre ellas.
        </p>
      </header>

      {sinCamino && (
        <p role="alert" className="aviso-juego rounded-xl border px-4 py-3 text-sm">
          {sinCamino.de === sinCamino.a ? (
            <>
              Pusieron la misma palabra, <b className="font-mono">{sinCamino.de}</b>. Escriban otra cada uno.
            </>
          ) : (
            <>
              No hay camino de <b className="font-mono">{sinCamino.de}</b> a <b className="font-mono">{sinCamino.a}</b>.
              Escriban otra palabra cada uno.
            </>
          )}
        </p>
      )}

      {puestas.mia === null ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!lista || enviando || !onPoner) return
            void onPoner(palabra).then(() => setPalabra(''))
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Tu palabra</span>
            <input
              value={palabra}
              onChange={(e) =>
                setPalabra(
                  [...e.target.value.toUpperCase()]
                    .map((l) => (l === 'Ñ' ? l : l.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
                    .filter((l) => /^[A-ZÑ]$/.test(l))
                    .slice(0, largo)
                    .join(''),
                )
              }
              autoFocus
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="bg-card rounded-lg border px-4 py-3 text-center font-mono text-2xl tracking-[0.3em] uppercase"
              aria-describedby="poner-aviso"
            />
          </label>
          <p id="poner-aviso" className="text-muted-foreground min-h-5 text-xs" aria-live="polite">
            {aviso ?? `${palabra.length} de ${largo} letras.`}
          </p>
          <button type="submit" className="boton" disabled={!lista || enviando || !onPoner}>
            {enviando ? 'Poniendo…' : 'Poner mi palabra'}
          </button>
        </form>
      ) : (
        <p className="text-sm">
          Tu palabra: <b className="font-mono text-base">{puestas.mia}</b>.{' '}
          {otro?.puso ? 'Ya están las dos…' : `Esperando la de ${otro ? nombreDe(otro.asiento) : 'tu rival'}…`}
        </p>
      )}

      <ul className="flex flex-wrap gap-2 text-sm">
        {puestas.quien.map((q) => (
          <li key={q.asiento} className="flex items-center gap-2 rounded-full border px-3 py-1">
            <Ficha asiento={q.asiento} nombre={nombres.get(q.asiento) ?? '—'} className="size-6 text-[10px]" />
            {q.asiento === yo ? 'Tú' : nombres.get(q.asiento)}
            <span className={q.puso ? 'text-emerald-500' : 'text-muted-foreground'}>{q.puso ? '✓ puso' : 'pensando'}</span>
          </li>
        ))}
      </ul>

      <button type="button" onClick={onSalir} className="text-muted-foreground hover:text-foreground mt-auto self-start text-sm underline-offset-2 hover:underline">
        Salir
      </button>
    </main>
  )
}
