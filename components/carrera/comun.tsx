'use client'

/**
 * The pieces every guessing race's board shares (Phase 102, out of
 * Palabras' board): the time as m:ss, lives as hearts, the 3-2-1, the
 * rivals' cards and the finish screen with its table. What differs between
 * the games is handed in — how a rival's tries look (colours, or puntos and
 * famas), how a secret's tries are drawn small, and what a secret is called.
 */

import { Check, Heart, SkipForward, Timer, Trophy } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { colorDeAsiento, iniciales } from '@/components/mesa'
import type { IntentoBase } from '@/lib/engine/comun/carrera'
import type { VistaCarrera, VistaDeRivalEn } from '@/lib/engine/comun/vista-carrera'
import { cn } from '@/lib/utils'
import { type MarcaDePalabra, type MiniIntentos, TablaDeLlegada } from './tabla'

/** What a secret is called, for the sentences around it. */
export type Sustantivo = {
  readonly uno: string
  readonly varios: string
  /** «la» for a word, «lo» for a number. */
  readonly articulo: 'la' | 'lo'
}
export const PALABRA: Sustantivo = { uno: 'palabra', varios: 'palabras', articulo: 'la' }
export const NUMERO: Sustantivo = { uno: 'número', varios: 'números', articulo: 'lo' }

/**
 * A board is exactly the screen, never taller: what grows scrolls inside it,
 * so the keyboard stays in view however many guesses or steps there are
 * (Phase 111; Camino de palabras, Phase 128). Since the second redesign the
 * board is its own room (`.escena`, globals.css) — the whole screen, with no
 * site bar over it, as the card tables always were.
 */
export const ALTO_DE_TABLERO = 'escena'

/**
 * The heads-up line over a board: round buttons on the left, where you are
 * in the middle, the clock on the right. Three columns so the middle stays
 * in the middle whatever the sides hold.
 */
export function Hud({ izquierda, centro, derecha }: { izquierda: ReactNode; centro: ReactNode; derecha: ReactNode }) {
  return (
    <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2">
      <span className="flex items-center gap-1.5">{izquierda}</span>
      <div className="flex flex-col items-center leading-tight">{centro}</div>
      <div className="flex flex-col items-end gap-0.5 leading-tight">{derecha}</div>
    </header>
  )
}

/**
 * Which one of how many: «Palabra 3 de 10», drawn as a row of pips when the
 * list is short enough to be counted at a glance, as a number when it is not.
 */
export function Progreso({
  rotulo,
  n,
  total,
  hechas,
}: {
  rotulo: string
  n: number
  /** Null against the clock: there is no end to count to. */
  total: number | null
  /** How many are behind you, for the pips. */
  hechas?: number
}) {
  const pips = total !== null && total > 1 && total <= 12
  return (
    <>
      <span className="text-muted-foreground text-xs font-semibold">
        {rotulo}{' '}
        <span className="text-foreground tabular-nums">
          {n}
          {total !== null && <span className="text-muted-foreground"> de {total}</span>}
        </span>
      </span>
      {pips && (
        <span className="mt-1 flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                i === n - 1 ? 'bg-foreground w-4' : 'w-1.5',
                i < (hechas ?? n - 1) && i !== n - 1 && 'bg-foreground/55',
                i >= (hechas ?? n - 1) && i !== n - 1 && 'bg-foreground/15',
              )}
            />
          ))}
        </span>
      )}
    </>
  )
}

/** The clock as a chip; red, and beating, when little is left. */
export function Reloj({ ms, poco = false }: { ms: number; poco?: boolean }) {
  return (
    <span className="reloj-chip" data-poco={poco} role="timer" aria-label={`Tiempo: ${formatoDeTiempo(ms)}`}>
      <Timer className="size-4 opacity-60" aria-hidden />
      {formatoDeTiempo(ms)}
    </span>
  )
}

/** A player's face in the race: their initial on their seat's colour. */
export function Ficha({ asiento, nombre, className }: { asiento: number; nombre: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.2)]',
        className,
      )}
      style={{ background: colorDeAsiento(asiento) }}
    >
      {iniciales(nombre)}
    </span>
  )
}

/** Paper thrown in the table's colours — ivory, felt, the card's red. Never yellow. */
const COLORES_DE_CONFETI = ['oklch(0.95 0.015 90)', 'oklch(0.62 0.12 158)', 'oklch(0.62 0.19 25)', 'oklch(0.45 0.09 160)']
export function Confeti({ piezas = 36 }: { piezas?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: piezas }, (_, i) => {
        const angulo = (i / piezas) * Math.PI * 2 + (i % 3) * 0.3
        const distancia = 90 + ((i * 37) % 80)
        return (
          <span
            key={i}
            className="confeti"
            style={
              {
                background: COLORES_DE_CONFETI[i % COLORES_DE_CONFETI.length],
                '--x': `${Math.cos(angulo) * distancia}px`,
                '--y': `${Math.sin(angulo) * distancia + 60}px`,
                '--giro': `${(i % 2 ? 1 : -1) * (200 + ((i * 53) % 340))}deg`,
                animationDelay: `${(i % 6) * 25}ms`,
              } as CSSProperties
            }
          />
        )
      })}
    </span>
  )
}

export function formatoDeTiempo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const resto = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${resto}` : `${m}:${resto}`
}

/** Lives left as hearts (Phase 90): full for each left, outlined for each lost. */
export function Vidas({ quedan, de }: { quedan: number; de: number }) {
  return (
    <span className="mt-0.5 flex gap-0.5" role="img" aria-label={`${quedan} de ${de} vidas`}>
      {Array.from({ length: de }, (_, i) => (
        <Heart
          key={`${i}-${i < quedan}`}
          className={cn(
            'size-3.5',
            i < quedan ? 'fill-red-500 text-red-500' : 'text-muted-foreground/50 palabras-cae',
          )}
          aria-hidden
        />
      ))}
    </span>
  )
}

export function CuentaAtras({ restan, titulo = 'Todos parten a la vez' }: { restan: number; titulo?: ReactNode }) {
  const n = Math.max(1, Math.ceil(restan / 1000))
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 backdrop-blur-[2px]">
      <span className="text-muted-foreground max-w-xs text-center text-sm font-semibold text-balance">{titulo}</span>
      <span className="relative flex size-36 items-center justify-center">
        <span key={`onda-${n}`} className="cuenta-onda border-foreground/40 absolute inset-0 rounded-full border-4" aria-hidden />
        <span className="bg-primary text-primary-foreground absolute inset-3 rounded-full shadow-[0_6px_0_color-mix(in_oklch,var(--primary)_60%,black),0_16px_30px_-8px_rgb(0_0_0/0.6)]" aria-hidden />
        <span key={n} className="cuenta-golpe titulo text-primary-foreground relative text-7xl tabular-nums">
          {n}
        </span>
      </span>
    </div>
  )
}

/** Each rival: how far, their total of tries, and their tries' public half. */
export function Rivales<I extends IntentoBase, M>({
  vista,
  nombres,
  marcas,
}: {
  vista: VistaCarrera<I, M>
  nombres: ReadonlyMap<number, string>
  /** How a rival's tries on their secret in play look, without what was guessed. */
  marcas: (rival: VistaDeRivalEn<I, M>) => ReactNode
}) {
  if (vista.rivales.length === 0) return null
  return (
    <ul className="flex gap-2 overflow-x-auto pb-1">
      {vista.rivales.map((rival) => {
        const conTiempo = vista.modo === 'tiempo'
        const llego = conTiempo ? rival.termino : rival.tiempo !== null
        return (
          <li
            key={rival.asiento}
            className={cn(
              'flex shrink-0 items-center gap-2 rounded-2xl border border-[var(--hud-borde)] bg-[var(--hud)] py-1.5 pr-2.5 pl-1.5',
              rival.retirado && 'opacity-40',
            )}
          >
            <Ficha asiento={rival.asiento} nombre={nombres.get(rival.asiento) ?? '?'} />
            <span className="flex flex-col leading-tight">
              <span className="max-w-24 truncate text-xs font-semibold">
                {nombres.get(rival.asiento) ?? '—'}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {conTiempo
                  ? `${rival.acertadas} ✓${llego ? ' · fuera' : ` · va en ${rival.terminadas + 1}`}${rival.vidas !== null ? ` · ♥${rival.vidas}` : ''}`
                  : llego
                    ? `llegó · ${formatoDeTiempo(rival.tiempo!)}`
                    : `${Math.min(rival.terminadas + 1, vista.total)}/${vista.total}`}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {rival.intentos} {rival.intentos === 1 ? 'intento' : 'intentos'}
              </span>
            </span>
            {!llego && marcas(rival)}
          </li>
        )
      })}
    </ul>
  )
}

/** Your race is over: your time or your count, and the finish table. */
export function Llegada<I extends IntentoBase, M>({
  vista,
  nombres,
  soyHost,
  terminada,
  onCerrar,
  Mini,
  sustantivo,
  anchoDeColumna,
  pie,
  Marca,
}: {
  vista: VistaCarrera<I, M>
  nombres: ReadonlyMap<number, string>
  soyHost: boolean
  /** The race is over for everyone — closed, or (against the clock) the time is up. */
  terminada: boolean
  onCerrar: () => void
  Mini: MiniIntentos<I>
  sustantivo: Sustantivo
  anchoDeColumna?: number
  /** Under the table: Palabras' link to your statistics (Phase 119). */
  pie?: ReactNode
  /** Palabras' star of interest beside each word in the table (Phase 123). */
  Marca?: MarcaDePalabra
}) {
  const propio = vista.propio!
  const conTiempo = vista.modo === 'tiempo'
  const fallos = propio.terminadas.filter((p) => !p.acertada).length
  const resueltas = propio.terminadas.length - fallos
  const faltan = vista.clasificacion.filter((p) => !p.termino && !p.retirado).length
  const ganador = vista.clasificacion[0]

  // Its own scroll box (the owner, after v2.16.0): the board is a fixed
  // scene, so a long table (ten words, many players) ran off the bottom with
  // no way down to it — «Tus estadísticas» under it was unreachable. my-auto
  // keeps a short table centred and lets a long one scroll from its top; the
  // bottom edge fades, so a cut-off row reads as «there is more».
  return (
    <div className="-mx-4 flex min-h-0 w-[calc(100%+2rem)] flex-1 flex-col self-center overflow-y-auto overscroll-contain px-4 [mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]">
    <div className="animate-in fade-in slide-in-from-bottom-2 my-auto flex w-full flex-col gap-5 pt-3 pb-10">
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="relative mb-2 flex size-20 items-center justify-center">
          {terminada && ganador?.asiento === propio.asiento && <Confeti />}
          <span
            className={cn(
              'medalla flex size-20 items-center justify-center rounded-full',
              terminada && ganador
                ? 'bg-primary text-primary-foreground shadow-[0_5px_0_color-mix(in_oklch,var(--primary)_60%,black),0_14px_30px_-8px_rgb(0_0_0/0.6)]'
                : 'border-[var(--hud-borde)] bg-[var(--hud)] border',
            )}
          >
            {terminada && ganador ? (
              <Trophy className="size-9" aria-hidden />
            ) : propio.vidas === 0 ? (
              <Heart className="text-muted-foreground size-8" aria-hidden />
            ) : (
              <Check className="size-9" aria-hidden />
            )}
          </span>
        </span>
        {terminada && ganador ? (
          <h2 className="titulo text-4xl">
            {ganador.asiento === propio.asiento
              ? '¡Ganaste!'
              : `Ganó ${nombres.get(ganador.asiento) ?? '—'}`}
          </h2>
        ) : (
          <h2 className="titulo text-4xl">
            {propio.vidas === 0 ? 'Sin vidas' : '¡Llegaste!'}
          </h2>
        )}
        {conTiempo ? (
          <p className="text-muted-foreground text-sm">
            Resolviste{' '}
            <span className="text-foreground font-semibold">
              {resueltas} {resueltas === 1 ? sustantivo.uno : sustantivo.varios}
            </span>
            {fallos > 0 && ` · ${fallos} sin adivinar`}
          </p>
        ) : vista.orden === 'intentos' ? (
          <p className="text-muted-foreground text-sm">
            Usaste{' '}
            <span className="text-foreground font-semibold">
              {vista.clasificacion.find((p) => p.asiento === propio.asiento)?.intentos ?? 0} intentos
            </span>{' '}
            en total · gana quien usa menos
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            Tu tiempo: <span className="text-foreground font-mono">{formatoDeTiempo(propio.tiempo ?? 0)}</span>
            {fallos > 0 &&
              ` · ${fallos} sin adivinar${vista.msCastigo ? ` (+${formatoDeTiempo(fallos * vista.msCastigo)})` : ''}`}
          </p>
        )}
        {!terminada && faltan > 0 && (
          <p className="text-muted-foreground text-sm">
            {conTiempo
              ? 'Los demás siguen hasta que se acabe el tiempo.'
              : faltan === 1
                ? 'Falta uno por llegar.'
                : `Faltan ${faltan} por llegar.`}
          </p>
        )}
      </div>

      <TablaDeLlegada
        vista={vista}
        nombres={nombres}
        formatoDeTiempo={formatoDeTiempo}
        Mini={Mini}
        rotulo={sustantivo.uno[0].toUpperCase() + sustantivo.uno.slice(1)}
        articulo={sustantivo.articulo}
        plural={sustantivo.varios}
        ancho={anchoDeColumna}
        Marca={Marca}
      />

      {soyHost && !terminada && faltan > 0 && (
        <button
          type="button"
          onClick={onCerrar}
          className="boton boton-suave"
        >
          Cerrar la carrera ahora
        </button>
      )}
      {pie}
    </div>
    </div>
  )
}

/**
 * Passing and coming back (Phase 135): a strip of the list — ended ✓, set
 * aside (amber, tap to go back to it), the one in play, those to come — and
 * «Pasar», which sets the one in play aside and opens the next. Only in a
 * race where the host turned passing on.
 */
export function TiraDePasar<I extends IntentoBase, M>({
  vista,
  activo,
  sustantivo,
  onPasar,
}: {
  vista: VistaCarrera<I, M>
  activo: boolean
  sustantivo: Sustantivo
  onPasar: (hacia?: number) => void
}) {
  const propio = vista.propio
  if (!vista.pasar || !propio) return null
  const terminadas = new Set(propio.terminadas.map((t, i) => t.indice ?? i))
  const apartadas = new Set(propio.apartadas.map((a) => a.indice))
  const abiertas = Math.max(propio.enJuego, ...terminadas, ...apartadas) + 1
  // Something to go to: a new one, or one set aside.
  const hayOtra = abiertas < vista.total || apartadas.size > 0
  return (
    <div className="flex shrink-0 items-center gap-2">
      <ol className="flex min-w-0 flex-1 gap-1 overflow-x-auto py-0.5" aria-label={`Tus ${sustantivo.varios}`}>
        {Array.from({ length: vista.total }, (_, i) => {
          const hecha = terminadas.has(i)
          const aparte = apartadas.has(i)
          const aqui = i === propio.enJuego
          return (
            <li key={i} className="shrink-0">
              <button
                type="button"
                disabled={!aparte || !activo}
                onClick={() => onPasar(i)}
                aria-label={
                  hecha
                    ? `${i + 1}: terminada`
                    : aparte
                      ? `Volver a la ${i + 1}`
                      : aqui
                        ? `${i + 1}: en juego`
                        : `${i + 1}: por venir`
                }
                className={cn(
                  'flex size-6 items-center justify-center rounded-md border text-[11px] font-semibold tabular-nums transition-colors',
                  hecha && 'border-transparent bg-muted text-muted-foreground',
                  aparte && 'border-amber-500 bg-amber-500/15 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300',
                  aqui && 'border-foreground border-2',
                  !hecha && !aparte && !aqui && 'text-muted-foreground/60 border-dashed',
                )}
              >
                {hecha ? <Check className="size-3" aria-hidden /> : i + 1}
              </button>
            </li>
          )
        })}
      </ol>
      <button
        type="button"
        disabled={!activo || !hayOtra}
        onClick={() => onPasar()}
        className="border-input hover:bg-accent flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs disabled:opacity-40"
      >
        <SkipForward className="size-3.5" aria-hidden /> Pasar
      </button>
    </div>
  )
}

