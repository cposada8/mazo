'use client'

/**
 * The lobby (Phase 33).
 *
 * Everyone at a code polls this screen and sees the same table filling up.
 * The host owns the rules — contracts, comodines, the clocks — and everyone
 * owns their own alias. Sitting down happens by itself on arrival: you came
 * here with a code, which is what asking for a seat means.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronDown,
  Copy,
  Crown,
  Loader2,
  Play,
  Plus,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Ficha } from '@/components/carrera/comun'
import { useIdentidad } from '@/components/identidad'
import { BOTS, NOMBRE_DE_NIVEL, type Nivel, botPorId } from '@/lib/bots'
import { botDeJuego, botPorDefecto, botsDeJuego } from '@/lib/bots-de-juego'
import { ASIENTOS, type Juego, NOMBRE_CORTO_DE_JUEGO, esDeAdivinar, tieneBots } from '@/lib/juegos'
import {
  DIFICULTADES,
  type Dificultad,
  LARGOS_CAMINO,
  MAX_CAMINOS,
  MIN_CAMINOS,
  NOMBRE_DE_DIFICULTAD,
  OPCIONES_DE_CAMINOS,
  PAR_DE,
} from '@/lib/engine/camino/opciones'
import {
  DIGITOS,
  JUGADORES_DE_DUELO,
  MAX_NUMEROS,
  MIN_NUMEROS,
  MIN_JUGADORES_PUESTAS,
  MODOS_PF,
  MODOS_PF_EN_LOBBY,
  NOMBRE_DE_MODO_PF,
  OPCIONES_DE_NUMEROS,
  type ModoPF,
} from '@/lib/engine/puntoyfama/opciones'
import {
  LARGOS,
  MAX_MINUTOS,
  MAX_PALABRAS,
  MIN_MINUTOS,
  MIN_PALABRAS,
  MODOS_PALABRAS,
  OPCIONES_DE_MINUTOS,
  OPCIONES_DE_PALABRAS,
  OPCIONES_DE_VIDAS,
  OPCIONES_DE_CASTIGO,
  MIN_CASTIGO,
  MAX_CASTIGO,
  OPCIONES_DE_ESPERA,
  MAX_ESPERA,
} from '@/lib/engine/palabras/opciones'
import { OPCIONES_DE_BALAS } from '@/lib/engine/mentiroso'
import {
  CATALOGO,
  type PartidaConfig,
  LIMITES_DE_REBARAJADAS,
  type LimiteDeRebarajadas,
  limiteDeRebarajadas,
} from '@/lib/engine'
import {
  type Accion,
  type RespuestaDeLobby,
  type VistaDeLobby,
  actuar,
  leerLobby,
  mensajeDeLobby,
} from '@/lib/lobby'
import { detalleDeRebarajadas, textoDeRebarajadas } from '@/lib/rebarajadas'
import { semillaAleatoria } from '@/lib/semilla'
import { cn } from '@/lib/utils'

/** How often a lobby asks the server whether anything changed. */
const MS_ENTRE_CONSULTAS = 2000

/** Seconds per human turn on offer. 45 is the default the owner chose. */
export const SEGUNDOS_POR_TURNO = [30, 45, 60, 90, 120] as const
const SEGUNDOS_BOT = [1, 2, 3, 5] as const
const BAJADAS = ['libre', 'estricta'] as const
type Bajada = (typeof BAJADAS)[number]

export function Lobby({
  codigo,
  onEmpezar,
  onSalir,
  onAlBot,
}: {
  codigo: string
  /** Called when the deal lands, with everything the table needs. */
  onEmpezar: (vista: VistaDeLobby) => void
  /** Leaving before the deal: the seat simply goes, and the others close up. */
  onSalir: () => void
  /**
   * Punto y Fama's bot (Phase 115): leave this table for the phone-only game
   * where the bot guesses your number — no partida, no code.
   */
  onAlBot?: () => void
}) {
  const { identidad } = useIdentidad()
  const clienteDeConsultas = useQueryClient()
  const [aviso, setAviso] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  /** One definition, used by the poll and by every optimistic write. */
  const clave = useMemo(
    () => ['lobby', codigo, identidad?.secreto],
    [codigo, identidad?.secreto],
  )

  const consulta = useQuery({
    queryKey: clave,
    enabled: Boolean(identidad),
    refetchInterval: MS_ENTRE_CONSULTAS,
    // Keep asking with the tab in the background: somebody waiting for
    // friends to arrive will be doing something else while they wait.
    refetchIntervalInBackground: true,
    queryFn: () => leerLobby(codigo, identidad!.secreto),
  })

  const respuesta = consulta.data
  const vista = respuesta?.ok ? respuesta.vista : null
  const partida = vista?.partida ?? null

  const mutacion = useMutation({
    mutationFn: (accion: Accion) => actuar(codigo, identidad!.secreto, accion),
    /**
     * Show the change before the server has agreed to it.
     *
     * Choosing the rules used to be local state and felt like it; going
     * through the server made every tap wait a round trip, which on a phone
     * is a checkbox that hesitates. The host is the only one who may change
     * these, so there is nothing to lose a race with — and the poll is
     * cancelled first, or an answer already in flight would put the old
     * value straight back.
     */
    onMutate: async (accion: Accion) => {
      if (accion.tipo !== 'ajustes') return
      await clienteDeConsultas.cancelQueries({ queryKey: clave })

      const previa = clienteDeConsultas.getQueryData<RespuestaDeLobby>(clave)
      if (!previa?.ok) return { previa }

      clienteDeConsultas.setQueryData(clave, {
        ...previa,
        vista: {
          ...previa.vista,
          partida: {
            ...previa.vista.partida,
            ...(accion.config ? { config: accion.config } : {}),
            ...(accion.segundosPorTurno !== undefined
              ? { segundosPorTurno: accion.segundosPorTurno }
              : {}),
            ...(accion.segundosBot !== undefined
              ? { segundosBot: accion.segundosBot }
              : {}),
            ...(accion.palabras !== undefined ? { palabras: accion.palabras } : {}),
            ...(accion.largo !== undefined ? { largo: accion.largo } : {}),
            ...(accion.modo !== undefined ? { modo: accion.modo } : {}),
            ...(accion.minutos !== undefined ? { minutos: accion.minutos } : {}),
            ...(accion.vidas !== undefined ? { vidas: accion.vidas } : {}),
            ...(accion.castigo !== undefined ? { castigo: accion.castigo } : {}),
            ...(accion.espera !== undefined ? { espera: accion.espera } : {}),
            ...(accion.encadenadas !== undefined ? { encadenadas: accion.encadenadas } : {}),
            ...(accion.pistas !== undefined ? { pistas: accion.pistas } : {}),
            ...(accion.pasar !== undefined ? { pasar: accion.pasar } : {}),
            ...(accion.verDescarte !== undefined
              ? { verDescarte: accion.verDescarte }
              : {}),
            ...(accion.verHistorial !== undefined
              ? { verHistorial: accion.verHistorial }
              : {}),
          },
        },
      } satisfies RespuestaDeLobby)

      return { previa }
    },
    onError: (_error, _accion, contexto) => {
      // The server never heard it: put back exactly what was on screen.
      if (contexto?.previa) clienteDeConsultas.setQueryData(clave, contexto.previa)
      setAviso('No se pudo cambiar eso. Intenta otra vez.')
    },
    onSuccess: (respuesta) => {
      if (respuesta.ok) {
        setAviso(null)
        clienteDeConsultas.setQueryData(clave, respuesta)
      } else {
        setAviso(mensajeDeLobby(respuesta.code))
        void consulta.refetch()
      }
    },
  })

  /**
   * Arriving with a code *is* asking for a seat, so sitting down needs no
   * button. Runs once, when the first read comes back saying you have no seat
   * — and only while the lobby is still open. The latch is a ref rather than
   * state: nothing renders differently because we asked, and a second poll
   * must not fire a second request.
   */
  const pedido = useRef(false)
  useEffect(() => {
    if (pedido.current || !identidad || !partida) return
    if (vista?.asiento !== null) return
    // A guessing race also takes latecomers while it runs — not a duel, nor
    // «cada uno pone uno», whose secrets are set by those already in.
    const carrera =
      esDeAdivinar(partida.juego) && partida.modo !== 'duelo' && partida.modo !== 'puestas' && partida.modo !== 'pareja'
    const abierta = partida.fase === 'lobby' || (carrera && partida.fase === 'jugando')
    if (!abierta) return
    pedido.current = true
    mutacion.mutate({ tipo: 'unirse', alias: identidad.alias })
  }, [identidad, partida, vista, mutacion])

  // The deal has landed — for everyone at the table, not just whoever pressed.
  useEffect(() => {
    if (!vista || vista.asiento === null) return
    const enMarcha =
      vista.partida.fase === 'jugando' ||
      (esDeAdivinar(vista.partida.juego) && vista.partida.fase === 'terminada')
    if (enMarcha) {
      onEmpezar(vista)
    }
  }, [vista, onEmpezar])

  if (consulta.isPending) return <Cargando />

  if (respuesta && !respuesta.ok) {
    return <NoExiste mensaje={mensajeDeLobby(respuesta.code)} />
  }
  if (!partida || !vista) return <Cargando />

  const yo = partida.asientos.find((asiento) => asiento.indice === vista.asiento)
  const soyHost = Boolean(yo?.esHost)
  const humanos = partida.asientos.filter((asiento) => !asiento.esBot)
  const juego = partida.juego
  const asientosDelJuego = ASIENTOS[juego]
  const esDuelo = juego === 'puntoyfama' && partida.modo === 'duelo'
  // «Cada uno pone uno» (Phases 113–114): two people at least.
  const esPuestas = esDeAdivinar(juego) && partida.modo === 'puestas'
  // «Camino a dos» (Phase 145): exactly two, like the duel.
  const esPareja = juego === 'camino' && partida.modo === 'pareja'
  // A duel is exactly two people (Phase 104).
  const puedeEmpezar = esDuelo || esPareja
    ? humanos.length === JUGADORES_DE_DUELO
    : esPuestas
      ? humanos.length >= MIN_JUGADORES_PUESTAS
      : partida.asientos.length >= asientosDelJuego.min

  const ajustar = (cambio: Partial<Omit<Accion & { tipo: 'ajustes' }, 'tipo'>>) =>
    mutacion.mutate({ tipo: 'ajustes', ...cambio })

  const alternarContrato = (id: string) => {
    const encendidos = new Set(partida.config.contratos.map((c) => c.id))
    if (encendidos.has(id)) encendidos.delete(id)
    else encendidos.add(id)
    const contratos = CATALOGO.filter((contrato) => encendidos.has(contrato.id))
    if (contratos.length === 0) return
    ajustar({ config: { ...partida.config, contratos } satisfies PartidaConfig })
  }

  // Phase 50: all at once. A partida needs at least one reparto, so «ninguno»
  // leaves the first one on.
  const todosLosContratos = (todos: boolean) =>
    ajustar({
      config: {
        ...partida.config,
        contratos: todos ? CATALOGO : CATALOGO.slice(0, 1),
      } satisfies PartidaConfig,
    })

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onSalir}
          className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1.5 text-sm font-medium"
        >
          <span className="boton-hud size-8">
            <ChevronLeft className="size-4" aria-hidden />
          </span>
          Salir de la partida
        </button>
        <h1 className="titulo text-4xl">
          La mesa de {NOMBRE_CORTO_DE_JUEGO[juego]}
        </h1>
        {juego === 'puntoyfama' && (
          <span className="flex gap-4">
            <Link
              href="/como-se-juega/punto-y-fama"
              className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
            >
              Cómo se juega Punto y Fama
            </Link>
            <Link
              href="/estadisticas?juego=puntoyfama"
              className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
            >
              Tus estadísticas
            </Link>
          </span>
        )}
        {juego === 'camino' && (
          <Link
            href="/como-se-juega/camino"
            className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
          >
            Cómo se juega Camino de palabras
          </Link>
        )}
        {juego === 'palabras' && (
          <span className="flex gap-4">
            <Link
              href="/como-se-juega/palabras"
              className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
            >
              Cómo se juega Palabras
            </Link>
            <Link
              href="/estadisticas?juego=palabras"
              className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
            >
              Tus estadísticas
            </Link>
          </span>
        )}
        {juego === 'mentiroso' && (
          <Link
            href="/como-se-juega/mentiroso"
            className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-2"
          >
            Cómo se juega el Mentiroso
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(partida.codigo)
            setCopiado(true)
            setTimeout(() => setCopiado(false), 1500)
          }}
          className="naipe mt-1 flex flex-col items-center gap-3 rounded-2xl px-4 pt-4 pb-3.5"
        >
          <span className="naipe-tenue text-xs font-semibold">Código para invitar</span>
          <span className="flex gap-1.5" aria-label={partida.codigo}>
            {[...partida.codigo].map((letra, i) => (
              <span
                key={i}
                aria-hidden
                className="ficha sube flex h-14 w-11 items-center justify-center font-mono text-3xl font-bold"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {letra}
              </span>
            ))}
          </span>
          <span className="naipe-tenue flex items-center gap-1.5 text-xs font-medium">
            {copiado ? (
              <>
                <Check className="size-3.5 shrink-0" aria-hidden /> Copiado
              </>
            ) : (
              <>
                <Copy className="size-3.5 shrink-0" aria-hidden /> Toca para copiar
              </>
            )}
          </span>
          <span className="sr-only">Copiar el código</span>
        </button>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="rotulo">
          En la mesa · {partida.asientos.length}
        </h2>
        <ul className="flex flex-col gap-2">
          {partida.asientos.map((asiento) => (
            <li
              key={asiento.indice}
              className="bg-card sube flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm"
            >
              <span className="relative shrink-0">
                <Ficha asiento={asiento.indice} nombre={asiento.alias} className="size-10 text-sm" />
                {asiento.esBot && (
                  <span className="bg-background text-muted-foreground absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full border">
                    <Bot className="size-3" aria-hidden />
                  </span>
                )}
              </span>
              {asiento.esBot ? (
                <QuienJuega
                  juego={juego}
                  bot={asiento.bot}
                  puedeElegir={soyHost}
                  onElegir={(bot) =>
                    mutacion.mutate({ tipo: 'cambiarBot', indice: asiento.indice, bot })
                  }
                />
              ) : (
                <span className="flex-1 truncate">
                  {asiento.alias}
                  {asiento.indice === vista.asiento && (
                    <span className="text-muted-foreground"> · tú</span>
                  )}
                </span>
              )}
              {asiento.esHost && (
                <Crown className="text-muted-foreground size-3.5" aria-hidden />
              )}
              {soyHost && asiento.esBot && partida.asientos.length > asientosDelJuego.min && (
                <button
                  type="button"
                  onClick={() => mutacion.mutate({ tipo: 'quitar', indice: asiento.indice })}
                  aria-label={`Quitar a ${asiento.alias}`}
                  className="text-muted-foreground hover:text-foreground -mr-1 p-1"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
          {Array.from(
            { length: Math.max(0, Math.min(asientosDelJuego.max, 6) - partida.asientos.length) },
            (_, i) => (
              <li
                key={`libre-${i}`}
                aria-hidden
                className="text-muted-foreground/70 flex items-center gap-3 rounded-2xl border border-dashed px-3 py-2.5 text-sm"
              >
                <span className="size-10 shrink-0 rounded-full border-2 border-dashed" />
                Asiento libre
              </li>
            ),
          )}
        </ul>

        {soyHost && tieneBots(juego) && partida.asientos.length < asientosDelJuego.max && (
          <button
            type="button"
            onClick={() => mutacion.mutate({ tipo: 'bot', bot: botPorDefecto(juego).id })}
            className="boton boton-suave min-h-11 text-sm"
          >
            <Plus className="size-4" aria-hidden />
            Agregar un bot
          </button>
        )}
      </section>

      {juego === 'puntoyfama' && onAlBot && (
        <button
          type="button"
          onClick={onAlBot}
          className="border-input hover:bg-accent -mt-3 flex items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors"
        >
          <Bot className="size-4 shrink-0" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Contra el bot</span>
            <span className="text-muted-foreground text-xs">
              Al revés: piensas un número y el bot lo adivina. Sin código ni nadie más; dejas esta mesa.
            </span>
          </span>
        </button>
      )}

      {juego === 'camino' ? (
        soyHost ? (
          <AjustesCamino
            partida={partida}
            onModo={(modo) => ajustar({ modo })}
            onCaminos={(palabras) => ajustar({ palabras })}
            onLargo={(largo) => ajustar({ largo })}
            onDificultad={(dificultad) => ajustar({ dificultad })}
            onMinutos={(minutos) => ajustar({ minutos })}
            onEspera={(espera) => ajustar({ espera })}
            onPistas={(pistas) => ajustar({ pistas })}
          />
        ) : (
          <section className="text-muted-foreground flex flex-col gap-1 text-sm">
            <h2 className="rotulo text-foreground">Lo que escogió el host</h2>
            <p>
              {partida.modo === 'pareja'
                ? 'A dos: cada uno pone una palabra'
                : partida.modo === 'tiempo'
                  ? `Tiempo límite: ${partida.minutos} min`
                  : `${partida.palabras} ${partida.palabras === 1 ? 'camino' : 'caminos'}`}
              {' · '}
              {partida.modo === 'pareja' ? '' : `${NOMBRE_DE_DIFICULTAD[partida.dificultad as Dificultad] ?? 'Media'} · `}palabras de {partida.largo} letras
              {partida.pistas ? ' · con pistas' : ' · sin pistas'}
            </p>
          </section>
        )
      ) : juego === 'puntoyfama' ? (
        soyHost ? (
          <AjustesPuntoYFama
            partida={partida}
            onModo={(modo) => ajustar({ modo })}
            onDigitos={(largo) => ajustar({ largo })}
            onNumeros={(palabras) => ajustar({ palabras })}
            onMinutos={(minutos) => ajustar({ minutos })}
            onEspera={(espera) => ajustar({ espera })}
          />
        ) : (
          <section className="text-muted-foreground flex flex-col gap-1 text-sm">
            <h2 className="rotulo text-foreground">Lo que escogió el host</h2>
            <p>
              {NOMBRE_DE_MODO_PF[partida.modo as ModoPF]} · números de {partida.largo} cifras
              {partida.modo === 'tiempo'
                ? ` · ${partida.minutos} min`
                : partida.modo === 'duelo' || partida.modo === 'puestas'
                  ? ''
                  : ` · ${partida.palabras} ${partida.palabras === 1 ? 'número' : 'números'}`}
            </p>
          </section>
        )
      ) : juego === 'palabras' ? (
        soyHost ? (
          <AjustesPalabras
            partida={partida}
            onPalabras={(palabras) => ajustar({ palabras })}
            onLargo={(largo) => ajustar({ largo })}
            onModo={(modo) => ajustar({ modo })}
            onMinutos={(minutos) => ajustar({ minutos })}
            onVidas={(vidas) => ajustar({ vidas })}
            onCastigo={(castigo) => ajustar({ castigo })}
            onEspera={(espera) => ajustar({ espera })}
            onEncadenadas={(encadenadas) => ajustar({ encadenadas })}
          />
        ) : (
          <section className="text-muted-foreground flex flex-col gap-1 text-sm">
            <h2 className="rotulo text-foreground">Lo que escogió el host</h2>
            <p>
              {partida.modo === 'tiempo'
                ? `Tiempo límite: ${partida.minutos} min, ${partida.vidas ? `${partida.vidas} ${partida.vidas === 1 ? 'vida' : 'vidas'}` : 'sin vidas'}, palabras de ${partida.largo} letras`
                : partida.modo === 'puestas'
                  ? `Cada uno pone una palabra de ${partida.largo} letras para los demás, ${partida.castigo ? `+${partida.castigo} min por palabra fallada` : 'sin castigo'}, ${partida.espera ? `se espera ${partida.espera} min al resto` : 'se espera a todos'}`
                  : `${partida.palabras} palabras de ${partida.largo} letras, ${partida.castigo ? `+${partida.castigo} min por palabra fallada` : 'sin castigo'}, ${partida.espera ? `se espera ${partida.espera} min al resto` : 'se espera a todos'}`}
              {partida.encadenadas && ' · encadenadas'}
            </p>
          </section>
        )
      ) : juego === 'mentiroso' ? (
        soyHost ? (
          <AjustesMentiroso
            partida={partida}
            onSegundosPorTurno={(segundosPorTurno) => ajustar({ segundosPorTurno })}
            onSegundosBot={(segundosBot) => ajustar({ segundosBot })}
            onBalas={(balas) => ajustar({ balas })}
          />
        ) : (
          <ResumenMentiroso partida={partida} />
        )
      ) : soyHost ? (
        <Ajustes
          partida={partida}
          onContrato={alternarContrato}
          onTodos={todosLosContratos}
          onComodines={(comodines) =>
            ajustar({ config: { ...partida.config, comodines } })
          }
          onBajada={(bajada) => ajustar({ config: { ...partida.config, bajada } })}
          onRebarajadas={(rebarajadas) =>
            ajustar({ config: { ...partida.config, rebarajadas } })
          }
          onSegundosPorTurno={(segundosPorTurno) => ajustar({ segundosPorTurno })}
          onSegundosBot={(segundosBot) => ajustar({ segundosBot })}
          onVerDescarte={(verDescarte) => ajustar({ verDescarte })}
          onVerHistorial={(verHistorial) => ajustar({ verHistorial })}
        />
      ) : (
        <ResumenDeAjustes partida={partida} />
      )}

      {/* Passing and coming back (Phase 135): the three races, never against the clock, chained or in a duel. */}
      {esDeAdivinar(juego) && sePuedePasarEn(partida) && (
        soyHost ? (
          <Interruptor
            titulo="Pasar"
            detalle={
              partida.pasar
                ? 'Cada uno puede dejar una a un lado, seguir con la siguiente y volver a ella cuando quiera, con sus intentos.'
                : 'Sin pasar: cada una se juega en orden, hasta terminarla.'
            }
            activo={partida.pasar}
            onCambiar={(pasar) => ajustar({ pasar })}
          />
        ) : partida.pasar ? (
          <p className="text-muted-foreground -mb-2 text-sm">Se puede pasar y volver.</p>
        ) : null
      )}

      {aviso && (
        <p className="text-destructive text-sm" role="alert">
          {aviso}
        </p>
      )}

      {soyHost ? (
        <div className="sticky bottom-0 -mx-6 mt-auto flex flex-col gap-2 bg-linear-to-t from-background from-70% to-transparent px-6 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={!puedeEmpezar || mutacion.isPending}
            onClick={() =>
              mutacion.mutate({ tipo: 'empezar', seed: semillaAleatoria() })
            }
            className="boton flex items-center justify-center gap-2 text-lg"
          >
            <Play className="size-5 fill-current" aria-hidden />
            {esDuelo ? 'Empezar el duelo' : esDeAdivinar(juego) ? 'Empezar la carrera' : 'Repartir'}
          </button>
          {esPareja ? (
            <p className="text-muted-foreground text-xs">
              {humanos.length === 2
                ? 'Al empezar, cada uno escribe en secreto una palabra. Si hay camino entre las dos, juegan de la tuya a la del invitado.'
                : `Camino a dos es de exactamente dos personas: ${humanos.length < 2 ? 'invita a alguien con el código' : 'sobra gente en la mesa'}.`}
            </p>
          ) : esDuelo ? (
            <p className="text-muted-foreground text-xs">
              {humanos.length === JUGADORES_DE_DUELO
                ? 'Al empezar, cada uno escribe en secreto el número que el otro tiene que adivinar.'
                : `El duelo es de exactamente dos personas: ${humanos.length < JUGADORES_DE_DUELO ? 'invita a alguien con el código' : 'sobra gente en la mesa'}.`}
            </p>
          ) : esPuestas ? (
            <p className="text-muted-foreground text-xs">
              {humanos.length >= MIN_JUGADORES_PUESTAS
                ? `Al empezar, cada uno escribe en secreto ${juego === 'palabras' ? 'una palabra' : 'un número'} para los demás, y adivina ${humanos.length === 2 ? `${juego === 'palabras' ? 'la' : 'el'} del otro` : `${juego === 'palabras' ? 'las' : 'los'} ${humanos.length - 1} de los otros`}. Una vez empezada no entra nadie más.`
                : 'Hacen falta al menos dos personas: invita a alguien con el código.'}
            </p>
          ) : esDeAdivinar(juego) ? (
            <p className="text-muted-foreground text-xs">
              Invita con el código: se puede entrar incluso con la carrera andando,
              pero el reloj es el mismo para todos.
            </p>
          ) : humanos.length > 1 && (
            <p className="text-muted-foreground text-xs">
              Con más de una persona la partida la lleva el servidor: cada quien
              ve solo su mano, y la mesa avanza aunque cierres la página.
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Esperando a que {partida.asientos.find((a) => a.esHost)?.alias ?? 'el host'}{' '}
          {esDeAdivinar(juego) ? 'dé la partida…' : 'reparta…'}
        </p>
      )}
    </main>
  )
}

/**
 * A bot seat: which personality is playing it, and — for the host — a way to
 * change it.
 *
 * The name shown is the bot's own, because at this table that is the only
 * thing a bot could be called, and the line under it is what it does. Everyone
 * else reads the same two lines without the picker: knowing who you are up
 * against is not a privilege of the host.
 */
const NIVELES: readonly Nivel[] = ['facil', 'normal', 'dificil']

function QuienJuega({
  juego,
  bot,
  puedeElegir,
  onElegir,
}: {
  juego: Juego
  bot: string | null
  puedeElegir: boolean
  onElegir: (bot: string) => void
}) {
  // El Mentiroso's bots have no levels yet (Phase 78): a flat list, no group.
  if (juego !== 'carioca') {
    const quien = botDeJuego(juego, bot)
    const todos = botsDeJuego(juego)
    return (
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {puedeElegir && todos.length > 1 ? (
          <select
            value={quien.id}
            onChange={(evento) => onElegir(evento.target.value)}
            aria-label={`Quién juega en este asiento, ahora ${quien.nombre}`}
            className="w-full truncate rounded-sm bg-transparent"
          >
            {todos.map((otro) => (
              <option key={otro.id} value={otro.id}>
                {otro.nombre}
              </option>
            ))}
          </select>
        ) : (
          <span className="truncate">{quien.nombre}</span>
        )}
        <span className="text-muted-foreground truncate text-xs">{quien.descripcion}</span>
      </span>
    )
  }

  const quien = botPorId(bot)

  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      {puedeElegir ? (
        <span className="relative flex items-center">
          <select
            value={quien.id}
            onChange={(evento) => onElegir(evento.target.value)}
            aria-label={`Quién juega en este asiento, ahora ${quien.nombre}`}
            className="focus-visible:ring-ring w-full appearance-none truncate rounded-sm bg-transparent pr-5 focus-visible:ring-2 focus-visible:outline-none"
          >
            {/* Grouped by level (Phase 57), easiest first. */}
            {NIVELES.filter((nivel) => BOTS.some((otro) => otro.nivel === nivel)).map(
              (nivel) => (
                <optgroup key={nivel} label={NOMBRE_DE_NIVEL[nivel]}>
                  {BOTS.filter((otro) => otro.nivel === nivel).map((otro) => (
                    <option key={otro.id} value={otro.id}>
                      {otro.nombre}
                    </option>
                  ))}
                </optgroup>
              ),
            )}
          </select>
          <ChevronDown
            className="text-muted-foreground pointer-events-none absolute right-0 size-3.5"
            aria-hidden
          />
        </span>
      ) : (
        <span className="truncate">{quien.nombre}</span>
      )}
      <span className="text-muted-foreground truncate text-xs">
        <span className="font-medium">{NOMBRE_DE_NIVEL[quien.nivel]}</span> · {quien.descripcion}
      </span>
    </span>
  )
}

export function Ajustes({
  partida,
  onContrato,
  onTodos,
  onComodines,
  onBajada,
  onRebarajadas,
  onSegundosPorTurno,
  onSegundosBot,
  onVerDescarte,
  onVerHistorial,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
  onContrato: (id: string) => void
  /** Every reparto on, or only the first — a partida needs at least one. */
  onTodos: (todos: boolean) => void
  onComodines: (comodines: boolean) => void
  onBajada: (bajada: Bajada) => void
  onRebarajadas: (limite: LimiteDeRebarajadas) => void
  onSegundosPorTurno: (segundos: number) => void
  onSegundosBot: (segundos: number) => void
  onVerDescarte: (ver: boolean) => void
  onVerHistorial: (ver: boolean) => void
}) {
  const encendidos = new Set(partida.config.contratos.map((c) => c.id))
  const todos = CATALOGO.every((contrato) => encendidos.has(contrato.id))
  const soloElPrimero = encendidos.size === 1 && encendidos.has(CATALOGO[0].id)

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="rotulo">
            Los repartos
          </h2>
          <div className="flex gap-1 text-xs">
            <button
              type="button"
              onClick={() => onTodos(true)}
              disabled={todos}
              className="hover:bg-accent rounded-md border px-2.5 py-1 transition-colors disabled:opacity-40"
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => onTodos(false)}
              disabled={soloElPrimero}
              title="Deja solo el primero: la partida necesita al menos un reparto"
              className="hover:bg-accent rounded-md border px-2.5 py-1 transition-colors disabled:opacity-40"
            >
              Ninguno
            </button>
          </div>
        </div>
        <ul className="flex flex-col gap-px overflow-hidden rounded-lg border">
          {CATALOGO.map((contrato, i) => {
            const activo = encendidos.has(contrato.id)
            return (
              <li key={contrato.id}>
                <button
                  type="button"
                  onClick={() => onContrato(contrato.id)}
                  aria-pressed={activo}
                  className="bg-card hover:bg-accent flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors"
                >
                  {/* The tick is what says "on" — a filled square alone reads
                      as neither, which is exactly how it was misread. */}
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded border text-xs',
                      activo
                        ? 'bg-primary text-primary-foreground border-transparent'
                        : 'border-muted-foreground/40',
                    )}
                  >
                    {activo ? '✓' : ''}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{i + 1}</span>
                  <span className={cn('flex-1', !activo && 'text-muted-foreground')}>
                    {contrato.nombre}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <Interruptor
        titulo="Con comodines"
        detalle="Sin ellos, el mazo se reparte sin ningún comodín."
        activo={partida.config.comodines}
        onCambiar={onComodines}
      />

      {/* Phase 47. Two named options rather than a switch: «estricta» off
          does not say what the other way is, and both are real ways the
          game is played. */}
      <Escogencia
        titulo="Cómo se baja"
        detalle={
          (partida.config.bajada ?? 'libre') === 'estricta'
            ? 'Exactamente 3 cartas por trío y 4 por escala al bajarse. Las demás se ponen después.'
            : 'Un trío con 3 o más cartas y una escala con 4 o más.'
        }
        opciones={BAJADAS}
        valor={partida.config.bajada ?? 'libre'}
        etiqueta={(bajada) => (bajada === 'libre' ? 'Libre' : 'Estricta')}
        onCambiar={onBajada}
      />

      {/* Phase 74. Seven buttons on a phone: the numbers, and ∞ for «sin
          límite» — the sentence under them says it in words. */}
      <Escogencia
        titulo="Veces que se revuelve el mazo"
        detalle={detalleDeRebarajadas(limiteDeRebarajadas(partida.config.rebarajadas))}
        opciones={LIMITES_DE_REBARAJADAS}
        valor={limiteDeRebarajadas(partida.config.rebarajadas)}
        etiqueta={(limite) => (limite === 'sinLimite' ? '∞' : String(limite))}
        onCambiar={onRebarajadas}
      />

      <Escogencia
        titulo="Tiempo por jugada"
        detalle="Si se acaba, se roba del mazo y se bota una carta al azar."
        opciones={SEGUNDOS_POR_TURNO}
        valor={partida.segundosPorTurno}
        onCambiar={onSegundosPorTurno}
      />

      <Escogencia
        titulo="Los bots piensan"
        opciones={SEGUNDOS_BOT}
        valor={partida.segundosBot}
        onCambiar={onSegundosBot}
      />

      <Interruptor
        titulo="Se puede revisar el descarte"
        detalle="Apágalo si recordar debe ser parte del juego."
        activo={partida.verDescarte}
        onCambiar={onVerDescarte}
      />

      <Interruptor
        titulo="Se puede releer lo que pasó"
        activo={partida.verHistorial}
        onCambiar={onVerHistorial}
      />
    </section>
  )
}

/**
 * El Mentiroso's settings (Phase 78). It has no rule to choose — the rules
 * are the game's standard form, the owner's word — only two clocks: how long
 * a person has to play, and how long a bot thinks. A play is open to a call
 * until the next one lands (the owner, 2026-11-05), so these two are also how
 * long anyone has to say «¡Mentiroso!».
 */
function AjustesMentiroso({
  partida,
  onSegundosPorTurno,
  onSegundosBot,
  onBalas,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
  onSegundosPorTurno: (segundos: number) => void
  onSegundosBot: (segundos: number) => void
  onBalas: (balas: number) => void
}) {
  return (
    <section className="flex flex-col gap-5">
      <Escogencia
        titulo="Balas por jugador"
        detalle="Decir «¡Mentiroso!» gasta una bala. Si era mentira la recuperas; si era verdad, la pierdes. Sin balas no puedes acusar."
        opciones={OPCIONES_DE_BALAS}
        valor={partida.balas}
        etiqueta={(n) => String(n)}
        onCambiar={onBalas}
      />
      <Escogencia
        titulo="Tiempo por jugada"
        detalle="Se puede decir «¡Mentiroso!» hasta que juega el siguiente. Si se te acaba el tiempo, se juega una carta al azar por ti."
        opciones={SEGUNDOS_POR_TURNO}
        valor={partida.segundosPorTurno}
        onCambiar={onSegundosPorTurno}
      />
      <Escogencia
        titulo="Los bots piensan"
        opciones={SEGUNDOS_BOT}
        valor={partida.segundosBot}
        onCambiar={onSegundosBot}
      />
    </section>
  )
}

/**
 * Punto y Fama's settings (Phase 101): the way to play, the digits, then how
 * many numbers (and how long to wait for the rest) or how many minutes. A
 * duel has nothing more to choose: each player sets the other's number.
 */
function AjustesPuntoYFama({
  partida,
  onModo,
  onDigitos,
  onNumeros,
  onMinutos,
  onEspera,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
  onModo: (modo: ModoPF) => void
  onDigitos: (digitos: number) => void
  onNumeros: (numeros: number) => void
  onMinutos: (minutos: number) => void
  onEspera: (minutos: number) => void
}) {
  const modo = partida.modo as ModoPF
  return (
    <section className="flex flex-col gap-5">
      <Escogencia
        titulo="Modalidad"
        detalle={
          modo === 'puestas'
            ? 'Cada uno le pone un número a los demás y adivina el de todos los otros. Gana quien usa menos intentos en total. Con dos, es el duelo.'
            : modo === 'duelo'
            ? 'Dos personas: cada una le pone un número a la otra. Gana quien lo adivina en menos intentos.'
            : modo === 'tiempo'
              ? 'Gana quien adivina más números antes de que se acabe el tiempo.'
              : 'Los mismos números, en el mismo orden, para todos. Gana quien los adivina todos primero.'
        }
        opciones={modo === 'duelo' ? MODOS_PF : MODOS_PF_EN_LOBBY}
        valor={modo}
        etiqueta={(m) =>
          m === 'palabras' ? 'Números' : m === 'tiempo' ? 'Tiempo' : m === 'puestas' ? 'Cada uno pone uno' : 'Duelo'
        }
        onCambiar={onModo}
      />
      <Escogencia
        titulo="Cifras"
        detalle="Sin cifras repetidas; el 0 puede ir primero."
        opciones={DIGITOS}
        valor={partida.largo as (typeof DIGITOS)[number]}
        etiqueta={(n) => String(n)}
        onCambiar={onDigitos}
      />
      {modo === 'palabras' && (
        <>
          <NumeroConAtajos
            titulo="Cuántos números"
            atajos={OPCIONES_DE_NUMEROS}
            valor={partida.palabras}
            min={MIN_NUMEROS}
            max={MAX_NUMEROS}
            unidad="números"
            onCambiar={onNumeros}
          />
          <NumeroConAtajos
            titulo="Cuánto se espera al resto"
            detalle={
              partida.espera
                ? `La carrera se cierra ${partida.espera} min después de que llegue el primero.`
                : 'Sin límite: todos pueden seguir llegando después de que alguien gane.'
            }
            atajos={OPCIONES_DE_ESPERA}
            valor={partida.espera}
            min={0}
            max={MAX_ESPERA}
            unidad="minutos de espera"
            etiqueta={(n) => (n === 0 ? '∞' : `${n}`)}
            onCambiar={onEspera}
          />
        </>
      )}
      {modo === 'tiempo' && (
        <NumeroConAtajos
          titulo="Minutos"
          atajos={OPCIONES_DE_MINUTOS}
          valor={partida.minutos}
          min={MIN_MINUTOS}
          max={MAX_MINUTOS}
          unidad="minutos"
          onCambiar={onMinutos}
        />
      )}
    </section>
  )
}

/**
 * Camino de palabras' settings (Phase 125): ladders or time, how many
 * ladders or minutes, and the difficulty — which is par.
 */
function AjustesCamino({
  partida,
  onModo,
  onCaminos,
  onLargo,
  onDificultad,
  onMinutos,
  onEspera,
  onPistas,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
  onModo: (modo: 'palabras' | 'tiempo' | 'pareja') => void
  onPistas: (pistas: boolean) => void
  onCaminos: (caminos: number) => void
  onLargo: (largo: number) => void
  onDificultad: (dificultad: Dificultad) => void
  onMinutos: (minutos: number) => void
  onEspera: (minutos: number) => void
}) {
  const modo = partida.modo === 'tiempo' || partida.modo === 'pareja' ? partida.modo : 'palabras'
  const dificultad = (DIFICULTADES as readonly string[]).includes(partida.dificultad)
    ? (partida.dificultad as Dificultad)
    : 'media'
  const [min, max] = PAR_DE[dificultad]
  return (
    <section className="flex flex-col gap-5">
      <Escogencia
        titulo="Modalidad"
        detalle={
          modo === 'tiempo'
            ? 'Gana quien completa más caminos antes de que se acabe el tiempo.'
            : modo === 'pareja'
              ? 'Para dos: cada uno pone una palabra, la búsqueda revisa que haya camino entre ellas y juegan de la palabra del host a la del invitado. Gana quien usa menos pasos; si empatan, quien llegó antes.'
              : 'Los mismos caminos, en el mismo orden, para todos. Gana quien usa menos pasos sobre el par en total; si empatan, quien llegó antes.'
        }
        opciones={['palabras', 'tiempo', 'pareja'] as const}
        valor={modo}
        etiqueta={(m) => (m === 'palabras' ? 'Caminos' : m === 'tiempo' ? 'Tiempo' : 'A dos')}
        onCambiar={onModo}
      />
      <Escogencia
        titulo="Letras"
        detalle={
          partida.largo === 4
            ? 'Como el ejemplo de Carroll: CASA, COSA, COTA.'
            : partida.largo === 6
              ? 'Caminos más largos, con palabras más raras en Difícil.'
              : partida.largo === 7
                ? 'Las más largas: muchos caminos pasan por participios, CONTADO, CANTADO.'
                : 'Las que más se conectan entre sí.'
        }
        opciones={LARGOS_CAMINO}
        valor={(LARGOS_CAMINO as readonly number[]).includes(partida.largo) ? (partida.largo as (typeof LARGOS_CAMINO)[number]) : 5}
        etiqueta={(n) => String(n)}
        onCambiar={onLargo}
      />
      {modo !== 'pareja' && (
      <Escogencia
        titulo="Dificultad"
        detalle={`El camino más corto tiene de ${min} a ${max} pasos.`}
        opciones={DIFICULTADES}
        valor={dificultad}
        etiqueta={(d) => NOMBRE_DE_DIFICULTAD[d]}
        onCambiar={onDificultad}
      />
      )}
      {modo !== 'tiempo' ? (
        <>
          {modo === 'palabras' && (
          <NumeroConAtajos
            titulo="Cuántos caminos"
            atajos={OPCIONES_DE_CAMINOS}
            valor={partida.palabras}
            min={MIN_CAMINOS}
            max={MAX_CAMINOS}
            unidad="caminos"
            onCambiar={onCaminos}
          />
          )}
          <NumeroConAtajos
            titulo="Cuánto se espera al resto"
            detalle={
              partida.espera
                ? `La carrera se cierra ${partida.espera} min después de que llegue el primero.`
                : 'Sin límite: todos pueden seguir llegando después de que alguien gane.'
            }
            atajos={OPCIONES_DE_ESPERA}
            valor={partida.espera}
            min={0}
            max={MAX_ESPERA}
            unidad="minutos de espera"
            etiqueta={(n) => (n === 0 ? '∞' : `${n}`)}
            onCambiar={onEspera}
          />
        </>
      ) : (
        <NumeroConAtajos
          titulo="Minutos"
          atajos={OPCIONES_DE_MINUTOS}
          valor={partida.minutos}
          min={MIN_MINUTOS}
          max={MAX_MINUTOS}
          unidad="minutos"
          onCambiar={onMinutos}
        />
      )}
      <Interruptor
        titulo="Pistas"
        detalle={
          partida.pistas
            ? 'Cada jugador puede pedir pistas: cuántos pasos le faltan, qué letra cambiar, qué palabra probar. Cada una suma 1.'
            : 'Sin pistas: cada uno encuentra el camino solo.'
        }
        activo={partida.pistas}
        onCambiar={onPistas}
      />
    </section>
  )
}

/**
 * Palabras' settings: the way to race (Phase 89), then how many words or how
 * many minutes, and how long the words are.
 */
function AjustesPalabras({
  partida,
  onPalabras,
  onLargo,
  onModo,
  onMinutos,
  onVidas,
  onCastigo,
  onEspera,
  onEncadenadas,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
  onPalabras: (palabras: number) => void
  onLargo: (largo: number) => void
  onModo: (modo: 'palabras' | 'tiempo' | 'puestas') => void
  onMinutos: (minutos: number) => void
  onVidas: (vidas: number) => void
  onCastigo: (minutos: number) => void
  onEspera: (minutos: number) => void
  onEncadenadas: (encadenadas: boolean) => void
}) {
  return (
    <section className="flex flex-col gap-5">
      <Escogencia
        titulo="Modalidad"
        detalle={
          partida.modo === 'tiempo'
            ? 'Gana quien resuelve más palabras antes de que se acabe el tiempo.'
            : partida.modo === 'puestas'
              ? 'Cada uno escribe una palabra para los demás y adivina las de todos los otros. Gana quien termina primero.'
              : 'Gana quien termina primero todas las palabras.'
        }
        opciones={MODOS_PALABRAS}
        valor={partida.modo === 'tiempo' || partida.modo === 'puestas' ? partida.modo : 'palabras'}
        etiqueta={(modo) =>
          modo === 'tiempo' ? 'Tiempo límite' : modo === 'puestas' ? 'Cada uno pone una' : 'Palabras límite'
        }
        onCambiar={onModo}
      />
      {partida.modo === 'tiempo' ? (
        <NumeroConAtajos
          titulo="Minutos"
          detalle="Las mismas palabras, en el mismo orden, para todos: cada uno llega hasta donde alcance."
          atajos={OPCIONES_DE_MINUTOS}
          valor={partida.minutos}
          min={MIN_MINUTOS}
          max={MAX_MINUTOS}
          unidad="minutos"
          onCambiar={onMinutos}
        />
      ) : null}
      {partida.modo === 'tiempo' && (
        <Escogencia
          titulo="Vidas"
          detalle={
            partida.vidas
              ? 'Cada palabra que no adivinas cuesta una vida. Sin vidas, se acaba tu carrera y te quedas con las que resolviste.'
              : 'Sin vidas: puedes fallar todas las que quieras hasta que se acabe el tiempo.'
          }
          opciones={OPCIONES_DE_VIDAS}
          valor={partida.vidas as (typeof OPCIONES_DE_VIDAS)[number]}
          etiqueta={(n) => (n === 0 ? '∞' : String(n))}
          onCambiar={onVidas}
        />
      )}
      {partida.modo === 'tiempo' || partida.modo === 'puestas' ? null : (
        <NumeroConAtajos
          titulo="Cuántas palabras"
          detalle="Las mismas palabras, en el mismo orden, para todos."
          atajos={OPCIONES_DE_PALABRAS}
          valor={partida.palabras}
          min={MIN_PALABRAS}
          max={MAX_PALABRAS}
          unidad="palabras"
          onCambiar={onPalabras}
        />
      )}
      {partida.modo !== 'tiempo' && (
        <NumeroConAtajos
          titulo="Castigo por palabra fallada"
          detalle={
            partida.castigo
              ? `Si no adivinas una palabra, se suman ${partida.castigo} ${partida.castigo === 1 ? 'minuto' : 'minutos'} a tu tiempo.`
              : 'Sin castigo: fallar una palabra no suma tiempo.'
          }
          atajos={OPCIONES_DE_CASTIGO}
          valor={partida.castigo}
          min={MIN_CASTIGO}
          max={MAX_CASTIGO}
          unidad="minutos de castigo"
          etiqueta={(n) => (n === 0 ? 'Sin' : `${n} min`)}
          onCambiar={onCastigo}
        />
      )}
      {partida.modo !== 'tiempo' && (
        <NumeroConAtajos
          titulo="Cuánto se espera al resto"
          detalle={
            partida.espera
              ? `La carrera se cierra ${partida.espera} ${partida.espera === 1 ? 'minuto' : 'minutos'} después de que llegue el primero, aunque falte gente.`
              : 'Sin límite: todos pueden seguir llegando después de que alguien gane.'
          }
          atajos={OPCIONES_DE_ESPERA}
          valor={partida.espera}
          min={0}
          max={MAX_ESPERA}
          unidad="minutos de espera"
          etiqueta={(n) => (n === 0 ? '∞' : `${n}`)}
          onCambiar={onEspera}
        />
      )}
      <Interruptor
        titulo="Encadenadas"
        detalle="Cada palabra empieza con la anterior ya jugada como primer intento: te quedan cinco."
        activo={partida.encadenadas}
        onCambiar={onEncadenadas}
      />
      {LARGOS.length > 1 && (
        <Escogencia
          titulo="Letras por palabra"
          opciones={LARGOS}
          valor={partida.largo as (typeof LARGOS)[number]}
          etiqueta={(n) => String(n)}
          onCambiar={onLargo}
        />
      )}
    </section>
  )
}

function ResumenMentiroso({
  partida,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
}) {
  return (
    <section className="text-muted-foreground flex flex-col gap-1 text-sm">
      <h2 className="rotulo text-foreground">
        Lo que escogió el host
      </h2>
      <p>
        {partida.balas} {partida.balas === 1 ? 'bala' : 'balas'} por jugador ·{' '}
        {partida.segundosPorTurno} s por jugada · los bots piensan {partida.segundosBot} s
      </p>
    </section>
  )
}

function ResumenDeAjustes({
  partida,
}: {
  partida: NonNullable<VistaDeLobby['partida']>
}) {
  return (
    <section className="text-muted-foreground flex flex-col gap-1 text-sm">
      <h2 className="rotulo text-foreground">
        Lo que escogió el host
      </h2>
      <p>
        {partida.config.contratos.length} repartos ·{' '}
        {partida.config.comodines ? 'con comodines' : 'sin comodines'} ·{' '}
        {partida.config.bajada === 'estricta' ? 'bajada estricta' : 'bajada libre'} ·{' '}
        {textoDeRebarajadas(limiteDeRebarajadas(partida.config.rebarajadas))} ·{' '}
        {partida.segundosPorTurno} s por jugada
      </p>
    </section>
  )
}

function Interruptor({
  titulo,
  detalle,
  activo,
  onCambiar,
}: {
  titulo: string
  detalle?: string
  activo: boolean
  onCambiar: (activo: boolean) => void
}) {
  return (
    <label className="border-input hover:bg-accent flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors">
      {/* A real checkbox: the platform draws it, so on and off are never a
          question of what our own square happens to mean. */}
      <input
        type="checkbox"
        checked={activo}
        onChange={() => onCambiar(!activo)}
        className="size-4 shrink-0 accent-current"
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm">{titulo}</span>
        {detalle && <span className="text-muted-foreground text-xs">{detalle}</span>}
      </span>
    </label>
  )
}

function Escogencia<T extends string | number>({
  titulo,
  detalle,
  opciones,
  valor,
  etiqueta = (opcion) => `${opcion}s`,
  onCambiar,
}: {
  titulo: string
  detalle?: string
  opciones: readonly T[]
  valor: T
  /** How an option reads on its button. Seconds, unless told otherwise. */
  etiqueta?: (opcion: T) => string
  onCambiar: (valor: T) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="rotulo">
        {titulo}
      </h2>
      <div className="flex gap-2">
        {opciones.map((opcion) => (
          <button
            key={opcion}
            type="button"
            onClick={() => onCambiar(opcion)}
            aria-pressed={opcion === valor}
            className={cn(
              'border-input flex-1 rounded-md border py-2 text-sm tabular-nums transition-colors',
              opcion === valor
                ? 'bg-primary text-primary-foreground border-primary'
                : 'hover:bg-accent',
            )}
          >
            {etiqueta(opcion)}
          </button>
        ))}
      </div>
      {detalle && <p className="text-muted-foreground text-xs">{detalle}</p>}
    </div>
  )
}

/**
 * A number with shortcuts (Phase 87): the usual values as buttons, and a box
 * to type any other — 7, 23. The box shows the value when no shortcut is it,
 * and only sends a number inside the range; anything else says so and goes
 * back to what was there.
 */
function NumeroConAtajos({
  titulo,
  detalle,
  atajos,
  valor,
  min,
  max,
  unidad,
  etiqueta = (valor) => String(valor),
  onCambiar,
}: {
  titulo: string
  detalle?: string
  atajos: readonly number[]
  valor: number
  min: number
  max: number
  /** What the number counts, for the error and the box's label. */
  unidad: string
  /** How a shortcut reads on its button; the number itself by default. */
  etiqueta?: (valor: number) => string
  onCambiar: (valor: number) => void
}) {
  const [error, setError] = useState<string | null>(null)
  const esAtajo = atajos.includes(valor)

  const confirmar = (campo: HTMLInputElement) => {
    const texto = campo.value.trim()
    if (texto === '' || (esAtajo && texto === '')) return
    const n = Number(texto)
    if (!Number.isInteger(n) || n < min || n > max) {
      setError(`Escribe un número entero de ${min} a ${max}.`)
      campo.value = esAtajo ? '' : String(valor)
      return
    }
    setError(null)
    if (n !== valor) onCambiar(n)
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="rotulo">
        {titulo}
      </h2>
      <div className="flex gap-2">
        {atajos.map((opcion) => (
          <button
            key={opcion}
            type="button"
            onClick={() => {
              setError(null)
              onCambiar(opcion)
            }}
            aria-pressed={opcion === valor}
            className={cn(
              'border-input min-w-0 flex-1 rounded-md border py-2 text-sm tabular-nums transition-colors',
              opcion === valor
                ? 'bg-primary text-primary-foreground border-primary'
                : 'hover:bg-accent',
            )}
          >
            {etiqueta(opcion)}
          </button>
        ))}
        <input
          // A new value from the server resets what the box shows.
          key={valor}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          defaultValue={esAtajo ? '' : String(valor)}
          placeholder="Otro"
          aria-label={`Otro número de ${unidad}, de ${min} a ${max}`}
          onBlur={(evento) => confirmar(evento.currentTarget)}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter') evento.currentTarget.blur()
          }}
          className={cn(
            'border-input bg-background w-16 shrink-0 rounded-md border py-2 text-center text-sm tabular-nums',
            !esAtajo && 'border-primary ring-primary ring-1',
          )}
        />
      </div>
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : (
        detalle && <p className="text-muted-foreground text-xs">{detalle}</p>
      )}
    </div>
  )
}

function Cargando() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-6 py-12">
      <Loader2 className="text-muted-foreground size-5 animate-spin" aria-hidden />
    </main>
  )
}

function NoExiste({ mensaje }: { mensaje: string }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-6 py-12">
      <h1 className="titulo text-2xl">{mensaje}</h1>
      <Link
        href="/"
        className="boton text-center"
      >
        Volver al inicio
      </Link>
    </main>
  )
}

/** Where «Pasar» is offered (Phase 135): not against the clock, not chained, not in a duel, not a dos (one ladder). */
function sePuedePasarEn(partida: { modo: string; encadenadas: boolean; juego: string }): boolean {
  return partida.modo !== 'tiempo' && partida.modo !== 'duelo' && partida.modo !== 'pareja' && !(partida.juego === 'palabras' && partida.encadenadas)
}

