'use client'

/**
 * Punto y Fama's race board (Phase 102): the guesses at the number in play
 * with their answers, the guess being written, a pad of 0–9, the clock, the
 * rivals as answers without digits — and, at the end, the shared finish
 * table (`components/carrera/`).
 *
 * Told in beats: a digit lands as it is typed; a guess goes up into the
 * list and its answer comes in mark by mark — puntos, then famas — the game's own order (Phase 109); a refused
 * guess shakes; a number got is said, then the next one opens.
 */

import Link from 'next/link'
import { CircleHelp, Delete, LogOut, Pencil, X } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CuentaAtras,
  Llegada,
  NUMERO,
  Rivales,
  TiraDePasar,
  formatoDeTiempo,
} from '@/components/carrera/comun'
import {
  type Escritura,
  borrar,
  completa,
  cursorDe,
  escribir,
  escrituraVacia,
  mover,
  palabraDe,
} from '@/components/palabras/escritura'
import type { IntentoPF, NumeroTerminado, Respuesta, VistaPuntoYFama } from '@/lib/engine/puntoyfama'
import { useCapa } from '@/components/capa'
import { cn } from '@/lib/utils'
import {
  AYUDA_DEL_LAPIZ,
  BotonDeNota,
  type Marcas as MarcasDeCifras,
  NotaAlLado,
  estiloDeMarca,
  nombreDeMarca,
  useApuntes,
  useNotaAbierta,
} from './apuntes'
import { ALTO_DE_TABLERO } from '@/components/carrera/comun'

// The board's height lives with the shared race widgets since Camino de
// palabras needs it too; re-exported for the duel.
export { ALTO_DE_TABLERO }

/** Each mark of an answer coming in. */
const MS_POR_MARCA = 140
/** How long a number got stays said before the next one opens. */
const MS_FIN_DE_NUMERO = 1_600

const FILAS_DEL_TECLADO = ['12345', '67890'] as const

export type PropsDeTableroPF = {
  vista: VistaPuntoYFama
  nombres: ReadonlyMap<number, string>
  soyHost: boolean
  enviando: boolean
  error: { texto: string; code: string; vez: number } | null
  ahora: () => number
  onEnviar: (numero: string) => Promise<unknown>
  /** «Cada uno pone uno» (Phase 114): your number for the others. */
  onPoner?: (numero: string) => Promise<unknown>
  /** Set the number in play aside, or go back to one (Phase 135). */
  onPasar?: (hacia?: number) => Promise<unknown>
  onCerrar: () => void
  onSalir: () => void
  /** The rules, opened over the board (Phase 106). */
  reglas?: ReactNode
  /** Where this player's marks and note are kept — the partida's code (Phase 110). */
  apuntes?: string
}

export function TableroPuntoYFama({
  vista,
  nombres,
  soyHost,
  enviando,
  error,
  ahora,
  onEnviar,
  onPoner,
  onPasar,
  onCerrar,
  onSalir,
  reglas,
  apuntes,
}: PropsDeTableroPF) {
  const digitos = vista.largo
  const propio = vista.propio
  const [escritura, setEscritura] = useState<Escritura>(() => escrituraVacia(digitos))
  const [sacudir, setSacudir] = useState(0)
  const [aviso, setAviso] = useState<string | null>(null)
  /** The guess just sent, its answer coming in. */
  const [llegando, setLlegando] = useState<number | null>(null)
  /** A number just got, held on screen for a moment. */
  const [cierre, setCierre] = useState<NumeroTerminado | null>(null)
  // The phone's back closes it, not the page (components/capa.ts).
  const [capaReglas, abrirReglas, cerrarReglas] = useCapa<true>()
  const verReglas = capaReglas !== null
  const nota = useNotaAbierta()
  const [lapiz, setLapiz] = useState(false)
  const [tic, setTic] = useState(() => ({ reloj: ahora(), local: Date.now() }))
  const reloj = tic.reloj
  const lista = useRef<HTMLOListElement>(null)
  // The number in play's own marks and note: the next number starts clean.
  // Marks and the note belong to a number: by its place in the list (with passing, not the count ended).
  const notas = useApuntes(apuntes && propio ? `${apuntes}:${vista.pasar ? propio.enJuego : propio.terminadas.length}` : null)
  const { marcar } = notas

  useEffect(() => {
    const id = setInterval(() => setTic({ reloj: ahora(), local: Date.now() }), 250)
    return () => clearInterval(id)
  }, [ahora])

  const avisoDelServidor = error && tic.local - error.vez < 1800 ? error.texto : null
  const sacudida = `${sacudir}-${error?.vez ?? 0}`
  const haySacudida = sacudir > 0 || error !== null

  // «Cada uno pone uno»: until every number is in, only yours to write.
  const puestas = vista.puestas
  const poniendo = puestas !== null && !puestas.abierta && !vista.cerrada
  const empezo = !poniendo && reloj >= vista.inicio
  const conTiempo = vista.modo === 'tiempo'
  const seAcaboElTiempo = vista.fin !== null && reloj >= vista.fin
  const termine =
    (propio?.terminoEn !== null && propio?.terminoEn !== undefined) || vista.cerrada || seAcaboElTiempo
  const ocupado = enviando || cierre !== null || verReglas
  const puedeEscribir = poniendo
    ? Boolean(propio) && puestas.mia === null && !enviando && !verReglas
    : Boolean(propio) && empezo && !termine && !ocupado

  // The guesses shown: the number just got while it is held, else the one in play.
  const intentos = useMemo<readonly IntentoPF[]>(
    () => (cierre ? cierre.intentos : (propio?.intentos ?? [])),
    [cierre, propio?.intentos],
  )
  const numeroEnJuego =
    vista.pasar && propio && !cierre && !termine
      ? propio.enJuego + 1
      : Math.max(1, Math.min((propio?.terminadas.length ?? 0) + (cierre || termine ? 0 : 1), vista.total))
  const resueltos = propio?.terminadas.filter((p) => p.acertada).length ?? 0
  const intentosPropios =
    (propio?.terminadas.reduce((suma, p) => suma + p.intentos.length, 0) ?? 0) +
    (propio?.intentos.length ?? 0) +
    // Those set aside count too (Phase 135).
    (propio?.apartadas.reduce((suma, p) => suma + p.intentos.length, 0) ?? 0)

  // The newest guess in view.
  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' })
  }, [intentos.length])

  const avisar = (texto: string) => {
    setSacudir((n) => n + 1)
    setAviso(texto)
    setTimeout(() => setAviso(null), 1400)
  }

  const enviar = useCallback(async () => {
    if (!puedeEscribir || !propio) return
    if (!completa(escritura)) return avisar('Faltan cifras.')
    if (repetidas(escritura.letras).size > 0) return avisar('Sin cifras repetidas.')
    if (poniendo) {
      const puesta = (await onPoner?.(palabraDe(escritura)).catch(() => null)) as
        | { ok: boolean }
        | null
        | undefined
      if (puesta?.ok) setEscritura(escrituraVacia(digitos))
      return
    }
    const fila = propio.intentos.length
    const antes = propio.terminadas.length
    const respuesta = (await onEnviar(palabraDe(escritura)).catch(() => null)) as
      | { ok: true; mesa: { vista: VistaPuntoYFama } }
      | { ok: false }
      | null
    if (!respuesta?.ok) return
    setEscritura(escrituraVacia(digitos))
    setLlegando(fila)
    setTimeout(() => setLlegando(null), (digitos + 1) * MS_POR_MARCA + 300)
    const despues = respuesta.mesa.vista.propio
    const terminado = despues && despues.terminadas.length > antes ? despues.terminadas[antes] : null
    if (terminado) {
      setCierre(terminado)
      setTimeout(() => setCierre(null), (digitos + 1) * MS_POR_MARCA + 300 + MS_FIN_DE_NUMERO)
    }
  }, [puedeEscribir, propio, escritura, digitos, onEnviar, onPoner, poniendo])

  const tecla = useCallback(
    (valor: string) => {
      if (!puedeEscribir) return
      if (lapiz && valor === 'ENVIAR' && !poniendo) return setLapiz(false)
      if (lapiz && !poniendo && /^\d$/.test(valor)) return marcar(valor)
      if (valor === 'ENVIAR') return void enviar()
      if (valor === 'BORRAR') return setEscritura(borrar)
      if (valor === 'IZQUIERDA') return setEscritura((e) => mover(e, e.cursor === null ? cursorDe(e) : e.cursor - 1))
      if (valor === 'DERECHA') return setEscritura((e) => mover(e, cursorDe(e) + 1))
      // A digit may be typed twice while writing; only sending it is refused (Phase 108).
      setEscritura((e) => escribir(e, valor))
    },
    [puedeEscribir, enviar, lapiz, marcar, poniendo],
  )

  const teclaRef = useRef(tecla)
  useEffect(() => {
    teclaRef.current = tecla
  }, [tecla])
  useEffect(() => {
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.metaKey || evento.ctrlKey || evento.altKey || enUnCampo(evento)) return
      if (evento.key === 'Enter') teclaRef.current('ENVIAR')
      else if (evento.key === 'Backspace') teclaRef.current('BORRAR')
      else if (evento.key === 'ArrowLeft') teclaRef.current('IZQUIERDA')
      else if (evento.key === 'ArrowRight') teclaRef.current('DERECHA')
      else if (/^\d$/.test(evento.key)) teclaRef.current(evento.key)
      else return
      evento.preventDefault()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [])

  const tiempo = poniendo
    ? 0
    : conTiempo
    ? Math.max(0, (vista.fin ?? reloj) - Math.max(reloj, vista.inicio))
    : propio
      ? propio.terminoEn !== null
        ? (propio.tiempo ?? 0)
        : Math.max(0, reloj - vista.inicio)
      : 0
  const quedaPoco = conTiempo && empezo && !termine && tiempo <= 30_000

  return (
    <main className={cn('mx-auto flex w-full max-w-lg flex-col gap-3 px-4 pt-1 pb-3', ALTO_DE_TABLERO)}>
      <header className="flex items-center justify-between gap-3">
        <span className="-ml-1 flex items-center gap-1">
          <button type="button" onClick={onSalir} aria-label="Salir de la carrera" className="text-muted-foreground hover:text-foreground p-1">
            <LogOut className="size-4" aria-hidden />
          </button>
          {reglas && (
            <button type="button" onClick={() => abrirReglas(true)} aria-label="Cómo se juega" className="text-muted-foreground hover:text-foreground p-1">
              <CircleHelp className="size-4" aria-hidden />
            </button>
          )}
          {apuntes && !termine && !poniendo && (
            <BotonDeNota abierta={nota.abierta} onCambiar={nota.cambiar} conNota={notas.nota.trim() !== ''} />
          )}
        </span>
        <div className="flex flex-col items-center leading-tight">
          <span className="text-muted-foreground text-xs tracking-widest uppercase">Número</span>
          <span className="text-lg font-semibold tabular-nums">
            {numeroEnJuego}
            {!conTiempo && <span className="text-muted-foreground">/{vista.total}</span>}
          </span>
        </div>
        <div className="flex flex-col items-end leading-tight">
          <span className={cn('font-mono text-lg tabular-nums', quedaPoco && 'text-red-600 dark:text-red-400')}>
            {formatoDeTiempo(tiempo)}
          </span>
          {conTiempo && (
            <span className="text-muted-foreground text-xs tabular-nums">
              {resueltos} {resueltos === 1 ? 'adivinado' : 'adivinados'}
            </span>
          )}
          <span className="text-muted-foreground text-xs tabular-nums">
            {intentosPropios} {intentosPropios === 1 ? 'intento' : 'intentos'}
          </span>
        </div>
      </header>

      {!poniendo && (
        <Rivales vista={vista} nombres={nombres} marcas={(rival) => <RespuestasDeRival respuestas={rival.colores} />} />
      )}

      {!poniendo && empezo && !termine && onPasar && (
        <TiraDePasar
          vista={vista}
          sustantivo={NUMERO}
          activo={puedeEscribir}
          onPasar={(hacia) => {
            setEscritura(escrituraVacia(digitos))
            void onPasar(hacia)
          }}
        />
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
        {!poniendo && !empezo && <CuentaAtras restan={vista.inicio - reloj} />}
        {poniendo ? (
          <PonerNumero
            digitos={digitos}
            mia={puestas.mia}
            escritura={escritura}
            conCursor={puedeEscribir}
            sacudida={haySacudida ? sacudida : null}
            onTocar={(i) => setEscritura((e) => mover(e, i))}
            quien={puestas.quien}
            yo={propio?.asiento ?? null}
            nombres={nombres}
            total={vista.total}
          />
        ) : termine && !cierre ? (
          <div className="overflow-y-auto">
            <Llegada
              vista={vista}
              nombres={nombres}
              soyHost={soyHost}
              terminada={vista.cerrada || seAcaboElTiempo}
              onCerrar={onCerrar}
              Mini={MiniNumeros}
              sustantivo={NUMERO}
              anchoDeColumna={Math.max(8, digitos * 1.5 + 3.5)}
              pie={
                <Link
                  href="/estadisticas?juego=puntoyfama"
                  className="text-muted-foreground hover:text-foreground w-fit self-center text-sm underline underline-offset-2"
                >
                  Tus estadísticas
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="flex min-h-0 flex-1 gap-2">
              <ol ref={lista} className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto py-1" aria-label="Tus intentos">
                {intentos.length === 0 && (
                  <li className="text-muted-foreground m-auto max-w-64 text-center text-sm">
                    Adivina el número de {digitos} cifras, sin cifras repetidas.
                    <Leyenda className="mt-3" />
                  </li>
                )}
                {intentos.map((intento, i) => (
                  <FilaDeIntento key={i} intento={intento} numero={i + 1} llegando={i === llegando} />
                ))}
              </ol>
              {apuntes && nota.abierta && !cierre && <NotaAlLado nota={notas.nota} onEscribir={notas.escribirNota} angosta={digitos >= 6} />}
            </div>
            <FilaEscrita
              digitos={digitos}
              escritura={cierre ? null : escritura}
              conCursor={puedeEscribir}
              sacudida={haySacudida ? sacudida : null}
              onTocar={(i) => setEscritura((e) => mover(e, i))}
            />
          </>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-center">
          {(aviso ?? avisoDelServidor) && (
            <span className="bg-foreground text-background rounded-md px-3 py-1.5 text-sm font-medium shadow">
              {aviso ?? avisoDelServidor}
            </span>
          )}
          {cierre && llegando === null && (
            <span className="animate-in fade-in zoom-in-95 bg-foreground text-background rounded-md px-3 py-1.5 text-sm font-semibold shadow">
              ¡Era {cierre.palabra}! · {cierre.intentos.length} {cierre.intentos.length === 1 ? 'intento' : 'intentos'}
            </span>
          )}
        </div>
      </div>

      {(poniendo ? puestas.mia === null : !termine) && (
        <TecladoNumerico
          activo={puedeEscribir}
          onTecla={tecla}
          marcas={apuntes && !poniendo ? notas.marcas : undefined}
          lapiz={lapiz && !poniendo}
          onLapiz={apuntes && !poniendo ? () => setLapiz((l) => !l) : undefined}
        />
      )}

      {verReglas && reglas && <HojaDeReglas reglas={reglas} onCerrar={() => cerrarReglas()} />}
    </main>
  )
}

/** The digits written more than once, by position — what keeps a guess from being sent. */
export function repetidas(letras: readonly (string | null)[]): ReadonlySet<number> {
  const posiciones = new Set<number>()
  letras.forEach((letra, i) => {
    if (letra !== null && letras.some((otra, j) => j !== i && otra === letra)) posiciones.add(i)
  })
  return posiciones
}

/** What the colours mean, for whoever is unsure (Phase 107). */
export function Leyenda({ className }: { className?: string }) {
  return (
    <span className={cn('flex flex-col items-start gap-1.5 text-left text-sm', className)}>
      <span className="flex items-center gap-2">
        <Marcas respuesta={{ famas: 0, puntos: 1 }} />
        <span>
          <b>Punto</b>: la cifra está, en otro lugar.
        </span>
      </span>
      <span className="flex items-center gap-2">
        <Marcas respuesta={{ famas: 1, puntos: 0 }} />
        <span>
          <b>Fama</b>: la cifra está y en su lugar.
        </span>
      </span>
    </span>
  )
}

/** The ⓘ's sheet over a board: the legend first, then the whole of «Cómo se juega». */
export function HojaDeReglas({ reglas, onCerrar }: { reglas: ReactNode; onCerrar: () => void }) {
  return (
    <div className="bg-background animate-in fade-in fixed inset-0 z-50 overflow-y-auto">
      <div className="mx-auto flex max-w-md flex-col gap-6 px-6 py-8">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold tracking-tight">Cómo se juega</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar las reglas" className="hover:bg-accent -mr-2 rounded-md p-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="bg-card rounded-lg border p-4">
          <h3 className="text-muted-foreground mb-2 text-xs font-medium tracking-widest uppercase">Las marcas</h3>
          <Leyenda />
        </div>
        {reglas}
        <button type="button" onClick={onCerrar} className="bg-primary text-primary-foreground rounded-md px-4 py-3 text-sm font-medium">
          Volver
        </button>
      </div>
    </div>
  )
}

/** An answer as marks: an amber dot per punto, then a green one per fama; «nada» for none. */
export function Marcas({
  respuesta,
  llegando = false,
  chico = false,
  apiladas = false,
}: {
  respuesta: Respuesta
  llegando?: boolean
  chico?: boolean
  /** In two short rows, for a long number's row beside the note (Phase 111). */
  apiladas?: boolean
}) {
  if (respuesta.famas === 0 && respuesta.puntos === 0) {
    return <span className={cn('text-muted-foreground', chico ? 'text-[10px]' : 'text-xs')}>nada</span>
  }
  const marcas = [
    ...Array.from({ length: respuesta.puntos }, () => 'punto' as const),
    ...Array.from({ length: respuesta.famas }, () => 'fama' as const),
  ]
  return (
    <span
      className={cn(apiladas ? 'grid grid-flow-col grid-rows-2 gap-0.5' : 'flex items-center gap-1')}
      aria-label={`${respuesta.puntos} puntos, ${respuesta.famas} famas`}>
      {marcas.map((tipo, i) => (
        <span
          key={i}
          className={cn(
            'rounded-full',
            chico ? 'size-2' : apiladas ? 'size-2.5' : 'size-3',
            tipo === 'fama' ? 'bg-[oklch(0.6_0.12_148)]' : 'bg-[oklch(0.72_0.13_88)]',
            llegando && 'palabras-cae',
          )}
          style={llegando ? { animationDelay: `${(i + 1) * MS_POR_MARCA}ms`, animationFillMode: 'both' } : undefined}
        />
      ))}
    </span>
  )
}

export function FilaDeIntento({ intento, numero, llegando }: { intento: IntentoPF; numero: number; llegando: boolean }) {
  return (
    <li className={cn('flex shrink-0 items-center gap-2 rounded-md px-1', llegando && 'animate-in fade-in slide-in-from-bottom-2')}>
      <span className="text-muted-foreground w-5 shrink-0 text-right text-xs tabular-nums">{numero}</span>
      <span className="flex shrink-0 gap-0.5">
        {[...intento.palabra].map((cifra, i) => (
          <span
            key={i}
            className={cn(
              'bg-muted flex items-center justify-center rounded font-mono font-bold',
              // Six digits are narrower, so the note still fits beside them.
              intento.palabra.length >= 6 ? 'size-6 text-sm' : 'size-7 text-base',
            )}
          >
            {cifra}
          </span>
        ))}
      </span>
      <Marcas respuesta={intento} llegando={llegando} apiladas={intento.palabra.length >= 5} />
    </li>
  )
}

/** The guess being written: one slot per digit, touchable, as Palabras' row. */
export function FilaEscrita({
  digitos,
  escritura,
  conCursor,
  sacudida,
  onTocar,
}: {
  digitos: number
  escritura: Escritura | null
  conCursor: boolean
  sacudida: string | null
  onTocar: (indice: number) => void
}) {
  const repetida = escritura ? repetidas(escritura.letras) : new Set<number>()
  return (
    <div key={sacudida ?? 'quieta'} className={cn('flex justify-center gap-2 py-2', sacudida && 'palabras-sacudir')}>
      {Array.from({ length: digitos }, (_, i) => {
        const cifra = escritura?.letras[i] ?? undefined
        const enCursor = conCursor && escritura?.cursor === i
        const seRepite = repetida.has(i)
        return (
          <button
            key={i}
            type="button"
            onClick={() => onTocar(i)}
            aria-label={`Cifra ${i + 1}${cifra ? `, ${cifra}` : ', vacía'}${seRepite ? ', repetida' : ''}`}
            className={cn(
              'flex size-14 items-center justify-center rounded-md border-2 font-mono text-3xl font-bold',
              cifra ? 'border-muted-foreground/60 palabras-cae' : 'border-border',
              enCursor && 'border-foreground ring-foreground/25 ring-2',
              seRepite && 'border-red-600 text-red-600 dark:border-red-400 dark:text-red-400',
            )}
          >
            {cifra}
          </button>
        )
      })}
    </div>
  )
}

/**
 * The pad of 0–9. With `marcas`, each key wears its mark (Phase 110), and a
 * pencil beside ENVIAR turns the pad from writing to marking.
 */
export function TecladoNumerico({
  activo,
  onTecla,
  marcas,
  lapiz = false,
  onLapiz,
}: {
  activo: boolean
  onTecla: (valor: string) => void
  marcas?: MarcasDeCifras
  lapiz?: boolean
  onLapiz?: () => void
}) {
  const tecla = 'bg-[oklch(0.45_0_0)] text-white hover:bg-[oklch(0.5_0_0)]'
  return (
    <div className={cn('flex flex-col gap-1.5 transition-opacity', !activo && 'opacity-60')}>
      {lapiz && <p className="text-muted-foreground animate-in fade-in text-center text-xs">{AYUDA_DEL_LAPIZ}</p>}
      <div className={cn('flex flex-col gap-1.5 rounded-lg', lapiz && 'ring-[oklch(0.52_0.15_255)] ring-2 ring-offset-4 ring-offset-background')}>
        {FILAS_DEL_TECLADO.map((fila) => (
          <div key={fila} className="flex gap-1.5">
            {[...fila].map((cifra) => {
              const marca = marcas?.[cifra]
              return (
                <button
                  key={cifra}
                  type="button"
                  onClick={() => onTecla(cifra)}
                  aria-label={`${cifra}${nombreDeMarca(marca)}`}
                  className={cn('h-13 flex-1 rounded-md font-mono text-xl font-bold transition-colors', estiloDeMarca(marca) ?? tecla)}
                >
                  {cifra}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => onTecla('BORRAR')} aria-label="Borrar" className={cn('flex h-13 flex-1 items-center justify-center rounded-md', tecla)}>
          <Delete className="size-5" aria-hidden />
        </button>
        {onLapiz && (
          <button
            type="button"
            onClick={onLapiz}
            aria-label={lapiz ? 'Dejar de marcar' : 'Marcar cifras'}
            aria-pressed={lapiz}
            className={cn(
              'flex h-13 flex-1 items-center justify-center rounded-md',
              lapiz ? 'bg-[oklch(0.52_0.15_255)] text-white' : tecla,
            )}
          >
            <Pencil className="size-5" aria-hidden />
          </button>
        )}
        <button type="button" onClick={() => onTecla('ENVIAR')} className="bg-primary text-primary-foreground h-13 flex-[2] rounded-md text-sm font-bold">
          {lapiz ? 'LISTO' : 'ENVIAR'}
        </button>
      </div>
    </div>
  )
}

/** Whether a key press belongs to a field being written in (the note), not to the board. */
export function enUnCampo(evento: KeyboardEvent): boolean {
  return evento.target instanceof HTMLElement && evento.target.closest('textarea, input, [contenteditable]') !== null
}

/** A rival's answers on the number they are on — the last few, marks only. */
function RespuestasDeRival({ respuestas }: { respuestas: readonly Respuesta[] }) {
  const ultimas = respuestas.slice(-3)
  return (
    <span className="flex min-w-14 flex-col gap-0.5" aria-hidden>
      {ultimas.length === 0 ? (
        <span className="text-muted-foreground text-[10px]">—</span>
      ) : (
        ultimas.map((r, i) => <Marcas key={i} respuesta={r} chico />)
      )}
    </span>
  )
}

/** A number's guesses, small, for the finish table: digits and marks. */
function MiniNumeros({ intentos }: { intentos: readonly IntentoPF[] }) {
  return (
    <div className="animate-in fade-in flex flex-col items-center gap-0.5">
      {intentos.map((intento, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="font-mono text-xs tracking-wider">{intento.palabra}</span>
          <Marcas respuesta={intento} chico />
        </div>
      ))}
    </div>
  )
}

/**
 * «Cada uno pone uno» (Phase 114): your number for the others, written on
 * the race's slots; once sent it stays there, and below it who is still
 * writing theirs. No number but yours is on this screen.
 */
function PonerNumero({
  digitos,
  mia,
  escritura,
  conCursor,
  sacudida,
  onTocar,
  quien,
  yo,
  nombres,
  total,
}: {
  digitos: number
  mia: string | null
  escritura: Escritura
  conCursor: boolean
  sacudida: string | null
  onTocar: (indice: number) => void
  quien: readonly { asiento: number; puso: boolean }[]
  yo: number | null
  nombres: ReadonlyMap<number, string>
  total: number
}) {
  const faltan = quien.filter((q) => !q.puso && q.asiento !== yo)
  const nombresQueFaltan = faltan.map((q) => nombres.get(q.asiento) ?? '—')
  return (
    <div className="m-auto flex w-full flex-col items-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">
          {mia ? 'Tu número para los demás' : 'Escribe un número para los demás'}
        </h2>
        <p className="text-muted-foreground text-sm">
          {mia
            ? `Ellos lo adivinan; tú adivinas ${total === 1 ? 'el del otro' : `los ${total} de los otros`}.`
            : `De ${digitos} cifras, sin repetir. Nadie lo ve hasta el final.`}
        </p>
      </div>
      {mia ? (
        <div className="flex justify-center gap-2 py-2">
          {[...mia].map((cifra, i) => (
            <span
              key={i}
              className="bg-foreground text-background palabras-cae flex size-14 items-center justify-center rounded-md font-mono text-3xl font-bold"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              {cifra}
            </span>
          ))}
        </div>
      ) : (
        <FilaEscrita
          digitos={digitos}
          escritura={escritura}
          conCursor={conCursor}
          sacudida={sacudida}
          onTocar={onTocar}
        />
      )}
      <ul className="flex flex-wrap justify-center gap-2">
        {quien.map((q) => (
          <li
            key={q.asiento}
            className={cn(
              'rounded-full border px-3 py-1 text-xs',
              q.puso ? 'border-emerald-600/40 text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground',
            )}
          >
            {q.asiento === yo ? 'Tú' : (nombres.get(q.asiento) ?? '—')} {q.puso ? '✓' : '…'}
          </li>
        ))}
      </ul>
      {mia && faltan.length > 0 && (
        <p className="text-muted-foreground animate-pulse text-sm">
          Esperando a{' '}
          {nombresQueFaltan.length <= 1
            ? nombresQueFaltan.join('')
            : `${nombresQueFaltan.slice(0, -1).join(', ')} y ${nombresQueFaltan[nombresQueFaltan.length - 1]}`}
          …
        </p>
      )}
    </div>
  )
}
