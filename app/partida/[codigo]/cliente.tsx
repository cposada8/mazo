'use client'

/**
 * Lobby, then table — one URL, because it is one partida (Phase 33/34).
 *
 * Where the partida *lives* is decided by who is sitting at it (the two-homes
 * rule): a table whose only human is the host plays in this browser, so it
 * keeps playing with the signal gone. A table with other people in it belongs
 * to the server, which is the only place two phones can both trust.
 *
 * Both routes end in the same `Tablero`, fed by transports that agree by
 * design — the local one deals from the seed the server settled, which is the
 * same deal, because the engine is deterministic.
 */

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { leerBaraja } from '@/app/jugar/ajustes'
import { Juego, Tablero } from '@/app/jugar/juego'
import { useIdentidad } from '@/components/identidad'
import { MesaMentirosoLocal } from '@/components/mentiroso/local'
import { MesaMentiroso } from '@/components/mentiroso/mesa'
import { TableroPalabras } from '@/components/palabras/tablero'
import { TableroPuntoYFama } from '@/components/puntoyfama/tablero'
import { TableroDuelo } from '@/components/puntoyfama/duelo'
import { ComoSeJuegaPuntoYFama } from '@/components/puntoyfama/reglas'
import { TableroCamino } from '@/components/camino/tablero'
import type { BusquedaEnviada } from '@/components/camino/busqueda'
import { ComoSeJuegaCamino } from '@/components/camino/reglas'
import type { VistaCamino } from '@/lib/engine/camino'
import type { VistaPuntoYFama } from '@/lib/engine/puntoyfama'
import { abandonarPartida, type VistaDeLobby } from '@/lib/lobby'
import { Lobby } from './lobby'
import { useMentirosoRemoto } from './useMentirosoRemoto'
import { usePalabrasRemoto } from './usePalabrasRemoto'
import { useCarreraRemota } from './useCarreraRemota'
import { useDueloRemoto } from './useDueloRemoto'
import { useMesaRemota } from './useMesaRemota'

/**
 * Leaving a dealt partida frees the chair for good (Phase 37): no more cards,
 * no more turns, and nobody waits for you — and no bot takes over, because
 * the point of leaving is that the table stops waiting, not that a stand-in
 * keeps playing your hand.
 *
 * So it asks first. This is the one action here that cannot be taken back,
 * and «Salir» is also what somebody presses meaning "show me the home page".
 */
function useSalir(codigo: string, secreto: string | undefined) {
  const router = useRouter()
  return useCallback(
    async (repartida: boolean, carrera = false) => {
      if (carrera) {
        const seguro = window.confirm(
          'Si sales, dejas la carrera: quedas en la tabla con lo que llevas y ' +
            'nadie te espera.\n\n¿Salir de todos modos?',
        )
        if (!seguro) return
      } else if (repartida) {
        const seguro = window.confirm(
          'Si sales, dejas la partida para siempre: tu puesto queda libre, no ' +
            'te reparten más cartas y los demás siguen sin esperarte. Tu puntaje ' +
            'se queda como está.\n\n¿Salir de todos modos?',
        )
        if (!seguro) return
      }
      if (secreto) await abandonarPartida(codigo, secreto)
      router.push('/')
    },
    [codigo, secreto, router],
  )
}

export function PartidaCliente({
  codigo,
  galeriaDeComodines,
}: {
  codigo: string
  galeriaDeComodines: readonly string[]
}) {
  const [repartida, setRepartida] = useState<VistaDeLobby | null>(null)
  const { identidad } = useIdentidad()
  const salir = useSalir(codigo, identidad?.secreto)
  const router = useRouter()
  // Punto y Fama's bot (Phase 115): the seat goes, as on «Salir», and the
  // phone-only game opens.
  const alBot = async () => {
    if (identidad?.secreto) await abandonarPartida(codigo, identidad.secreto).catch(() => null)
    router.push('/punto-y-fama/bot')
  }

  if (!repartida?.partida.repartida) {
    return (
      <Lobby
        codigo={codigo}
        onEmpezar={setRepartida}
        onSalir={() => void salir(false)}
        onAlBot={() => void alBot()}
      />
    )
  }

  const { partida } = repartida
  const humanos = partida.asientos.filter((asiento) => !asiento.esBot)
  const soloBots = humanos.length <= 1

  // Palabras has one home, the server: it alone holds the answers (Phase 86).
  // Leaving a race asks nothing — your time stays in the ranking.
  // Punto y Fama's tables arrive with Phases 102–104.
  if (partida.juego === 'puntoyfama') {
    return partida.modo === 'duelo' ? (
      <MesaDuelo codigo={codigo} onSalir={() => void salir(false, true)} />
    ) : (
      <MesaPuntoYFama codigo={codigo} onSalir={() => void salir(false, true)} />
    )
  }

  if (partida.juego === 'palabras') {
    return <CarreraDelServidor codigo={codigo} onSalir={() => void salir(false, true)} />
  }

  // Camino de palabras (Phase 125): the shared race, refereed by the server.
  if (partida.juego === 'camino') {
    return <MesaCamino codigo={codigo} onSalir={() => void salir(false, true)} />
  }

  // A Mentiroso partida never reaches Carioca's tables (Phase 78): alone with
  // bots it plays here (Phase 79), with other people the server referees it
  // (Phase 80) — the same split as Carioca's.
  if (partida.juego === 'mentiroso') {
    const nombres = partida.asientos.map((asiento) => asiento.alias)
    return soloBots ? (
      <MesaMentirosoLocal
        seed={partida.seed!}
        jugadores={partida.asientos.length}
        nombres={nombres}
        segundosBot={partida.segundosBot}
        balas={partida.balas}
        onSalir={() => void salir(true)}
      />
    ) : (
      <MesaMentirosoDelServidor codigo={codigo} onSalir={() => void salir(true)} />
    )
  }

  return soloBots ? (
    <MesaLocal
      codigo={codigo}
      vista={repartida}
      galeriaDeComodines={galeriaDeComodines}
      onSalir={() => void salir(true)}
    />
  ) : (
    <MesaDelServidor
      codigo={codigo}
      galeriaDeComodines={galeriaDeComodines}
      onSalir={() => void salir(true)}
    />
  )
}

/** A table of bots: dealt by the server, played here, no connection needed. */
function MesaLocal({
  vista,
  galeriaDeComodines,
  onSalir,
}: {
  codigo: string
  vista: VistaDeLobby
  galeriaDeComodines: readonly string[]
  onSalir: () => void
}) {
  const { partida } = vista

  return (
    <Juego
      key={partida.seed!}
      id={partida.codigo}
      jugadores={partida.asientos.length}
      seed={partida.seed!}
      contratos={partida.config.contratos}
      comodines={partida.config.comodines}
      bajada={partida.config.bajada}
      rebarajadas={partida.config.rebarajadas}
      segundosBot={partida.segundosBot}
      verDescarte={partida.verDescarte}
      verHistorial={partida.verHistorial}
      cartasOscuras={leerBaraja()}
      galeriaDeComodines={galeriaDeComodines}
      nombresDeAsientos={partida.asientos.map((asiento) => asiento.alias)}
      bots={partida.asientos.map((asiento) => asiento.bot)}
      onSalir={onSalir}
    />
  )
}

/** A table with other people at it: the server referees, this polls it. */
function MesaDelServidor({
  codigo,
  galeriaDeComodines,
  onSalir,
}: {
  codigo: string
  galeriaDeComodines: readonly string[]
  onSalir: () => void
}) {
  const { identidad } = useIdentidad()
  const juego = useMesaRemota({ codigo, secreto: identidad?.secreto ?? '' })

  if (!juego.partida) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-6 py-12">
        <p className="text-muted-foreground text-sm">
          {juego.error ? 'No se pudo abrir la mesa.' : 'Abriendo la mesa…'}
        </p>
      </main>
    )
  }

  return (
    <Tablero
      juego={juego}
      jugadores={juego.partida.players}
      seed={juego.partida.seed}
      verDescarte={juego.verDescarte}
      verHistorial={juego.verHistorial}
      cartasOscuras={leerBaraja()}
      galeriaDeComodines={galeriaDeComodines}
      nombresDeAsientos={juego.nombresDeAsientos}
      segundosBot={juego.segundosBot}
      // Only the host's menu gets the buttons (Phase 98); everyone else sees
      // the pace, read-only, and sees it change.
      onSegundosBot={juego.soyHost ? (segundos) => void juego.cambiarRitmo(segundos) : undefined}
      onSalir={onSalir}
    />
  )
}

/** A Mentiroso table among several people: the server is the referee (Phase 80). */
function MesaMentirosoDelServidor({
  codigo,
  onSalir,
}: {
  codigo: string
  onSalir: () => void
}) {
  const { identidad } = useIdentidad()
  const remota = useMentirosoRemoto({ codigo, secreto: identidad?.secreto ?? '' })

  if (!remota.mesa) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-muted-foreground text-sm">
          {remota.perdida ? 'Ya no tienes asiento en esta mesa.' : 'Abriendo la mesa…'}
        </p>
        {remota.perdida && (
          <button
            type="button"
            onClick={onSalir}
            className="border-input hover:bg-accent rounded-md border px-4 py-2 text-sm"
          >
            Salir
          </button>
        )}
      </main>
    )
  }

  const { mesa } = remota
  return (
    <MesaMentiroso
      vista={mesa.vista}
      eventos={mesa.eventos}
      nombres={mesa.asientos.map((asiento) => asiento.alias)}
      plazoHasta={mesa.plazoHasta}
      segundosDelPlazo={mesa.segundosDelPlazo}
      error={remota.error}
      onJugar={remota.onJugar}
      onMentiroso={remota.onMentiroso}
      onCreer={remota.onCreer}
      onSalir={onSalir}
    />
  )
}

/** A Palabras race: always on the server, which holds the words (Phase 86). */
function CarreraDelServidor({ codigo, onSalir }: { codigo: string; onSalir: () => void }) {
  const { identidad } = useIdentidad()
  const remota = usePalabrasRemoto({ codigo, secreto: identidad?.secreto ?? '' })
  const router = useRouter()
  const nombres = useMemo(
    () => new Map((remota.mesa?.asientos ?? []).map((a) => [a.indice, a.alias] as const)),
    [remota.mesa?.asientos],
  )

  if (!remota.mesa) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-muted-foreground text-sm">
          {remota.perdida ? 'Ya no tienes lugar en esta carrera.' : 'Abriendo la carrera…'}
        </p>
        {remota.perdida && (
          <button
            type="button"
            onClick={() => router.push('/')}
            className="border-input hover:bg-accent rounded-md border px-4 py-2 text-sm"
          >
            Volver al inicio
          </button>
        )}
      </main>
    )
  }

  const { mesa } = remota
  const yo = mesa.asientos.find((a) => a.indice === mesa.vista.propio?.asiento)
  return (
    <TableroPalabras
      vista={mesa.vista}
      nombres={nombres}
      soyHost={Boolean(yo?.esHost)}
      enviando={remota.enviando}
      error={remota.error}
      ahora={remota.ahora}
      onEnviar={remota.enviar}
      onPoner={remota.poner}
      onPasar={remota.pasar}
      onCerrar={remota.cerrar}
      onSalir={mesa.vista.cerrada || mesa.vista.propio?.terminoEn != null ? () => router.push('/') : onSalir}
    />
  )
}

/** Punto y Fama, refereed by the server: a race or a duel (Phases 102–104). */
function MesaPuntoYFama({ codigo, onSalir }: { codigo: string; onSalir: () => void }) {
  const { identidad } = useIdentidad()
  const remota = useCarreraRemota<VistaPuntoYFama>({
    codigo,
    secreto: identidad?.secreto ?? '',
    juego: 'puntoyfama',
    campo: 'numero',
  })
  const router = useRouter()
  const nombres = useMemo(
    () => new Map((remota.mesa?.asientos ?? []).map((a) => [a.indice, a.alias] as const)),
    [remota.mesa?.asientos],
  )

  if (!remota.mesa) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-muted-foreground text-sm">
          {remota.perdida ? 'Ya no tienes lugar en esta carrera.' : 'Abriendo la carrera…'}
        </p>
        {remota.perdida && (
          <button type="button" onClick={() => router.push('/')} className="border-input hover:bg-accent rounded-md border px-4 py-2 text-sm">
            Volver al inicio
          </button>
        )}
      </main>
    )
  }

  const { mesa } = remota
  const yo = mesa.asientos.find((a) => a.indice === mesa.vista.propio?.asiento)
  return (
    <TableroPuntoYFama
      vista={mesa.vista}
      nombres={nombres}
      soyHost={Boolean(yo?.esHost)}
      enviando={remota.enviando}
      error={remota.error}
      ahora={remota.ahora}
      onEnviar={remota.enviar}
      onPoner={remota.poner}
      onPasar={remota.pasar}
      onCerrar={remota.cerrar}
      onSalir={mesa.vista.cerrada || mesa.vista.propio?.terminoEn != null ? () => router.push('/') : onSalir}
      reglas={<ComoSeJuegaPuntoYFama />}
      apuntes={codigo}
    />
  )
}

/** Camino de palabras, refereed by the server (Phase 125). */
function MesaCamino({ codigo, onSalir }: { codigo: string; onSalir: () => void }) {
  const { identidad } = useIdentidad()
  const remota = useCarreraRemota<VistaCamino>({
    codigo,
    secreto: identidad?.secreto ?? '',
    juego: 'camino',
    campo: 'palabra',
  })
  const router = useRouter()
  const nombres = useMemo(
    () => new Map((remota.mesa?.asientos ?? []).map((a) => [a.indice, a.alias] as const)),
    [remota.mesa?.asientos],
  )
  if (!remota.mesa) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-muted-foreground text-sm">
          {remota.perdida ? 'Ya no tienes lugar en esta carrera.' : 'Abriendo el camino…'}
        </p>
        {remota.perdida && (
          <button type="button" onClick={() => router.push('/')} className="border-input hover:bg-accent rounded-md border px-4 py-2 text-sm">
            Volver al inicio
          </button>
        )}
      </main>
    )
  }
  const { mesa } = remota
  const yo = mesa.asientos.find((a) => a.indice === mesa.vista.propio?.asiento)
  return (
    <TableroCamino
      vista={mesa.vista}
      nombres={nombres}
      soyHost={Boolean(yo?.esHost)}
      enviando={remota.enviando}
      error={remota.error}
      ahora={remota.ahora}
      onEnviar={remota.enviar}
      onPasar={remota.pasar}
      onCerrar={remota.cerrar}
      onSalir={mesa.vista.cerrada || mesa.vista.propio?.terminoEn != null ? () => router.push('/') : onSalir}
      reglas={<ComoSeJuegaCamino />}
      onPoner={remota.poner}
      onBuscar={async (escalera) => {
        const consulta = new URLSearchParams({ secreto: identidad?.secreto ?? '', escalera })
        const respuesta = await fetch(`/api/partidas/${codigo}/camino/busqueda?${consulta}`)
        const cuerpo = (await respuesta.json()) as
          | { ok: true; busqueda: BusquedaEnviada }
          | { ok: false; code: string }
        if (cuerpo.ok) return cuerpo.busqueda
        return {
          mensaje:
            cuerpo.code === 'NO_TERMINADA'
              ? 'La búsqueda se ve cuando terminas esta escalera.'
              : 'No se pudo traer la búsqueda.',
        }
      }}
    />
  )
}

/** A duel of Punto y Fama (Phase 104): the server holds both numbers. */
function MesaDuelo({ codigo, onSalir }: { codigo: string; onSalir: () => void }) {
  const { identidad } = useIdentidad()
  const remota = useDueloRemoto({ codigo, secreto: identidad?.secreto ?? '' })
  const router = useRouter()
  const nombres = useMemo(
    () => new Map((remota.mesa?.asientos ?? []).map((a) => [a.indice, a.alias] as const)),
    [remota.mesa?.asientos],
  )
  if (!remota.mesa) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-muted-foreground text-sm">
          {remota.perdida ? 'Ya no tienes lugar en este duelo.' : 'Abriendo el duelo…'}
        </p>
        {remota.perdida && (
          <button type="button" onClick={() => router.push('/')} className="border-input hover:bg-accent rounded-md border px-4 py-2 text-sm">
            Volver al inicio
          </button>
        )}
      </main>
    )
  }
  return (
    <TableroDuelo
      vista={remota.mesa.vista}
      nombres={nombres}
      enviando={remota.enviando}
      error={remota.error}
      ahora={remota.ahora}
      onPoner={remota.poner}
      onIntentar={remota.intentar}
      onSalir={remota.mesa.vista.resultado ? () => router.push('/') : onSalir}
      reglas={<ComoSeJuegaPuntoYFama />}
      apuntes={codigo}
    />
  )
}
