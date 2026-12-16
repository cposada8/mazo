'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp01,
  BookOpen,
  Images,
  Lightbulb,
  Lock,
  Maximize,
  Menu,
  Minimize,
  Spade,
  Trophy,
} from 'lucide-react'
import { Carta } from '@/components/carta'
import { Marcador } from '@/components/marcador'
import { ControlDeBlanco } from '@/components/blanco'
import {
  GrupoEnMesa,
  Mesa,
  RATIO_XS,
  escalaDeMesa,
  nombrePorDefecto,
} from '@/components/mesa'
import { ComoSeJuega } from '@/components/reglas'
import {
  apagarGuiaSiNadieLaEligio,
  guiar,
  leerGuia,
  recordarGuia,
} from '@/lib/guia'
import {
  alternarPantallaCompleta,
  hayPantallaCompleta,
  usePantallaCompleta,
} from '@/lib/pantalla'
import { type Relato, contarRelato } from '@/lib/relato'
import { cn } from '@/lib/utils'
import { ETIQUETA_DE_VERSION } from '@/lib/version'
import {
  CONFIG_POR_DEFECTO,
  type Card,
  type Contrato,
  type Marcador as MarcadorDeRonda,
  type VistaDePartida,
  type Propuesta,
  type LimiteDeRebarajadas,
  limiteDeRebarajadas,
} from '@/lib/engine'
import { textoDeRebarajadas } from '@/lib/rebarajadas'
import { carasDeRonda } from '@/lib/caras'
import { CarasDeComodinProvider } from '@/components/caras'
import { GaleriaDeComodines } from '@/components/galeria'
import { ordenarGaleria } from '@/lib/galeria'
import { useIdentidad } from '@/components/identidad'
import { useEscape } from '@/components/capa'
import { Hoja } from '@/components/hoja'
import { InterruptorDeSonido } from '@/components/sonido'
import { type Sonido, sonar } from '@/lib/sonido'
import { Confeti } from '@/components/carrera/comun'
import { BotonDeBaraja, SEGUNDOS, recordarBaraja } from './ajustes'
import type { useMesa } from './useMesa'
import { usePartida } from './usePartida'

/**
 * A partida in this browser: the local transport, wrapped around the table
 * (Phase 34). A bots-only table takes this route, and needs nothing else.
 */
export function Juego({
  jugadores,
  seed,
  contratos,
  comodines,
  bajada = 'libre',
  rebarajadas,
  segundosBot: segundosBotInicial,
  bots,
  id,
  ...resto
}: {
  jugadores: number
  seed: string
  contratos: readonly Contrato[]
  /** Deal with the four comodines, or with none at all. */
  comodines: boolean
  /** Exactly the contract when bajándose, or more (Phase 47). */
  bajada?: 'libre' | 'estricta'
  /** How many times the descarte may rebuild the stock (Phase 74). */
  rebarajadas?: LimiteDeRebarajadas
  /** Seconds a bot spends on its whole turn. */
  segundosBot: number
  /** Which bot sits in each seat, by id. A seat left out plays as the default. */
  bots?: readonly (string | null)[]
  /** The partida's código: what makes it resumable in this browser. */
  id?: string
} & Omit<PropsDeTablero, 'juego' | 'segundosBot' | 'onSegundosBot'>) {
  const config = useMemo(
    // Every rule the lobby chose, spelled out: a field left off here is a rule
    // the local table silently plays by its default instead (Phase 47 found
    // the bajada missing exactly this way).
    () => ({
      ...CONFIG_POR_DEFECTO,
      contratos,
      comodines,
      bajada,
      rebarajadas: limiteDeRebarajadas(rebarajadas),
    }),
    [contratos, comodines, bajada, rebarajadas],
  )
  // Pacing is not a rule (Phase 28): it can be changed mid-partida from the
  // menu, so what the lobby said is only where it starts.
  const [segundosBot, setSegundosBot] = useState(segundosBotInicial)
  const juego = usePartida({ jugadores, seed, config, segundosBot, bots, id })

  return (
    <Tablero
      {...resto}
      juego={juego}
      jugadores={jugadores}
      seed={seed}
      segundosBot={segundosBot}
      onSegundosBot={setSegundosBot}
    />
  )
}

export type PropsDeTablero = {
  /** Whichever transport built it — local or remote. They agree by design. */
  juego: ReturnType<typeof useMesa>
  jugadores: number
  seed: string
  /** Memory aids from the lobby: browse the pile, reread the story. */
  verDescarte: boolean
  verHistorial: boolean
  /** The dark deck: near-black card faces, a per-browser preference. */
  cartasOscuras: boolean
  /** Images the comodines can wear, dealt fresh each ronda. May be empty. */
  galeriaDeComodines: readonly string[]
  /**
   * Who is in each seat, by index — the lobby's aliases (Phase 33). Without
   * it the table falls back to «Jugador n».
   */
  nombresDeAsientos?: readonly string[]
  /** Seconds a bot thinks. Editable only where this browser owns the pacing. */
  segundosBot: number
  onSegundosBot?: (segundos: number) => void
  onSalir: () => void
}

export function Tablero({
  juego,
  jugadores,
  seed,
  verDescarte,
  verHistorial,
  cartasOscuras: cartasOscurasInicial,
  galeriaDeComodines,
  nombresDeAsientos,
  segundosBot,
  onSegundosBot,
  onSalir,
}: PropsDeTablero) {
  const [cartasOscuras, setCartasOscuras] = useState(cartasOscurasInicial)
  const { identidad } = useIdentidad()
  /**
   * Which chair is yours. It is 0 in the local home, where the only human is
   * whoever opened the page — and anything at all once other people are at
   * the table. Reading it from the controller rather than assuming zero is
   * the difference between seeing the partida from your seat and seeing it
   * from the host's.
   */
  const asiento = juego.asiento
  const nombresEnMesa = useMemo(
    () => nombres(jugadores, asiento, identidad?.alias, nombresDeAsientos),
    [jugadores, asiento, identidad?.alias, nombresDeAsientos],
  )
  const [verMenu, setVerMenu] = useState(false)
  const [verPila, setVerPila] = useState(false)
  const [verHistoria, setVerHistoria] = useState(false)
  const [verReglas, setVerReglas] = useState(false)
  const [verComodines, setVerComodines] = useState(false)
  /**
   * The guide, on until the first partida is over (Phase 45). Read once on
   * mount like the deck is: it is a per-browser preference, not a rule, and
   * the table only ever mounts on a browser.
   */
  const [mostrarGuia, setMostrarGuia] = useState(leerGuia)

  const escogerBaraja = (oscuras: boolean) => {
    recordarBaraja(oscuras)
    setCartasOscuras(oscuras)
  }

  const escogerGuia = (mostrar: boolean) => {
    recordarGuia(mostrar)
    setMostrarGuia(mostrar)
  }

  const { partida, vista: ronda, esTuTurno, aviso, resumen } = juego

  /*
   * «Te toca» arrives (Phase 150): when your turn comes, once the table has
   * told everything before it — a bot's discard lands first, then it is you.
   * On the change, not on coming back to a table already at your turn.
   */
  const teTocaAhora = esTuTurno && !juego.contando && !resumen
  const [turnoVisto, setTurnoVisto] = useState(teTocaAhora)
  const [teToca, setTeToca] = useState(0)
  if (teTocaAhora !== turnoVisto) {
    setTurnoVisto(teTocaAhora)
    if (teTocaAhora) setTeToca((n) => n + 1)
  }

  // Sounds (Phase 151): your turn arriving, and a ronda ending.
  const antes = useRef({ teToca, resumen: Boolean(resumen) })
  useEffect(() => {
    if (teToca !== antes.current.teToca) sonar('turno')
    if (resumen && !antes.current.resumen) sonar('fin')
    antes.current = { teToca, resumen: Boolean(resumen) }
  }, [teToca, resumen])

  /**
   * One partida finished is the guide's whole job done, so it puts itself
   * away — and only if nobody ever touched the switch, which is why the
   * setting has three states and not two.
   */
  useEffect(() => {
    if (juego.seAcabo) apagarGuiaSiNadieLaEligio()
  }, [juego.seAcabo])

  /**
   * What to do right now, or null. Everything it reads is already derived —
   * the phase, whether you are down, whether the mesa is open to you — so the
   * line cannot drift out of step with the buttons it names.
   */
  const linea =
    mostrarGuia && ronda
      ? guiar({
          esTuTurno,
          fase: ronda.fase,
          yaBajado: juego.yaBajado,
          mesaAbierta: juego.mesaAbierta,
          seleccionadas: juego.seleccionadas.length,
          apartadas: juego.propuestas.length,
          contratoCompleto: juego.contratoCompleto,
          hayMesa: ronda.jugadores.some((jugador) => jugador.grupos.length > 0),
          bajadaEstricta: ronda.bajadaEstricta,
          escalera: Boolean(ronda.contrato.escalera),
          escaleraLista: juego.escaleraLista,
        })
      : null

  // The faces this ronda's comodines wear — dealt from the seed, like the
  // cards, so a replayed partida replays its comodines too.
  const caras = useMemo(
    () =>
      carasDeRonda({
        imagenes: galeriaDeComodines,
        seed,
        ronda: partida?.indiceContrato ?? 0,
      }),
    [galeriaDeComodines, seed, partida?.indiceContrato],
  )

  // The pause comes first: a ronda has ended and nobody has seen it yet, even
  // when the next one is already dealt behind it.
  if (resumen && partida) {
    return (
      <FinDeRonda
        partida={partida}
        resumen={resumen}
        nombres={nombresEnMesa}
        asiento={asiento}
        seAcabo={juego.seAcabo}
        cartasOscuras={cartasOscuras}
        seed={seed}
        galeriaDeComodines={galeriaDeComodines}
        onSiguiente={juego.siguiente}
        onSalir={onSalir}
      />
    )
  }

  if (!ronda || !partida) {
    if (!partida) return null
    return (
      <FinDePartida
        partida={partida}
        nombres={nombresEnMesa}
        asiento={asiento}
        seed={seed}
        onOtra={onSalir}
      />
    )
  }

  return (
    // The table takes the whole viewport, over the site's own chrome: a phone
    // lying down has no room to spare for a header, and 100dvh under one puts
    // the hand off the bottom of the screen.
    <CarasDeComodinProvider value={caras}>
    <main className="fixed inset-0 z-10 overflow-hidden">
      {/* Safe areas are padded, not ignored: fullscreen and standalone put the
          table under the notch, and a card behind a camera is a card lost. */}
      {/* The deck class sits on the wrapper so the overlays — descarte,
          historial — deal from the same deck as the table. */}
      <div
        className={cn(
          'sala relative h-full pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]',
          cartasOscuras && 'cartas-oscuras',
        )}
      >
        {teToca > 0 && <TeToca key={teToca} />}
        <Mesa
          // Drawn as it has been told (Phase 59): a move shows on the piles
          // and the mesa when its card lands, not a beat before.
          state={juego.mesaContada?.vista ?? ronda}
          ocultas={juego.mesaContada?.ocultas}
          asiento={asiento}
          nombres={nombresEnMesa}
          reloj={juego.reloj}
          relatoLinea={
            juego.relato
              ? contarRelato(juego.relato, nombresEnMesa, asiento)
              : undefined
          }
          guia={linea}
          viaje={juego.viaje}
          contrato={{
            ronda: partida.indiceContrato + 1,
            de: partida.config.contratos.length,
            nombre: ronda.contrato.nombre,
          }}
          onVerDescarte={verDescarte ? () => setVerPila(true) : undefined}
          onVerHistorial={verHistorial ? () => setVerHistoria(true) : undefined}
          secciones={juego.secciones}
          puntos={juego.puntos}
          onSoltar={juego.soltar}
          accionesDeMano={<AccionesDeMano juego={juego} />}
          acciones={<Controles juego={juego} />}
          sobreLaMano={
            // What used to lead this row was a line of instructions — «Toca
            // el mazo o el descarte para robar.» Upright it filled the row on
            // its own and pushed the arranging controls off the screen, so
            // reaching them meant scrolling sideways (Phase 40). It is gone
            // rather than moved: the felt already narrates every move it could
            // have explained, and the hint a new player needs is Phase 45's to
            // design — somewhere that is not this row.
            <div className="flex min-h-5 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {aviso && (
                <span className="font-medium text-red-400" role="alert">
                  {aviso}
                </span>
              )}
              <Apartadas juego={juego} mano={ronda.mano} />
            </div>
          }
          seleccionadas={new Set(juego.seleccion)}
          resaltada={juego.recienRobada ?? undefined}
          doradas={juego.doradas}
          onCarta={
            // Selecting is not a move: it touches nothing the referee judges,
            // so it works whether or not the turn is yours (Phase 40). Waiting
            // is when there is time to think, and the hand used to go rigid
            // for exactly that stretch — everything that arranges it needs
            // cards selected first.
            juego.alternarCarta
          }
          onLlevar={juego.llevarCartas}
          // Tapping anywhere else on the table lets go of what you picked
          // (Phase 64), the way a hand relaxes when you look away from it.
          onFondo={juego.seleccion.length > 0 ? juego.limpiarSeleccion : undefined}
          // Not while the throw that handed you the turn is still flying
          // (Phase 69): the pile under it is not the one you would draw from.
          onRobar={
            esTuTurno && ronda.fase === 'draw' && !juego.contando ? juego.robar : undefined
          }
          onGrupo={esTuTurno && ronda.fase === 'act' ? juego.agregarA : undefined}
        />

        {/*
          The menu, wearing the ronda's contract (Phase 46). The contract
          used to be printed on the felt behind the mesa, which is exactly
          where the grupos pile up — so the one thing a player needs to know
          all ronda long went under the cards. Here it cannot be covered, and
          tapping it opens the menu, where the marcador is.
        */}
        <button
          type="button"
          onClick={() => setVerMenu(true)}
          aria-label={`Menú de la partida. Ronda ${partida.indiceContrato + 1} de ${partida.config.contratos.length}: ${ronda.contrato.nombre}`}
          aria-expanded={verMenu}
          className="absolute top-[calc(env(safe-area-inset-top)+0.375rem)] left-[calc(env(safe-area-inset-left)+0.375rem)] z-20 flex max-w-[max(8rem,calc(22cqw-0.75rem))] items-center gap-2 rounded-2xl bg-black/55 py-1.5 pr-3 pl-2 text-left text-tinta-suave shadow-[0_2px_6px_rgba(0,0,0,0.5)] ring-1 ring-white/10"
        >
          <Menu className="size-4 shrink-0" aria-hidden />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[9px] tracking-wide text-tinta-tenue uppercase tabular-nums">
              Ronda {partida.indiceContrato + 1} de {partida.config.contratos.length}
            </span>
            <span className="text-[11px] font-semibold text-tinta">
              {ronda.contrato.nombre}
            </span>
          </span>
        </button>

        {verMenu && (
          <MenuDePartida
            partida={partida}
            contrato={ronda.contrato.nombre}
            nombres={nombresEnMesa}
            seed={seed}
            segundosBot={segundosBot}
            onSegundosBot={onSegundosBot}
            cartasOscuras={cartasOscuras}
            onCartasOscuras={escogerBaraja}
            mostrarGuia={mostrarGuia}
            onMostrarGuia={escogerGuia}
            onComoSeJuega={() => setVerReglas(true)}
            onComodines={() => setVerComodines(true)}
            onCerrar={() => setVerMenu(false)}
            onSalir={onSalir}
          />
        )}

        {/* Above the menu rather than instead of it: the rules are something
            you dip into and come back from, so closing them lands you back
            where you asked from. */}
        {verReglas && (
          <Reglas
            cartasOscuras={cartasOscuras}
            onCerrar={() => setVerReglas(false)}
          />
        )}

        {/* Above the menu too, for the same reason as the rules. */}
        {verComodines && (
          <Comodines
            galeria={galeriaDeComodines}
            enJuego={partida.config.comodines ? [...caras.values()] : []}
            onCerrar={() => setVerComodines(false)}
          />
        )}

        {verPila && (
          <PilaDeDescarte
            cartas={ronda.descarte}
            onCerrar={() => setVerPila(false)}
          />
        )}

        {verHistoria && (
          <HistorialDeRonda
            historia={juego.historia}
            nombres={nombresEnMesa}
            asiento={asiento}
            onCerrar={() => setVerHistoria(false)}
          />
        )}
      </div>
    </main>
    </CarasDeComodinProvider>
  )
}

/**
 * Everything about the partida that is not the next move: the contract being
 * played, the marcador, the ajustes, the seed, leaving, and the screen
 * itself. It opens over the table and holds nothing that is needed mid-turn.
 *
 * The ajustes here are pacing and paint — the bots' thinking time and the
 * card finish — and take effect on the very next turn. What *is* a rule —
 * comodines, the contract list, the seed — is visible but not editable: a
 * partida's identity does not change mid-game.
 */
function MenuDePartida({
  partida,
  contrato,
  nombres,
  seed,
  segundosBot,
  onSegundosBot,
  cartasOscuras,
  onCartasOscuras,
  mostrarGuia,
  onMostrarGuia,
  onComoSeJuega,
  onComodines,
  onCerrar,
  onSalir,
}: {
  partida: VistaDePartida
  contrato: string
  nombres: readonly string[]
  seed: string
  segundosBot: number
  /** Absent when the pacing belongs to the host, not to this browser. */
  onSegundosBot?: (segundos: number) => void
  cartasOscuras: boolean
  onCartasOscuras: (oscuras: boolean) => void
  /** Whether the line above the hand is telling you what to do (Phase 45). */
  mostrarGuia: boolean
  onMostrarGuia: (mostrar: boolean) => void
  onComoSeJuega: () => void
  onComodines: () => void
  onCerrar: () => void
  onSalir: () => void
}) {
  const enPantallaCompleta = usePantallaCompleta()
  useEscape(true, onCerrar)

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background max-h-full w-full max-w-md overflow-y-auto rounded-lg border p-4">
        <p className="rotulo mb-2">
          {contrato} ·{' '}
          {partida.config.comodines ? 'con comodines' : 'sin comodines'} ·{' '}
          {partida.config.bajada === 'estricta' ? 'bajada estricta' : 'bajada libre'} ·{' '}
          {textoDeRebarajadas(limiteDeRebarajadas(partida.config.rebarajadas))}
        </p>
        <Marcador partida={partida} nombres={nombres} yo={partida.asiento} />

        <div className="mt-4 flex flex-col gap-2">
          <p className="rotulo">
            Cuánto piensa un bot
            {!onSegundosBot && ' · lo decide el host'}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {SEGUNDOS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={!onSegundosBot}
                onClick={() => onSegundosBot?.(s)}
                aria-pressed={segundosBot === s}
                className={`rounded-md border py-2 text-sm tabular-nums transition-colors ${
                  segundosBot === s
                    ? 'bg-primary text-primary-foreground border-transparent'
                    : 'bg-card hover:bg-accent'
                }`}
              >
                {s} s
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {/*
            The brightness of the white, reachable from the table (Phase 43).
            It is the same control the header carries and the same number
            behind it — but the room you notice it in is this one, with the
            felt filling the screen.
          */}
          <p className="rotulo">
            Brillo del blanco
          </p>
          <ControlDeBlanco etiqueta="Brillo del blanco" className="px-1 py-1" />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <p className="rotulo">
            La baraja
          </p>
          <div className="grid grid-cols-2 gap-2">
            <BotonDeBaraja
              nombre="Claras"
              activo={!cartasOscuras}
              onClick={() => onCartasOscuras(false)}
              carta="border-linea bg-stone-400 text-stone-900"
            />
            <BotonDeBaraja
              nombre="Oscuras"
              activo={cartasOscuras}
              onClick={() => onCartasOscuras(true)}
              carta="border-linea bg-stone-900 text-tinta-suave"
            />
          </div>
        </div>

        {/*
          Learning to play, last in the menu and right above the buttons
          (Phase 45) — because the menu opens *scrolled to the bottom*: the
          focus goes to «Seguir jugando» and takes the view with it. Anything
          put at the top of this panel is, on a phone lying down, something
          you have to know is there before you can find it. These two are for
          the person who does not know what is there.
        */}
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onComoSeJuega}
            className="border-input hover:bg-accent flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors"
          >
            <BookOpen className="size-4 shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">Cómo se juega</span>
              <span className="text-muted-foreground text-xs">
                Los grupos, los comodines y el puntaje
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onComodines}
            className="border-input hover:bg-accent flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors"
          >
            <Images className="size-4 shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">Los comodines</span>
              <span className="text-muted-foreground text-xs">
                Los de esta ronda y todas las caras
              </span>
            </span>
          </button>

          <label className="border-input hover:bg-accent flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 transition-colors">
            <Lightbulb className="size-4 shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">Mostrar la guía</span>
              <span className="text-muted-foreground text-xs">
                Una línea en la mesa con lo que sigue en tu turno
              </span>
            </span>
            <input
              type="checkbox"
              checked={mostrarGuia}
              onChange={(evento) => onMostrarGuia(evento.target.checked)}
              className="size-4 shrink-0 accent-amber-600"
            />
          </label>

          <InterruptorDeSonido className="bg-transparent border-input hover:bg-accent rounded-md" />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-muted-foreground font-mono text-xs">{seed}</span>
          <div className="flex items-center gap-1.5">
            {hayPantallaCompleta() && (
              <button
                type="button"
                onClick={alternarPantallaCompleta}
                aria-label={
                  enPantallaCompleta
                    ? 'Salir de pantalla completa'
                    : 'Pantalla completa'
                }
                title={
                  enPantallaCompleta
                    ? 'Salir de pantalla completa'
                    : 'Pantalla completa'
                }
                className="bg-card hover:bg-accent rounded-md border p-2"
              >
                {enPantallaCompleta ? (
                  <Minimize className="size-4" aria-hidden />
                ) : (
                  <Maximize className="size-4" aria-hidden />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onSalir}
              className="bg-card hover:bg-accent rounded-md border px-3 py-1.5 text-sm"
            >
              Salir
            </button>
            <button
              type="button"
              onClick={onCerrar}
              autoFocus
              className="bg-primary text-primary-foreground rounded-md border border-transparent px-3 py-1.5 text-sm"
            >
              Seguir jugando
            </button>
          </div>
          {/* Which release is on this phone — the first question when
              something looks wrong, answerable without leaving the partida. */}
          <p className="text-muted-foreground text-right text-[10px] tabular-nums">
            Mazo {ETIQUETA_DE_VERSION}
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * The rules, over the felt (Phase 45).
 *
 * The same component the `/como-se-juega` page renders, in the shape the
 * table already uses for *look something up without leaving the table* — the
 * descarte and the historial are the other two. It is a reference and not a
 * lesson: a person opens this mid-ronda because the referee refused a card,
 * and the answer had better be findable by scrolling rather than by reading.
 */
function Reglas({
  cartasOscuras,
  onCerrar,
}: {
  cartasOscuras: boolean
  onCerrar: () => void
}) {
  // A sheet from the bottom since Phase 152: the felt stays in view above it.
  return (
    <Hoja
      titulo="Cómo se juega"
      detalle="Carioca"
      onCerrar={onCerrar}
      pie={(cerrar) => (
        <button type="button" onClick={cerrar} className="bg-primary text-primary-foreground w-full rounded-md px-3 py-2 text-sm font-medium">
          {'Volver a la mesa'}
        </button>
      )}
    >
      <ComoSeJuega cartasOscuras={cartasOscuras} />
    </Hoja>
  )
}

/**
 * The comodín gallery, over the felt (Phase 70).
 *
 * The same grid the `/comodines` page shows, in the shape the rules use, led
 * by the faces this ronda dealt — the question a player has mid-ronda is
 * «which photo is a comodín right now?», and the rest of the gallery is the
 * answer to a question nobody at the table is asking yet. A partida without
 * comodines has none in play, and shows the gallery as it is.
 */
function Comodines({
  galeria,
  enJuego,
  onCerrar,
}: {
  galeria: readonly string[]
  /** An array, not the map's iterator: a render may run twice. */
  enJuego: readonly string[]
  onCerrar: () => void
}) {
  const caras = ordenarGaleria(galeria, enJuego)

  return (
    <Hoja
      titulo="Los comodines"
      detalle={`${caras.length} ${caras.length === 1 ? 'cara' : 'caras'}`}
      onCerrar={onCerrar}
      pie={(cerrar) => (
        <button type="button" onClick={cerrar} className="bg-primary text-primary-foreground w-full rounded-md px-3 py-2 text-sm font-medium">
          {'Volver a la mesa'}
        </button>
      )}
    >
      <GaleriaDeComodines caras={caras} />
    </Hoja>
  )
}

/**
 * The whole descarte, top card first. Only the top card is playable — this
 * changes no rule, it just spares the memory of what everyone already saw.
 */
function PilaDeDescarte({
  cartas,
  onCerrar,
}: {
  cartas: readonly Card[]
  onCerrar: () => void
}) {
  const desdeArriba = [...cartas].reverse()

  return (
    <Hoja titulo="El descarte" detalle={`de arriba hacia abajo · ${cartas.length}`} onCerrar={onCerrar}>
        <div className="flex flex-wrap items-start gap-1.5 pb-4">
          {desdeArriba.map((card, indice) => (
            <div key={card.id} className="relative">
              <Carta card={card} size="sm" />
              {indice === 0 && (
                <span className="text-muted-foreground absolute -bottom-4 left-1/2 -translate-x-1/2 text-[9px] tracking-wide uppercase">
                  arriba
                </span>
              )}
            </div>
          ))}
        </div>
    </Hoja>
  )
}

/**
 * Everything public that happened this ronda, newest first — every line under
 * the Phase 22 rule: only what everybody was entitled to see.
 */
function HistorialDeRonda({
  historia,
  nombres,
  asiento,
  onCerrar,
}: {
  historia: readonly Relato[]
  nombres: readonly string[]
  /** Which seat is reading: your own moves come back in second person. */
  asiento: number
  onCerrar: () => void
}) {
  const recientesPrimero = [...historia].reverse()

  return (
    <Hoja titulo="Lo que ha pasado" detalle="lo último primero" onCerrar={onCerrar}>
        <ol className="text-sm">
          {recientesPrimero.length === 0 && (
            <li className="text-muted-foreground py-1">
              Todavía no pasa nada en esta ronda.
            </li>
          )}
          {recientesPrimero.map((relato, indice) => (
            <li
              key={historia.length - indice}
              className="border-border/60 border-b py-1.5 last:border-0"
            >
              {contarRelato(relato, nombres, asiento)}
            </li>
          ))}
        </ol>
    </Hoja>
  )
}

/** The grupos set aside for a bajada, small enough to sit above the hand. */
function Apartadas({
  juego,
  mano,
}: {
  juego: ReturnType<typeof useMesa>
  mano: readonly Card[]
}) {
  if (juego.propuestas.length === 0) return null

  return (
    // Wraps: with three grupos set aside it is wider than the room over the
    // hand, and it must grow upward rather than over the buttons.
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-[10px] tracking-wide text-tinta-tenue uppercase">
        Vas a bajar
      </span>
      {juego.propuestas.map((propuesta, index) => (
        <button
          key={index}
          type="button"
          onClick={() => juego.soltarGrupo(index)}
          title="Quitar este grupo"
          className="flex items-center gap-1 rounded-md bg-black/40 px-1 py-0.5 ring-1 ring-white/10 hover:bg-black/60"
        >
          {cartasDe(propuesta, mano).map((card) => (
            <Carta key={card.id} card={card} size="xs" className="-ml-1 first:ml-0" />
          ))}
          <span className="text-[10px] text-tinta-tenue">✕</span>
        </button>
      ))}
    </span>
  )
}

/**
 * Arranging your hand. Always available — it changes nothing about the game, so
 * there is no reason to lock it to your turn.
 *
 * Icons, not words: as text these controls wrapped into three rows on a real
 * phone and pushed the table into a strip. Each one still says its name to a
 * finger held on it and to a screen reader.
 */
function AccionesDeMano({ juego }: { juego: ReturnType<typeof useMesa> }) {
  const haySeleccion = juego.seleccion.length > 0

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {haySeleccion && (
        <div className="flex gap-px overflow-hidden rounded-full ring-1 ring-white/10">
          <BotonDeMano
            onClick={() => juego.moverCartas('izquierda')}
            etiqueta="Mover las cartas seleccionadas a la izquierda"
            sinBorde
          >
            <ArrowLeft className="size-3.5" aria-hidden />
          </BotonDeMano>
          <BotonDeMano
            onClick={() => juego.moverCartas('derecha')}
            etiqueta="Mover las cartas seleccionadas a la derecha"
            sinBorde
          >
            <ArrowRight className="size-3.5" aria-hidden />
          </BotonDeMano>
        </div>
      )}

      {haySeleccion && (
        <BotonDeMano
          onClick={juego.fijarSeleccion}
          etiqueta="Fijar: deja estas cartas juntas, acomodar no las mueve"
        >
          <Lock className="size-3.5" aria-hidden />
        </BotonDeMano>
      )}

      <BotonDeMano
        onClick={() => juego.acomodarMano('pintas')}
        etiqueta="Acomodar por pintas — mantenlo presionado y lo que robes se acomoda solo"
        activo={juego.acomodoActivo === 'pintas'}
      >
        <Spade className="size-3.5" aria-hidden />
      </BotonDeMano>
      <BotonDeMano
        onClick={() => juego.acomodarMano('numeros')}
        etiqueta="Acomodar por números — mantenlo presionado y lo que robes se acomoda solo"
        activo={juego.acomodoActivo === 'numeros'}
      >
        <ArrowUp01 className="size-3.5" aria-hidden />
      </BotonDeMano>
    </div>
  )
}

function BotonDeMano({
  onClick,
  etiqueta,
  sinBorde,
  activo,
  children,
}: {
  onClick: () => void
  etiqueta: string
  sinBorde?: boolean
  /** A latched toggle: pressed stays pressed, and the styling says so. */
  activo?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      aria-pressed={activo}
      className={cn(
        'p-[0.3rem] text-tinta-suave transition-colors',
        !sinBorde && 'rounded-full ring-1 ring-white/10',
        activo ? 'bg-amber-400 text-amber-950' : 'bg-black/45 hover:bg-black/60',
      )}
    >
      {children}
    </button>
  )
}

/**
 * The turn's actions, in the bottom-right corner where the thumb already is,
 * and in the same order every turn so the corner can be used without reading.
 */
function Controles({ juego }: { juego: ReturnType<typeof useMesa> }) {
  const { vista: ronda, esTuTurno } = juego
  if (!ronda || !esTuTurno || ronda.fase !== 'act') return null

  const seleccionadas = juego.seleccionadas.length

  // An escalera ronda (Phase 48): no Armar, no Bajarme — the whole hand is
  // the escalera, and one button lays it down once it is one.
  if (ronda.contrato.escalera) {
    return (
      <div className="controles flex w-24 flex-col gap-1.5">
        <Boton onClick={juego.bajarEscalera} disabled={!juego.escaleraLista} principal>
          Bajar escalera
        </Boton>
        <Boton onClick={juego.descartar} disabled={seleccionadas !== 1} principal>
          Botar
        </Boton>
        {seleccionadas > 0 && <Boton onClick={juego.limpiarSeleccion}>Quitar</Boton>}
      </div>
    )
  }

  return (
    <div className="controles flex w-24 flex-col gap-1.5">
      {!juego.yaBajado && (
        <>
          <Boton onClick={juego.apartarGrupo} disabled={seleccionadas < 3}>
            Armar ({seleccionadas})
          </Boton>
          <Boton
            onClick={juego.bajarse}
            disabled={!juego.contratoCompleto}
            principal
          >
            Bajarme
          </Boton>
        </>
      )}

      <Boton onClick={juego.descartar} disabled={seleccionadas !== 1} principal>
        Botar
      </Boton>

      {seleccionadas > 0 && (
        <Boton onClick={juego.limpiarSeleccion}>Quitar</Boton>
      )}
    </div>
  )
}

function Boton({
  onClick,
  disabled,
  principal,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  principal?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        // The second redesign: a slab with a lip that goes down when pressed,
        // like every button you commit with across Mazo; the colours are
        // Carioca's own.
        'min-h-[2.375rem] rounded-xl px-3 text-[0.8125rem] font-bold whitespace-nowrap transition-[transform,box-shadow] duration-75 enabled:active:translate-y-[2px] disabled:shadow-none',
        // The turn's moves are the one thing on the table meant to be
        // pressed, and they look it: amber and raised, like the chips of
        // the game rather than like a form's buttons (Phase 46).
        // Not yet possible reads as grey, not as a faded amber: a dimmed
        // gold looks like a mistake rather than like «not yet».
        disabled
          ? 'bg-stone-900/70 text-tinta-tenue ring-1 ring-white/10'
          : principal
            ? 'bg-linear-to-b from-amber-300 to-amber-500 text-amber-950 shadow-[0_3px_0_#92400e,0_6px_12px_-4px_rgba(0,0,0,0.6)] active:shadow-[0_1px_0_#92400e]'
            : 'bg-stone-900/85 text-tinta ring-1 ring-white/15 shadow-[0_3px_0_rgba(0,0,0,0.6)] active:shadow-[0_1px_0_rgba(0,0,0,0.6)]',
      )}
    >
      {children}
    </button>
  )
}

/**
 * «Te toca» (Phase 150): it drops onto the middle of the felt with a little
 * weight, holds a breath, and lifts away — the «Tu turno» badge by the hand
 * is what stays. Keyed by the turn, so each one arrives anew; it never
 * takes a tap.
 */
function TeToca() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <span className="te-toca titulo rounded-full bg-stone-100 px-6 py-2 text-3xl text-stone-900 shadow-[0_4px_0_rgb(0_0_0/0.35),0_14px_30px_rgb(0_0_0/0.45)]">
        Te toca
      </span>
    </div>
  )
}

/**
 * The end, told before it is counted (Phase 150): who won drops onto the
 * screen with weight — confetti when it is you, or at the end of a partida
 * — holds, and lifts away onto the table and the marcador. A tap skips it.
 */
function Festejo({
  titulo,
  detalle,
  rotulo,
  confeti,
  grande = false,
  sonido,
  onFin,
}: {
  titulo: string
  detalle?: string
  rotulo?: string
  confeti: boolean
  /** The end of a partida: bigger, longer, a trophy. */
  grande?: boolean
  sonido?: Sonido
  onFin: () => void
}) {
  const [saliendo, setSaliendo] = useState(false)
  const fin = useRef(onFin)
  useEffect(() => {
    fin.current = onFin
  })
  useEffect(() => {
    if (sonido) sonar(sonido, { en: 350 })
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const sale = window.setTimeout(() => setSaliendo(true), quieto ? 1200 : grande ? 2600 : 1900)
    return () => window.clearTimeout(sale)
  }, [sonido, grande])
  useEffect(() => {
    if (!saliendo) return
    const t = window.setTimeout(() => fin.current(), 320)
    return () => window.clearTimeout(t)
  }, [saliendo])

  return (
    <div
      role="status"
      onClick={() => setSaliendo(true)}
      className={cn(
        'sala fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-3 px-6 text-center',
        saliendo ? 'festejo-sale' : 'festejo-fondo',
      )}
    >
      <div className="relative flex flex-col items-center gap-3">
        {confeti && <Confeti piezas={grande ? 72 : 40} />}
        {grande && <Trophy className="festejo-trofeo size-14 text-stone-100" aria-hidden />}
        {rotulo && <p className="rotulo festejo-detalle text-tinta-suave">{rotulo}</p>}
        <h1 className={cn('titulo festejo-titulo text-stone-50', grande ? 'text-5xl' : 'text-4xl')}>{titulo}</h1>
        {detalle && <p className="festejo-detalle text-tinta-suave max-w-xs text-balance">{detalle}</p>}
      </div>
      <p className="festejo-detalle text-tinta-tenue absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] text-xs">Toca para seguir</p>
    </div>
  )
}

/**
 * A ronda has ended. Who went out, what it cost everyone, and where that leaves
 * the partida — held until whoever is at the phone says to deal the next one.
 */
function FinDeRonda({
  partida,
  resumen,
  nombres,
  asiento,
  seAcabo,
  cartasOscuras,
  seed,
  galeriaDeComodines,
  onSiguiente,
  onSalir,
}: {
  partida: VistaDePartida
  resumen: MarcadorDeRonda
  nombres: readonly string[]
  /** Which seat is reading this — «¿ganaste?» has no answer without it. */
  asiento: number
  seAcabo: boolean
  /** The deck in use, so the snapshot is dealt from the same one as the table. */
  cartasOscuras: boolean
  seed: string
  galeriaDeComodines: readonly string[]
  onSiguiente: () => void
  onSalir: () => void
}) {
  const ganaste = resumen.ganador === asiento
  const tablas = resumen.ganador === 'nadie'
  const tuyos = resumen.puntos[asiento]

  /**
   * The mesa comes first, and the score after it (Phase 42). A ronda used to
   * end straight onto the scoreboard, so nobody ever saw the table that had
   * just been won — least of all the grupo the last card went to. A partida
   * saved before the snapshot existed has no mesa to show and goes straight
   * to the score, as it always did.
   */
  const [paso, setPaso] = useState<'mesa' | 'puntaje'>(
    resumen.mesa ? 'mesa' : 'puntaje',
  )
  // Before the mesa and the score, the moment itself (Phase 150).
  const [festejando, setFestejando] = useState(true)
  const festejo = festejando && (
    <Festejo
      rotulo={resumen.contrato.nombre}
      titulo={tablas ? 'Tablas' : ganaste ? '¡Ganaste la ronda!' : `Ganó ${nombres[resumen.ganador as number]}`}
      detalle={
        tablas
          ? 'El mazo se agotó: nadie salió.'
          : ganaste
            ? 'Te quedaste sin cartas primero.'
            : `Te quedaste con ${tuyos} punto${tuyos === 1 ? '' : 's'} en la mano.`
      }
      confeti={ganaste}
      sonido={ganaste ? 'acierto' : undefined}
      onFin={() => setFestejando(false)}
    />
  )

  if (paso === 'mesa' && resumen.mesa) {
    return (
      <>
      {festejo}
      <MesaFinal
        resumen={resumen}
        nombres={nombres}
        asiento={asiento}
        cartasOscuras={cartasOscuras}
        seed={seed}
        reparto={partida.historial.length - 1}
        galeriaDeComodines={galeriaDeComodines}
        onSeguir={() => setPaso('puntaje')}
      />
      </>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-12">
      {festejo}
      <div className="flex flex-col gap-2">
        <p className="rotulo">
          {resumen.contrato.nombre}
        </p>
        <h1 className="titulo text-4xl">
          {tablas
            ? 'Tablas: nadie ganó'
            : ganaste
              ? '¡Ganaste la ronda!'
              : `Ganó ${nombres[resumen.ganador as number]}`}
        </h1>
        <p className="text-muted-foreground">
          {tablas
            ? `El mazo se agotó por última vez. Todos suman su mano: la tuya costó ${tuyos} punto${tuyos === 1 ? '' : 's'}.`
            : ganaste
              ? 'Te quedaste sin cartas primero.'
              : `Te quedaste con ${tuyos} punto${tuyos === 1 ? '' : 's'} en la mano.`}
        </p>
      </div>

      <Marcador
        partida={partida}
        nombres={nombres}
        destacar={partida.historial.length - 1}
        siguiente
        yo={partida.asiento}
      />

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onSiguiente}
          autoFocus
          className="boton"
        >
          {seAcabo ? 'Ver el resultado' : 'Siguiente reparto'}
        </button>
        {resumen.mesa && (
          <button
            type="button"
            onClick={() => setPaso('mesa')}
            className="text-muted-foreground self-center text-xs underline"
          >
            Volver a ver la mesa
          </button>
        )}
        <button
          type="button"
          onClick={onSalir}
          className="text-muted-foreground self-center text-xs underline"
        >
          Empezar otra partida
        </button>
      </div>
    </main>
  )
}

/**
 * The mesa as the ronda left it, with the cards that closed it marked.
 *
 * Drawn from the snapshot the engine keeps rather than from a live ronda:
 * there is no live ronda to draw: the next one was dealt in the same move.
 * The grupos are unlabelled here for the same reason they are unlabelled on
 * the felt — once it is down it belongs to the table — and the gold answers
 * the question ownership would not: *which one did the last card go to?*
 */
function MesaFinal({
  resumen,
  nombres,
  asiento,
  cartasOscuras,
  seed,
  reparto,
  galeriaDeComodines,
  onSeguir,
}: {
  resumen: MarcadorDeRonda
  nombres: readonly string[]
  asiento: number
  cartasOscuras: boolean
  seed: string
  /** Which ronda this was, for the faces its comodines wore. */
  reparto: number
  galeriaDeComodines: readonly string[]
  onSeguir: () => void
}) {
  // The faces of the ronda that just ended, not of the one already dealt
  // behind it: a snapshot should look like the table it is a picture of.
  const caras = useMemo(
    () => carasDeRonda({ imagenes: galeriaDeComodines, seed, ronda: reparto }),
    [galeriaDeComodines, seed, reparto],
  )

  const cierre = new Set(resumen.cierre ?? [])
  const grupos = (resumen.mesa ?? []).flatMap((suyos, seat) =>
    suyos.map((grupo, indice) => ({ grupo, seat, indice })),
  )
  // A won table is as crowded as the live one was a move ago, and shrinks the
  // same way (Phase 45) — so the snapshot fits on the screen that took it.
  const apretada = escalaDeMesa(grupos.length)
  const tablas = resumen.ganador === 'nadie'
  const ganaste = resumen.ganador === asiento

  return (
    <CarasDeComodinProvider value={caras}>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-8">
        <div className="flex flex-col gap-1">
          <p className="rotulo">
            {resumen.contrato.nombre}
          </p>
          <h1 className="titulo text-3xl">
            {tablas
              ? 'Tablas: nadie ganó'
              : ganaste
                ? '¡Ganaste la ronda!'
                : `Ganó ${nombres[resumen.ganador as number]}`}
          </h1>
          <p className="text-muted-foreground text-sm">
            {tablas
              ? 'Así quedó la mesa cuando se agotó el mazo.'
              : cierre.size > 0
                ? 'Salió poniendo lo que está en dorado.'
                : 'Salió botando su última carta; la mesa quedó así.'}
          </p>
        </div>

        {/* The same felt the table has, so the snapshot reads as the table
            and not as a report about it. */}
        <div
          className={cn(
            'flex max-h-[55vh] flex-wrap items-start justify-center gap-2 overflow-y-auto rounded-xl bg-stone-950 p-3',
            cartasOscuras && 'cartas-oscuras',
          )}
          style={
            {
              // Outside `.cancha` there is no `--carta-md` to take a ratio
              // of, so the crowding is applied to the card's own fallback.
              '--carta-xs': `calc(2.75rem * ${apretada.carta / RATIO_XS})`,
            } as React.CSSProperties
          }
        >
          {grupos.length === 0 ? (
            <span className="py-6 text-sm text-tinta-tenue">
              Nadie alcanzó a bajarse.
            </span>
          ) : (
            grupos.map(({ grupo, seat, indice }) => (
              <GrupoEnMesa
                key={`${seat}-${indice}`}
                grupo={grupo}
                doradas={cierre}
                compacto={apretada.compacto}
              />
            ))
          )}
        </div>

        <button
          type="button"
          onClick={onSeguir}
          autoFocus
          className="boton"
        >
          Ver el puntaje
        </button>
      </main>
    </CarasDeComodinProvider>
  )
}

function FinDePartida({
  partida,
  nombres,
  asiento,
  seed,
  onOtra,
}: {
  partida: VistaDePartida
  nombres: readonly string[]
  /** Which seat is reading this. */
  asiento: number
  seed: string
  onOtra: () => void
}) {
  const ganadores = partida.ganadores ?? []
  const ganaste = ganadores.includes(asiento)
  // The partida's end is celebrated before its marcador (Phase 150).
  const [festejando, setFestejando] = useState(true)

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-12">
      {festejando && (
        <Festejo
          grande
          rotulo={`Se acabaron los ${partida.config.contratos.length} contratos`}
          titulo={ganaste ? '¡Ganaste la partida!' : `Gana${ganadores.length > 1 ? 'n' : ''} ${ganadores.map((seat) => nombres[seat]).join(' y ')}`}
          detalle={ganaste ? 'Menos puntos que nadie.' : 'Menos puntos que nadie en la mesa.'}
          confeti
          sonido={ganaste ? 'acierto' : 'fin'}
          onFin={() => setFestejando(false)}
        />
      )}
      <div className="flex flex-col gap-2">
        <h1 className="titulo text-4xl">
          {ganaste ? '¡Ganaste!' : 'Se acabó'}
        </h1>
        <p className="text-muted-foreground">
          {ganaste
            ? 'Menos puntos que nadie.'
            : `Gana${ganadores.length > 1 ? 'n' : ''} ${ganadores
                .map((seat) => nombres[seat])
                .join(' y ')}.`}
        </p>
      </div>

      <Marcador partida={partida} nombres={nombres} yo={partida.asiento} />

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onOtra}
          className="boton"
        >
          Otra partida
        </button>
        <p className="text-muted-foreground text-center font-mono text-xs">{seed}</p>
      </div>
    </main>
  )
}

/**
 * Who to call each seat. The lobby's aliases when there is a lobby; your own
 * alias for your seat, which the lobby also knows but which survives a table
 * dealt without one.
 */
export const nombres = (
  jugadores: number,
  asiento: number,
  tu?: string | null,
  deAsientos?: readonly string[],
): string[] =>
  Array.from({ length: jugadores }, (_, seat) =>
    seat === asiento
      ? (tu ?? deAsientos?.[seat] ?? 'Tú')
      : (deAsientos?.[seat] ?? nombrePorDefecto(seat)),
  )

function cartasDe(propuesta: Propuesta, hand: readonly Card[]): Card[] {
  const porId = new Map(hand.map((card) => [card.id, card]))
  return propuesta.cardIds
    .map((id) => porId.get(id))
    .filter((card): card is Card => Boolean(card))
}
