'use client'

/**
 * The Palabras board (Phase 85): the grid of the word in play, the keyboard
 * with Ñ, the clock, and the rivals as coloured squares.
 *
 * Told in beats, in the table's animation language: a letter lands as it is
 * typed; a try turns over one tile at a time and only then shows its colours;
 * a refused try shakes; a solved row jumps; a missed word is revealed; then
 * the next board comes in.
 *
 * It holds no answer and could not: everything it draws comes from this
 * player's view, which the server built.
 */

import { sonar } from '@/lib/sonido'
import { InterruptorDeSonido } from '@/components/sonido'
import { Hoja } from '@/components/hoja'
import { enUnCampo } from '@/lib/teclas'
import { VIBRA_NO, VIBRA_SI, vibrar } from '@/lib/vibrar'
import { CircleHelp, Delete, LogOut, Table2, X } from 'lucide-react'
import Link from 'next/link'
import { TablaDeLlegada } from '@/components/carrera/tabla'
import { Estrella } from '@/components/interes'
import { ComoSeJuegaPalabras } from './reglas'
import {
  ALTO_DE_TABLERO,
  CuentaAtras,
  Hud,
  Llegada,
  Progreso,
  Reloj,
  formatoDeTiempo as formatoDelReloj,
  PALABRA,
  Rivales,
  TiraDePasar,
  Vidas,
  formatoDeTiempo,
} from '@/components/carrera/comun'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  Color,
  Intento,
  PalabraTerminada,
  VistaPalabras,
} from '@/lib/engine/palabras'
import {
  INTENTOS_POR_PALABRA,
} from '@/lib/engine/palabras/opciones'
import { useCapa } from '@/components/capa'
import { cn } from '@/lib/utils'
import {
  type Escritura,
  borrar,
  completa,
  escribir,
  escrituraVacia,
  cursorDe,
  mover,
  palabraDe,
} from './escritura'

/** One tile turning over. */
const MS_POR_FICHA = 260
/** How long an ended word stays on screen before the next one comes in. */
const MS_FIN_DE_PALABRA = 1_700

const FILAS_DE_TECLADO = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'] as const

const FONDO: Record<Color, string> = {
  verde: 'bg-[oklch(0.6_0.12_148)] border-[oklch(0.6_0.12_148)] text-white',
  amarillo: 'bg-[oklch(0.72_0.13_88)] border-[oklch(0.72_0.13_88)] text-white',
  gris: 'bg-[oklch(0.45_0_0)] border-[oklch(0.45_0_0)] text-white',
}
const VALOR: Record<Color, string> = {
  verde: 'oklch(0.6 0.12 148)',
  amarillo: 'oklch(0.72 0.13 88)',
  gris: 'oklch(0.45 0 0)',
}
const RANGO: Record<Color, number> = { gris: 0, amarillo: 1, verde: 2 }

/** What a colour says, aloud (Phase 153): a screen reader hears the marks, not the paint. */
const DICHO: Record<Color, string> = {
  verde: 'en su lugar',
  amarillo: 'en otro lugar',
  gris: 'no está',
}

/** A scored try, read aloud: «PERRO: P en su lugar, E no está, …». */
export function intentoDicho(palabra: string, colores: readonly Color[]): string {
  return `${palabra}: ${[...palabra].map((letra, i) => `${letra} ${DICHO[colores[i]]}`).join(', ')}`
}

/**
 * The keyboard's own colours (the owner, 2026-11-15): a key not tried yet is
 * grey, a letter tried and not in the word goes black — in both themes.
 */
const TECLA_SIN_USAR = 'bg-[var(--tecla)] text-white'
const TECLA: Record<Color, string> = {
  verde: FONDO.verde,
  amarillo: FONDO.amarillo,
  gris: 'bg-[oklch(0.22_0_0)] text-white',
}

export type PropsDeTablero = {
  vista: VistaPalabras
  nombres: ReadonlyMap<number, string>
  soyHost: boolean
  enviando: boolean
  error: { texto: string; code: string; vez: number } | null
  /** The server's clock. */
  ahora: () => number
  onEnviar: (palabra: string) => Promise<unknown>
  /** «Cada uno pone una» (Phase 113): your word for the others. */
  onPoner?: (palabra: string) => Promise<unknown>
  /** Set the word in play aside, or go back to one (Phase 135). */
  onPasar?: (hacia?: number) => Promise<unknown>
  onCerrar: () => void
  onSalir: () => void
}

export function TableroPalabras({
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
}: PropsDeTablero) {
  const { largo, total } = vista
  const propio = vista.propio
  const [escritura, setEscritura] = useState<Escritura>(() => escrituraVacia(vista.largo))
  const [sacudir, setSacudir] = useState(0)
  const [aviso, setAviso] = useState<string | null>(null)
  /** The row this phone just sent, turning over. */
  const [volteando, setVolteando] = useState<number | null>(null)
  /** A word that just ended, held on screen for a moment. */
  const [cierre, setCierre] = useState<PalabraTerminada | null>(null)
  const [tic, setTic] = useState(() => ({ reloj: ahora(), local: Date.now() }))
  const reloj = tic.reloj

  useEffect(() => {
    const id = setInterval(() => setTic({ reloj: ahora(), local: Date.now() }), 250)
    return () => clearInterval(id)
  }, [ahora])

  // A refusal from the server shakes the row and says why, briefly.
  const avisoDelServidor = error && tic.local - error.vez < 1800 ? error.texto : null
  const sacudida = `${sacudir}-${error?.vez ?? 0}`
  const haySacudida = sacudir > 0 || error !== null
  useEffect(() => {
    if (!haySacudida) return
    vibrar(VIBRA_NO)
    sonar('error')
  }, [sacudida, haySacudida])

  // «Cada uno pone una»: until every word is in, there is no race to show —
  // only your word to write, and who is still writing theirs.
  const puestas = vista.puestas
  const poniendo = puestas !== null && !puestas.abierta && !vista.cerrada
  const empezo = !poniendo && reloj >= vista.inicio
  const conTiempo = vista.modo === 'tiempo'
  // Against the clock the board stops the instant the time is up, on the
  // server's clock, without waiting for the next read to say so.
  const seAcaboElTiempo = vista.fin !== null && reloj >= vista.fin
  const termine =
    (propio?.terminoEn !== null && propio?.terminoEn !== undefined) ||
    vista.cerrada ||
    seAcaboElTiempo
  // The phone's back closes it, not the page (components/capa.ts).
  const [capaReglas, abrirReglas, cerrarReglas] = useCapa<true>()
  const verReglas = capaReglas !== null
  /** The finish table, opened mid-race (Phase 120). */
  // The phone's back closes it, not the page (components/capa.ts).
  const [capaTabla, abrirTabla, cerrarTabla] = useCapa<true>()
  const verTabla = capaTabla !== null
  const ocupado = enviando || volteando !== null || cierre !== null || verReglas || verTabla
  const puedeEscribir = poniendo
    ? Boolean(propio) && puestas.mia === null && !enviando && !verReglas
    : Boolean(propio) && empezo && !termine && !vista.cerrada && !ocupado

  // What the grid shows: the word just ended while it is held, else the word in play.
  const intentos = useMemo<readonly Intento[]>(
    () => (cierre ? cierre.intentos : (propio?.intentos ?? [])),
    [cierre, propio?.intentos],
  )
  // A word in play counts; once this player is done there is no next one.
  const numeroDePalabra =
    vista.pasar && propio && !cierre && !termine
      ? propio.enJuego + 1
      : Math.max(1, Math.min((propio?.terminadas.length ?? 0) + (cierre || termine ? 0 : 1), total))
  const resueltas = propio?.terminadas.filter((p) => p.acertada).length ?? 0
  // Every try so far, all words added up (Phase 97) — the chained ones too.
  const intentosPropios =
    (propio?.terminadas.reduce((suma, p) => suma + p.intentos.length, 0) ?? 0) +
    (propio?.intentos.length ?? 0) +
    // Those set aside count too (Phase 135).
    (propio?.apartadas.reduce((suma, p) => suma + p.intentos.length, 0) ?? 0)

  // The keyboard knows, per letter, the best colour earned on this word.
  const colorDeTecla = useMemo(() => {
    const mapa = new Map<string, Color>()
    const hasta = volteando !== null ? volteando : intentos.length
    for (const intento of intentos.slice(0, hasta)) {
      ;[...intento.palabra].forEach((letra, i) => {
        const color = intento.colores[i]
        const antes = mapa.get(letra)
        if (!antes || RANGO[color] > RANGO[antes]) mapa.set(letra, color)
      })
    }
    return mapa
  }, [intentos, volteando])

  const enviar = useCallback(async () => {
    if (!puedeEscribir || !propio) return
    if (!completa(escritura)) {
      setSacudir((n) => n + 1)
      setAviso('Faltan letras.')
      setTimeout(() => setAviso(null), 1400)
      return
    }
    if (poniendo) {
      const puesta = (await onPoner?.(palabraDe(escritura)).catch(() => null)) as
        | { ok: boolean }
        | null
        | undefined
      if (puesta?.ok) setEscritura(escrituraVacia(largo))
      return
    }
    const fila = propio.intentos.length
    const antes = propio.terminadas.length
    const respuesta = (await onEnviar(palabraDe(escritura)).catch(() => null)) as
      | { ok: true; mesa: { vista: VistaPalabras } }
      | { ok: false }
      | null
    if (!respuesta?.ok) return
    setEscritura(escrituraVacia(largo))
    const despues = respuesta.mesa.vista.propio
    const terminada =
      despues && despues.terminadas.length > antes ? despues.terminadas[antes] : null
    if (terminada) setCierre(terminada)
    if (terminada?.acertada) setTimeout(() => vibrar(VIBRA_SI), largo * MS_POR_FICHA)
    // Each tile knocks as it turns, by its mark; then right or wrong (Phase 151).
    const colores = (terminada ? terminada.intentos.at(-1) : despues?.intentos[fila])?.colores
    colores?.forEach((color, i) => sonar('ficha', { en: i * MS_POR_FICHA + MS_POR_FICHA / 2, tono: RANGO[color] }))
    if (terminada) sonar(terminada.acertada ? 'acierto' : 'fallo', { en: largo * MS_POR_FICHA + 150 })
    setVolteando(fila)
    setTimeout(() => setVolteando(null), largo * MS_POR_FICHA + 350)
    if (terminada) {
      // Chained (Phase 96): the next word comes in with the last one already
      // in its first row — turned over in front of you, not found there.
      const encadena = despues?.intentos[0]?.encadenado === true
      setTimeout(() => {
        setCierre(null)
        if (encadena) {
          setVolteando(0)
          setTimeout(() => setVolteando(null), largo * MS_POR_FICHA + 350)
        }
      }, largo * MS_POR_FICHA + 350 + MS_FIN_DE_PALABRA)
    }
  }, [puedeEscribir, propio, escritura, largo, onEnviar, onPoner, poniendo])

  const tecla = useCallback(
    (valor: string) => {
      if (!puedeEscribir) return
      if (valor === 'ENVIAR') return void enviar()
      sonar('tecla')
      if (valor === 'BORRAR') return setEscritura(borrar)
      if (valor === 'IZQUIERDA') return setEscritura((e) => mover(e, e.cursor === null ? cursorDe(e) : e.cursor - 1))
      if (valor === 'DERECHA') return setEscritura((e) => mover(e, cursorDe(e) + 1))
      setEscritura((e) => escribir(e, valor))
    },
    [puedeEscribir, enviar],
  )

  // A computer's keyboard too.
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
      else {
        const letra = evento.key
          .toUpperCase()
          .normalize('NFD')
          .replace(/Ñ/g, 'Ñ')
          .replace(/[̀-ͯ]/g, '')
        if (/^[A-ZÑ]$/.test(letra)) teclaRef.current(letra)
        else return
      }
      evento.preventDefault()
    }
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [])

  const fallos = propio?.terminadas.filter((p) => !p.acertada).length ?? 0
  // n words: the time so far with penalties. Against the clock: what is left.
  const tiempoPropio = poniendo
    ? 0
    : conTiempo
    ? Math.max(0, (vista.fin ?? reloj) - Math.max(reloj, vista.inicio))
    : propio
      ? propio.terminoEn !== null
        ? (propio.tiempo ?? 0)
        : Math.max(0, reloj - vista.inicio) + fallos * vista.msCastigo
      : 0
  const quedaPoco = conTiempo && empezo && !termine && tiempoPropio <= 30_000

  return (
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
            {!poniendo && empezo && !termine && (
              <button
                type="button"
                onClick={() => abrirTabla(true)}
                aria-label="Ver la tabla"
                title="La tabla: tus palabras, y cómo les fue a los demás en las que ya terminaste"
                className="boton-hud"
              >
                <Table2 className="size-[18px]" aria-hidden />
              </button>
            )}
          </>
        }
        centro={
          <>
            <Progreso
              rotulo="Palabra"
              n={numeroDePalabra}
              total={conTiempo ? null : total}
              hechas={propio?.terminadas.length}
            />
            {vista.vidasIniciales !== null && propio && (
              <Vidas quedan={propio.vidas ?? 0} de={vista.vidasIniciales} />
            )}
          </>
        }
        derecha={
          <>
            <Reloj ms={tiempoPropio} poco={quedaPoco} />
            <span className="text-muted-foreground pr-1 text-[11px] tabular-nums">
              {conTiempo
                ? `${resueltas} ${resueltas === 1 ? 'resuelta' : 'resueltas'}`
                : fallos > 0
                  ? <span className="text-destructive">+{formatoDeTiempo(fallos * vista.msCastigo)} de castigo</span>
                  : `${intentosPropios} ${intentosPropios === 1 ? 'intento' : 'intentos'}`}
            </span>
          </>
        }
      />

      {!poniendo && (
        <Rivales vista={vista} nombres={nombres} marcas={(rival) => <MarcasDeRival colores={rival.colores} largo={largo} />} />
      )}

      {!poniendo && empezo && !termine && onPasar && (
        <TiraDePasar
          vista={vista}
          sustantivo={PALABRA}
          activo={!ocupado}
          onPasar={(hacia) => {
            setEscritura(escrituraVacia(largo))
            void onPasar(hacia)
          }}
        />
      )}

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
        {!poniendo && !empezo && <CuentaAtras restan={vista.inicio - reloj} />}
        {poniendo ? (
          <PonerPalabra
            largo={largo}
            mia={puestas.mia}
            escritura={escritura}
            conCursor={puedeEscribir}
            onTocar={(i) => setEscritura((e) => mover(e, i))}
            sacudida={haySacudida ? sacudida : null}
            quien={puestas.quien}
            yo={propio?.asiento ?? null}
            nombres={nombres}
            total={total}
          />
        ) : termine && !cierre && volteando === null ? (
          <Llegada
            vista={vista}
            nombres={nombres}
            soyHost={soyHost}
            terminada={vista.cerrada || seAcaboElTiempo}
            onCerrar={onCerrar}
            Mini={MiniGrilla}
            sustantivo={PALABRA}
            Marca={Estrella}
            pie={
              <Link href="/estadisticas?juego=palabras" className="text-muted-foreground hover:text-foreground w-fit self-center text-sm underline underline-offset-2">
                Tus estadísticas
              </Link>
            }
          />
        ) : (
          <Grilla
            largo={largo}
            intentos={intentos}
            escritura={cierre ? null : escritura}
            conCursor={puedeEscribir}
            onTocar={(i) => setEscritura((e) => mover(e, i))}
            volteando={volteando}
            sacudida={haySacudida ? sacudida : null}
            cierre={cierre}
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-center">
          {(aviso ?? avisoDelServidor) && (
            <span className="aviso-juego bg-foreground text-background">
              {aviso ?? avisoDelServidor}
            </span>
          )}
          {cierre && volteando === null && (
            <span
              className={cn(
                'aviso-juego',
                cierre.acertada ? 'bg-primary text-primary-foreground' : 'bg-rojo-naipe text-white',
              )}
            >
              {cierre.acertada
                ? ['¡Genial!', '¡Bien!', '¡Eso!', '¡Muy bien!', '¡Bien!', '¡Por poco!'][
                    cierre.intentos.length - 1
                  ]
                : conTiempo
                  ? `Era ${cierre.palabra}${vista.vidasIniciales !== null ? ' · −1 vida' : ''}`
                  : `Era ${cierre.palabra}${vista.msCastigo ? ` · +${formatoDeTiempo(vista.msCastigo)}` : ''}`}
            </span>
          )}
        </div>
      </div>

      {verTabla && (
        <div className="bg-background animate-in fade-in fixed inset-0 z-50 overflow-y-auto">
          <div className="mx-auto flex max-w-lg flex-col gap-5 px-4 py-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold tracking-tight">La tabla, hasta ahora</h2>
              <button
                type="button"
                onClick={() => cerrarTabla()}
                aria-label="Cerrar la tabla"
                className="hover:bg-accent -mr-2 rounded-md p-2"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <p className="text-muted-foreground text-sm">
              Tus palabras terminadas, y cómo les fue a los demás en esas mismas. La que juegas sigue
              igual, y el reloj no se detiene.
            </p>
            <TablaDeLlegada
              vista={vista}
              nombres={nombres}
              formatoDeTiempo={formatoDelReloj}
              Mini={MiniGrilla}
              Marca={Estrella}
            />
            <button
              type="button"
              onClick={() => cerrarTabla()}
              className="boton"
            >
              Volver a la carrera
            </button>
          </div>
        </div>
      )}

      {verReglas && (
        <Hoja
          titulo="Cómo se juega"
          detalle="Palabras"
          onCerrar={cerrarReglas}
          pie={(cerrar) => (
            <button type="button" onClick={cerrar} className="boton w-full">
              Volver a la carrera
            </button>
          )}
        >
          <InterruptorDeSonido className="mb-5" />
          <ComoSeJuegaPalabras />
        </Hoja>
      )}

      {(poniendo ? puestas.mia === null : !termine) && (
        <Teclado colorDeTecla={colorDeTecla} activo={puedeEscribir} onTecla={tecla} />
      )}
    </main>
  )
}

function Grilla({
  largo,
  intentos,
  escritura,
  conCursor,
  onTocar,
  volteando,
  sacudida,
  cierre,
}: {
  largo: number
  intentos: readonly Intento[]
  /** The try being written; null while an ended word is held on screen. */
  escritura: Escritura | null
  /** Draw where the next letter goes — only while this player can write. */
  conCursor: boolean
  /** A tile of the row in play was touched: the next letter goes there. */
  onTocar: (indice: number) => void
  volteando: number | null
  /** Changes on every refusal, so the row shakes again; null before any. */
  sacudida: string | null
  cierre: PalabraTerminada | null
}) {
  // Tiles as big as fit: by width for long words, by height on a short phone.
  const ancho = `min(${largo * 62}px, calc(100vw - 32px), calc((100dvh - 430px) / ${INTENTOS_POR_PALABRA} * ${largo}))`
  const filaActual = cierre ? -1 : intentos.length
  const ultimo = intentos.at(-1)

  return (
    <>
    {/* The newest try, said once its tiles have turned (Phase 153). */}
    <p className="sr-only" aria-live="polite">
      {ultimo && volteando === null ? intentoDicho(ultimo.palabra, ultimo.colores) : ''}
    </p>
    <div
      className="grid gap-2"
      style={{ width: ancho, gridTemplateRows: `repeat(${INTENTOS_POR_PALABRA}, 1fr)` }}
    >
      {Array.from({ length: INTENTOS_POR_PALABRA }, (_, fila) => {
        const intento = intentos[fila]
        const esActual = fila === filaActual
        const gano =
          cierre?.acertada && fila === cierre.intentos.length - 1 && volteando === null
        return (
          <div
            key={esActual ? `actual-${sacudida}` : fila}
            className={cn('grid gap-2', esActual && sacudida && 'palabras-sacudir')}
            style={{ gridTemplateColumns: `repeat(${largo}, 1fr)` }}
            // A scored row is read as one line once its tiles have turned (Phase 153).
            {...(intento && fila !== volteando
              ? { role: 'group', 'aria-label': `Intento ${fila + 1}, ${intentoDicho(intento.palabra, intento.colores)}` }
              : {})}
          >
            {Array.from({ length: largo }, (_, i) => {
              const letra = intento
                ? [...intento.palabra][i]
                : esActual
                  ? (escritura?.letras[i] ?? undefined)
                  : undefined
              const color = intento?.colores[i]
              const voltea = intento && fila === volteando
              const tocable = esActual && !intento && escritura !== null
              const enCursor = tocable && conCursor && escritura.cursor === i
              const Ficha = tocable ? 'button' : 'div'
              return (
                <Ficha
                  key={i}
                  aria-hidden={intento && fila !== volteando ? true : undefined}
                  {...(tocable
                    ? {
                        type: 'button' as const,
                        onClick: () => onTocar(i),
                        'aria-label': `Casilla ${i + 1}${letra ? `, ${letra}` : ', vacía'}`,
                      }
                    : {})}
                  className={cn(
                    'flex aspect-square items-center justify-center font-extrabold uppercase select-none',
                    tocable && 'cursor-pointer',
                    largo >= 7 ? 'text-xl' : 'text-2xl sm:text-3xl',
                    // A hollow, a tile of card stock in it, or the tile painted.
                    color && !voltea ? ['ficha-pintada', FONDO[color]] : letra ? 'ficha' : 'hueco',
                    !intento && letra && 'palabras-cae',
                    voltea && 'palabras-voltea',
                    gano && 'palabras-salta',
                    enCursor && 'ficha-cursor',
                  )}
                  style={
                    voltea
                      ? ({
                          '--final': VALOR[color!],
                          animationDelay: `${i * MS_POR_FICHA}ms`,
                        } as React.CSSProperties)
                      : gano
                        ? { animationDelay: `${i * 90}ms` }
                        : undefined
                  }
                >
                  {letra}
                </Ficha>
              )
            })}
          </div>
        )
      })}
    </div>
    </>
  )
}

function Teclado({
  colorDeTecla,
  activo,
  onTecla,
}: {
  colorDeTecla: ReadonlyMap<string, Color>
  activo: boolean
  onTecla: (valor: string) => void
}) {
  return (
    <div data-teclado className={cn('flex shrink-0 flex-col gap-2 transition-opacity', !activo && 'opacity-60')}>
      {FILAS_DE_TECLADO.map((fila, n) => (
        <div key={fila} className="flex gap-1">
          {n === 2 && (
            <button
              type="button"
              onClick={() => onTecla('ENVIAR')}
              className="tecla bg-primary text-primary-foreground h-14 flex-[1.6] text-xs font-extrabold"
            >
              ENVIAR
            </button>
          )}
          {[...fila].map((letra) => {
            const color = colorDeTecla.get(letra)
            return (
              <button
                key={letra}
                type="button"
                onClick={() => onTecla(letra)}
                className={cn(
                  'tecla h-14 min-w-0 flex-1 text-base font-bold',
                  color ? TECLA[color] : TECLA_SIN_USAR,
                )}
              >
                {letra}
              </button>
            )
          })}
          {n === 2 && (
            <button
              type="button"
              onClick={() => onTecla('BORRAR')}
              aria-label="Borrar"
              className={cn(TECLA_SIN_USAR, 'tecla flex h-14 flex-[1.6] items-center justify-center')}
            >
              <Delete className="size-5" aria-hidden />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}


/** A rival's tries on the word they are on: colours only, in tiny tiles. */
function MarcasDeRival({ colores, largo }: { colores: readonly (readonly Color[])[]; largo: number }) {
  return (
    <span className="flex flex-col gap-px" aria-hidden>
      {Array.from({ length: INTENTOS_POR_PALABRA }, (_, f) => (
        <span key={f} className="flex gap-px">
          {Array.from({ length: largo }, (_, i) => {
            const color = colores[f]?.[i]
            return (
              <span
                key={i}
                className={cn('size-1.5 rounded-[1px]', !color && 'bg-muted')}
                style={color ? { background: VALOR[color] } : undefined}
              />
            )
          })}
        </span>
      ))}
    </span>
  )
}

/** A word's tries, small: letters and colours, as they were played. */
function MiniGrilla({ intentos }: { intentos: readonly Intento[] }) {
  return (
    <div className="animate-in fade-in flex flex-col items-center gap-0.5">
      {intentos.map((intento, f) => (
        <div key={f} className="flex gap-0.5">
          {[...intento.palabra].map((letra, i) => (
            <span
              key={i}
              className="flex size-5 items-center justify-center rounded-[3px] text-[10px] font-bold text-white"
              style={{ background: VALOR[intento.colores[i]] }}
            >
              {letra}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * «Cada uno pone una» (Phase 113): your word for the others, written on one
 * row of tiles; once sent it stays there, and below it who is still writing.
 * No word but your own is ever on this screen — the view never holds one.
 */
function PonerPalabra({
  largo,
  mia,
  escritura,
  conCursor,
  onTocar,
  sacudida,
  quien,
  yo,
  nombres,
  total,
}: {
  largo: number
  mia: string | null
  escritura: Escritura
  conCursor: boolean
  onTocar: (indice: number) => void
  sacudida: string | null
  quien: readonly { asiento: number; puso: boolean }[]
  yo: number | null
  nombres: ReadonlyMap<number, string>
  /** How many words you will guess: everyone else's. */
  total: number
}) {
  const ancho = `min(${largo * 58}px, calc(100vw - 32px))`
  const letras = mia ? [...mia] : escritura.letras
  const faltan = quien.filter((q) => !q.puso && q.asiento !== yo)
  return (
    <div className="flex w-full flex-col items-center gap-5 text-center">
      <div className="flex flex-col gap-1">
        <h2 className="titulo text-3xl">
          {mia ? 'Tu palabra para los demás' : 'Escribe una palabra para los demás'}
        </h2>
        <p className="text-muted-foreground text-sm">
          {mia
            ? `Ellos la adivinan; tú juegas ${total === 1 ? 'la del otro' : `las ${total} de los otros`}.`
            : `De ${largo} letras, que exista. Nadie la ve hasta el final.`}
        </p>
      </div>
      <div
        key={mia ? 'puesta' : `poner-${sacudida}`}
        className={cn('grid gap-2', !mia && sacudida && 'palabras-sacudir')}
        style={{ width: ancho, gridTemplateColumns: `repeat(${largo}, 1fr)` }}
      >
        {Array.from({ length: largo }, (_, i) => {
          const letra = letras[i] ?? undefined
          const enCursor = !mia && conCursor && escritura.cursor === i
          return (
            <button
              key={i}
              type="button"
              disabled={Boolean(mia)}
              onClick={() => onTocar(i)}
              aria-label={`Casilla ${i + 1}${letra ? `, ${letra}` : ', vacía'}`}
              className={cn(
                'flex aspect-square items-center justify-center text-2xl font-extrabold uppercase select-none',
                mia ? 'ficha palabras-cae' : letra ? 'ficha palabras-cae' : 'hueco',
                enCursor && 'ficha-cursor',
              )}
              style={mia ? { animationDelay: `${i * 60}ms` } : undefined}
            >
              {letra}
            </button>
          )
        })}
      </div>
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
          Esperando a {lista(faltan.map((q) => nombres.get(q.asiento) ?? '—'))}…
        </p>
      )}
    </div>
  )
}

/** «Ana», «Ana y Leo», «Ana, Leo y Eva». */
function lista(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres.join('')
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
}
