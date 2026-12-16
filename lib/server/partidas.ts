/**
 * Partidas at rest (Phase 32).
 *
 * A partida is a row whose `estado` is the engine's own JSON — decision 5
 * (the rng rides as one number) is what makes that a plain stringify. Seats
 * are claimed by a per-browser **secreto**: the server maps secreto → seat
 * and shows a hand to nobody else. No accounts, ever.
 *
 * Server-only: nothing under `lib/server/` is imported by client code — the
 * same directory discipline that keeps the engine pure, enforced by review
 * rather than by a build error, because tests import this module from Node.
 */

import {
  MIN_PLAYERS,
  type PartidaConfig,
  type PartidaState,
  type VistaDeAsiento,
  asientosActivos,
  retirarAsiento,
  startPartida,
  vistaDeAsiento,
} from '@/lib/engine'
import { OPCIONES_DE_BALAS, empezarMentiroso } from '@/lib/engine/mentiroso'
import {
  LARGOS,
  cerrada,
  esNumeroDeMinutos,
  esNumeroDePalabras,
  esNumeroDeVidas,
  esMinutosDeCastigo,
  esMinutosDeEspera,
  modoValido,
  empezarPalabras,
  type EstadoPalabras,
  sumarJugador,
} from '@/lib/engine/palabras'
import { botDeJuego, botPorDefecto } from '@/lib/bots-de-juego'
import { ASIENTOS, type Juego, esDeAdivinar, juegoDe } from '@/lib/juegos'
import {
  DIGITOS_POR_DEFECTO,
  JUGADORES_DE_DUELO,
  MIN_JUGADORES_PUESTAS,
  empezarDuelo,
  empezarPuntoYFama,
  esNumeroDeNumeros,
  modoPFValido,
  sonDigitos,
} from '@/lib/engine/puntoyfama'
import { retirarDeCarreraPF, retirarDeDuelo } from './puntoyfama'
import { empezarCamino } from '@/lib/engine/camino'
import {
  CAMINOS_POR_DEFECTO,
  DIFICULTAD_POR_DEFECTO,
  LARGO_CAMINO_POR_DEFECTO,
  esDificultad,
  esLargoCamino,
  esNumeroDeCaminos,
} from '@/lib/engine/camino/opciones'
import { alDiaConElDiccionario } from './diccionario'
import { retirarDeCamino } from './camino'
import { codigoAlAzar, limpiarCodigo } from '@/lib/codigo'
import type {
  ErrorDeLobby,
  FaseDePartida,
  PartidaGuardada,
} from '@/lib/lobby'
import { galeriaDeComodines } from './galeria'
import { retirarDeMesaMentiroso } from './mentiroso'
import { retirarDeCarrera } from './palabras'
import { prisma } from './db'

export type { ErrorDeLobby, FaseDePartida, PartidaGuardada }

export { LARGO_DE_CODIGO } from '@/lib/codigo'

export type ResultadoDeLobby =
  | { readonly ok: true; readonly partida: PartidaGuardada }
  | { readonly ok: false; readonly code: ErrorDeLobby }

type FilaPartida = {
  id: string
  codigo: string
  juego: string
  fase: string
  config: string
  estado: string | null
  segundosPorTurno: number
  segundosBot: number
  segundosVentana: number
  balas: number
  palabras: number
  largo: number
  modo: string
  minutos: number
  vidas: number
  castigo: number
  espera: number
  encadenadas: boolean
  dificultad: string
  pistas: boolean
  pasar: boolean
  verDescarte: boolean
  verHistorial: boolean
  asientos: {
    indice: number
    alias: string
    esBot: boolean
    bot: string | null
    esHost: boolean
    retirado: boolean
    secreto: string | null
  }[]
}

/** The public shape: secretos never leave this module. */
function publicar(fila: FilaPartida): PartidaGuardada {
  return {
    id: fila.id,
    codigo: fila.codigo,
    juego: juegoDe(fila.juego),
    fase: fila.fase as FaseDePartida,
    config: JSON.parse(fila.config) as PartidaConfig,
    // The seed, never the state: everybody at the table reads this shape.
    // Both games' states carry it under the same name.
    seed: fila.estado ? (JSON.parse(fila.estado) as { seed: string }).seed : null,
    repartida: fila.estado !== null,
    segundosPorTurno: fila.segundosPorTurno,
    segundosBot: fila.segundosBot,
    segundosVentana: fila.segundosVentana,
    balas: fila.balas,
    palabras: fila.palabras,
    largo: fila.largo,
    // The duel is Punto y Fama's own mode (Phase 101); «a dos» Camino's (Phase 145); the races share the rest.
    modo: fila.modo === 'pareja' ? ('pareja' as const) : modoPFValido(fila.modo),
    minutos: fila.minutos,
    vidas: fila.vidas,
    castigo: fila.castigo,
    espera: fila.espera,
    encadenadas: fila.encadenadas,
    dificultad: fila.dificultad,
    pistas: fila.pistas,
    pasar: fila.pasar,
    verDescarte: fila.verDescarte,
    verHistorial: fila.verHistorial,
    asientos: [...fila.asientos]
      .sort((a, b) => a.indice - b.indice)
      .map(({ indice, alias, esBot, bot, esHost, retirado }) => ({
        indice,
        alias,
        esBot,
        bot,
        esHost,
        retirado,
      })),
  }
}

const INCLUIR_ASIENTOS = { asientos: true } as const

export async function crearPartida(opciones: {
  secreto: string
  alias: string
  /** Which game (Phase 78). Carioca when not said: every caller before it. */
  juego?: Juego
  config: PartidaConfig
  segundosPorTurno?: number
  segundosBot?: number
  /** How many bot seats to open with. The table starts with three (one door). */
  bots?: number
  /** The signed-in player behind the host's seat (Phase 118); none for a guest. */
  usuario?: string | null
  aliasesDeBots?: readonly string[]
}): Promise<PartidaGuardada> {
  const {
    secreto,
    alias,
    juego = 'carioca',
    config,
    segundosPorTurno = 45,
    segundosBot = 2,
    aliasesDeBots = [],
  } = opciones
  // The guessing games seat no bots: a race against a bot that solves it
  // is no race (Punto y Fama's bot is a door of its own, Phase 105).
  const bots = esDeAdivinar(juego) ? 0 : (opciones.bots ?? 3)

  // The gallery as it is now travels with the partida (Phase 71). El
  // Mentiroso has no comodines, so it has no faces to keep.
  const caras = juego === 'carioca' ? JSON.stringify(await galeriaDeComodines()) : null
  const bot = botPorDefecto(juego)

  // A code collision is unlikely and loud: unique constraint. Retry a few
  // times rather than pretending it cannot happen.
  for (let intento = 0; intento < 5; intento++) {
    try {
      const fila = await prisma.partida.create({
        data: {
          codigo: codigoAlAzar(),
          juego,
          fase: 'lobby',
          config: JSON.stringify(config),
          segundosPorTurno,
          segundosBot,
          caras,
          // Punto y Fama keeps its digits in Palabras' «largo» (Phase 101).
          ...(juego === 'puntoyfama' ? { largo: DIGITOS_POR_DEFECTO, palabras: 5 } : {}),
          // Camino keeps its ladders in «palabras» and its letters in «largo» (Phase 125).
          ...(juego === 'camino'
            ? { largo: LARGO_CAMINO_POR_DEFECTO, palabras: CAMINOS_POR_DEFECTO, dificultad: DIFICULTAD_POR_DEFECTO }
            : {}),
          asientos: {
            create: [
              { indice: 0, alias, secreto, esHost: true, usuario: opciones.usuario ?? null },
              ...Array.from({ length: bots }, (_, i) => ({
                indice: i + 1,
                alias: aliasesDeBots[i] ?? `${bot.nombre} ${i + 1}`,
                esBot: true,
                bot: bot.id,
              })),
            ],
          },
        },
        include: INCLUIR_ASIENTOS,
      })
      return publicar(fila)
    } catch (error) {
      if (intento === 4) throw error
    }
  }
  throw new Error('unreachable')
}

export async function cargarPorCodigo(codigo: string): Promise<PartidaGuardada | null> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(codigo) },
    include: INCLUIR_ASIENTOS,
  })
  return fila ? publicar(fila) : null
}

/**
 * The whole state, for the server only. Nothing that answers a request may
 * return this — it holds every hand.
 */
export async function estadoDe(codigo: string): Promise<PartidaState | null> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(codigo) },
    select: { estado: true, juego: true },
  })
  if (fila?.juego !== 'carioca') return null
  return fila?.estado ? (JSON.parse(fila.estado) as PartidaState) : null
}

export async function cargarPorId(id: string): Promise<PartidaGuardada | null> {
  const fila = await prisma.partida.findUnique({
    where: { id },
    include: INCLUIR_ASIENTOS,
  })
  return fila ? publicar(fila) : null
}

export type ResultadoDeUnirse =
  | { readonly ok: true; readonly indice: number }
  | {
      readonly ok: false
      readonly code: 'NO_EXISTE' | 'YA_EMPEZO' | 'MESA_LLENA'
    }

/**
 * Sit down at a partida, idempotently: the same secreto always gets its own
 * seat back — that is what surviving a reload means — and never anyone
 * else's. New players take the next free index while the lobby is open.
 */
export async function unirse(opciones: {
  codigo: string
  secreto: string
  alias: string
  /** The signed-in player behind this browser (Phase 118); none for a guest. */
  usuario?: string | null
}): Promise<ResultadoDeUnirse> {
  const { codigo, secreto, alias } = opciones
  const usuario = opciones.usuario ?? null
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(codigo) },
    include: INCLUIR_ASIENTOS,
  })
  if (!fila) return { ok: false, code: 'NO_EXISTE' }

  const propio = fila.asientos.find((asiento) => asiento.secreto === secreto)
  if (propio) {
    // Signed in since sitting down: the seat is theirs from here on.
    if (usuario && propio.usuario !== usuario) {
      await prisma.asiento.updateMany({
        where: { partidaId: fila.id, indice: propio.indice },
        data: { usuario },
      })
    }
    return { ok: true, indice: propio.indice }
  }

  const juego = juegoDe(fila.juego)
  // A Palabras race takes latecomers while it runs (`palabras-rules.md`,
  // «Joining»): they race on the same clock and simply start behind.
  // Punto y Fama's races too (Phase 103) — not its duel, which is two.
  // Nor «cada uno pone uno» (Phase 112): a latecomer's secret would be
  // missing from every list.
  const tarde =
    esDeAdivinar(juego) &&
    !(juego === 'puntoyfama' && fila.modo === 'duelo') &&
    fila.modo !== 'puestas' &&
    // Nor «Camino a dos» (Phase 145): it is two.
    fila.modo !== 'pareja' &&
    fila.fase === 'jugando' &&
    fila.estado !== null &&
    !cerrada(JSON.parse(fila.estado) as EstadoPalabras, Date.now())
  if (fila.fase !== 'lobby' && !tarde) return { ok: false, code: 'YA_EMPEZO' }
  if (fila.asientos.length >= ASIENTOS[juego].max) return { ok: false, code: 'MESA_LLENA' }

  const indice = Math.max(-1, ...fila.asientos.map((a) => a.indice)) + 1
  await prisma.asiento.create({
    data: {
      partidaId: fila.id,
      indice,
      alias: aliasLibre(alias, fila.asientos.map((a) => a.alias)),
      secreto,
      usuario,
    },
  })
  if (tarde) {
    // The board is added to the stored state; a race with someone's try
    // landing at the same instant is simply retried.
    for (let intento = 0; intento < 5; intento++) {
      const actual = await prisma.partida.findUniqueOrThrow({ where: { id: fila.id } })
      const estado = sumarJugador(JSON.parse(actual.estado!) as EstadoPalabras, indice)
      const escrito = await prisma.partida.updateMany({
        where: { id: fila.id, estado: actual.estado },
        data: { estado: JSON.stringify(estado) },
      })
      if (escrito.count > 0) break
    }
  }
  return { ok: true, indice }
}

/**
 * An alias already at this table is not handed out twice — two «milo» at one
 * table is a table nobody can talk about. The newcomer keeps their name with
 * a number after it.
 */
function aliasLibre(alias: string, tomados: readonly string[]): string {
  const usados = new Set(tomados.map((otro) => otro.toLowerCase()))
  if (!usados.has(alias.toLowerCase())) return alias
  for (let n = 2; n < 100; n++) {
    const intento = `${alias} ${n}`
    if (!usados.has(intento.toLowerCase())) return intento
  }
  return alias
}

/** The seat this secreto owns at this partida, or null — never a guess. */
export async function asientoDe(
  partidaId: string,
  secreto: string,
): Promise<number | null> {
  const asiento = await prisma.asiento.findFirst({
    where: { partidaId, secreto },
    select: { indice: true },
  })
  return asiento?.indice ?? null
}

/**
 * The seat, and whether it is still in the game (Phase 44).
 *
 * Reading a table you left is harmless — the score is public and so is the
 * mesa. Driving it is not: a request from a retired seat used to advance
 * whatever was due, so a phone in a pocket with the page still open kept bots
 * playing and human clocks running at a table nobody was watching.
 */
export async function asientoConEstado(
  partidaId: string,
  secreto: string,
): Promise<{ indice: number; retirado: boolean } | null> {
  const asiento = await prisma.asiento.findFirst({
    where: { partidaId, secreto },
    select: { indice: true, retirado: true },
  })
  return asiento ?? null
}

export async function guardarEstado(
  partidaId: string,
  estado: PartidaState,
  fase: FaseDePartida = 'jugando',
): Promise<void> {
  await prisma.partida.update({
    where: { id: partidaId },
    data: { estado: JSON.stringify(estado), fase },
  })
}

/**
 * What this secreto is entitled to see of the ronda in play: its own seat's
 * view, or nothing. The wrong secreto does not get an error to probe — it
 * gets null, the same as a partida that does not exist.
 */
export async function vistaParaSecreto(
  partidaId: string,
  secreto: string,
): Promise<VistaDeAsiento | null> {
  const [indice, fila] = await Promise.all([
    asientoDe(partidaId, secreto),
    prisma.partida.findUnique({
      where: { id: partidaId },
      select: { estado: true, juego: true },
    }),
  ])
  if (indice === null || !fila?.estado || fila.juego !== 'carioca') return null

  const estado = JSON.parse(fila.estado) as PartidaState
  if (!estado.ronda) return null
  return vistaDeAsiento(estado.ronda, indice)
}

// ------------------------------------------------------------------ lobby

/**
 * Load a partida and check that this secreto runs it. Every host action goes
 * through here, so "only the host may" is one rule in one place rather than a
 * check each caller is trusted to remember.
 */
async function comoHost(
  codigo: string,
  secreto: string,
): Promise<
  | { ok: true; fila: FilaPartida }
  | { ok: false; code: ErrorDeLobby }
> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(codigo) },
    include: INCLUIR_ASIENTOS,
  })
  if (!fila) return { ok: false, code: 'NO_EXISTE' }

  const host = fila.asientos.find((asiento) => asiento.esHost)
  if (!host || host.secreto !== secreto) return { ok: false, code: 'NO_ERES_EL_HOST' }
  if (fila.fase !== 'lobby') return { ok: false, code: 'YA_EMPEZO' }

  return { ok: true, fila }
}

/** Reload and publish, after a write. */
async function recargar(id: string): Promise<PartidaGuardada> {
  const fila = await prisma.partida.findUniqueOrThrow({
    where: { id },
    include: INCLUIR_ASIENTOS,
  })
  return publicar(fila)
}

export async function agregarBot(opciones: {
  codigo: string
  secreto: string
  alias?: string
  /** Which personality sits down. Unknown or absent means the default one. */
  bot?: string
}): Promise<ResultadoDeLobby> {
  const acceso = await comoHost(opciones.codigo, opciones.secreto)
  if (!acceso.ok) return acceso

  const { fila } = acceso
  const juego = juegoDe(fila.juego)
  if (fila.asientos.length >= ASIENTOS[juego].max) return { ok: false, code: 'MESA_LLENA' }

  const quien = botDeJuego(juego, opciones.bot)
  const indice = Math.max(...fila.asientos.map((a) => a.indice)) + 1
  await prisma.asiento.create({
    data: {
      partidaId: fila.id,
      indice,
      alias: aliasLibre(
        opciones.alias ?? quien.nombre,
        fila.asientos.map((a) => a.alias),
      ),
      esBot: true,
      bot: quien.id,
    },
  })
  return { ok: true, partida: await recargar(fila.id) }
}

/**
 * Swap the personality sitting in a bot seat.
 *
 * The alias follows the bot, because at this table a bot's name *is* which bot
 * it is — there is nothing else it could be called. A person's seat is refused:
 * only the host arranges bots, and a person is never one of them.
 */
export async function cambiarBot(opciones: {
  codigo: string
  secreto: string
  indice: number
  bot: string
}): Promise<ResultadoDeLobby> {
  const acceso = await comoHost(opciones.codigo, opciones.secreto)
  if (!acceso.ok) return acceso

  const { fila } = acceso
  const asiento = fila.asientos.find((a) => a.indice === opciones.indice)
  if (!asiento || !asiento.esBot) return { ok: false, code: 'NO_ES_UN_BOT' }

  const quien = botDeJuego(juegoDe(fila.juego), opciones.bot)
  await prisma.asiento.updateMany({
    where: { partidaId: fila.id, indice: opciones.indice },
    data: {
      bot: quien.id,
      alias: aliasLibre(
        quien.nombre,
        fila.asientos.filter((a) => a.indice !== opciones.indice).map((a) => a.alias),
      ),
    },
  })
  return { ok: true, partida: await recargar(fila.id) }
}

/**
 * Take a seat off the table. Only bots: a person leaves by their own choice
 * (Abandonar, Phase 37), never by the host's.
 *
 * Seats are renumbered so the indices stay 0…n−1 — the engine deals by seat
 * index, so a gap would be a seat nobody sits in.
 */
export async function quitarAsiento(opciones: {
  codigo: string
  secreto: string
  indice: number
}): Promise<ResultadoDeLobby> {
  const acceso = await comoHost(opciones.codigo, opciones.secreto)
  if (!acceso.ok) return acceso

  const { fila } = acceso
  const victima = fila.asientos.find((a) => a.indice === opciones.indice)
  if (!victima || !victima.esBot) return { ok: false, code: 'NO_SE_PUEDE_QUITAR' }
  // Each game's own floor: a Mentiroso table of three has no seat to spare.
  if (fila.asientos.length <= ASIENTOS[juegoDe(fila.juego)].min) {
    return { ok: false, code: 'MESA_MUY_CHICA' }
  }

  await prisma.$transaction([
    prisma.asiento.deleteMany({
      where: { partidaId: fila.id, indice: opciones.indice },
    }),
    ...fila.asientos
      .filter((a) => a.indice > opciones.indice)
      .map((a) =>
        prisma.asiento.updateMany({
          where: { partidaId: fila.id, indice: a.indice },
          data: { indice: a.indice - 1 },
        }),
      ),
  ])

  return { ok: true, partida: await recargar(fila.id) }
}

/** The rules and the pacing, all of them the host's while the lobby is open. */
export async function actualizarAjustes(opciones: {
  codigo: string
  secreto: string
  config?: PartidaConfig
  segundosPorTurno?: number
  segundosBot?: number
  segundosVentana?: number
  balas?: number
  palabras?: number
  largo?: number
  modo?: string
  minutos?: number
  vidas?: number
  castigo?: number
  espera?: number
  encadenadas?: boolean
  verDescarte?: boolean
  verHistorial?: boolean
  dificultad?: string
  pistas?: boolean
  pasar?: boolean
}): Promise<ResultadoDeLobby> {
  const acceso = await comoHost(opciones.codigo, opciones.secreto)
  if (!acceso.ok) return acceso
  // Punto y Fama reuses Palabras' columns (Phase 101) with its own ranges:
  // «palabras» counts numbers (1–50), «largo» counts digits (3–6), and
  // «modo» may also be the duel.
  const pf = acceso.fila.juego === 'puntoyfama'
  // Camino (Phase 125): «palabras» counts ladders (1–20), «largo» letters
  // (four to six), and it races by ladders, by time, or a dos (Phase 145): each one puts a word.
  const camino = acceso.fila.juego === 'camino'
  const cuantos = camino
    ? esNumeroDeCaminos(opciones.palabras)
    : pf
      ? esNumeroDeNumeros(opciones.palabras)
      : esNumeroDePalabras(opciones.palabras)
  const largo =
    opciones.largo !== undefined &&
    (camino
      ? esLargoCamino(opciones.largo)
      : pf
        ? sonDigitos(opciones.largo)
        : (LARGOS as readonly number[]).includes(opciones.largo))
  const modo = camino
    ? opciones.modo === 'palabras' || opciones.modo === 'tiempo' || opciones.modo === 'pareja'
    : pf
      ? opciones.modo !== undefined && modoPFValido(opciones.modo) === opciones.modo
      : opciones.modo === 'palabras' || opciones.modo === 'tiempo' || opciones.modo === 'puestas'

  await prisma.partida.update({
    where: { id: acceso.fila.id },
    data: {
      ...(opciones.config ? { config: JSON.stringify(opciones.config) } : {}),
      ...(opciones.segundosPorTurno !== undefined
        ? { segundosPorTurno: opciones.segundosPorTurno }
        : {}),
      ...(opciones.segundosBot !== undefined
        ? { segundosBot: opciones.segundosBot }
        : {}),
      ...(opciones.segundosVentana !== undefined
        ? { segundosVentana: opciones.segundosVentana }
        : {}),
      // Only what the lobby offers: a client cannot hand out ten bullets.
      ...(opciones.balas !== undefined &&
      (OPCIONES_DE_BALAS as readonly number[]).includes(opciones.balas)
        ? { balas: opciones.balas }
        : {}),
      // Any whole number from 1 to 100 (Phase 87); anything else is ignored.
      ...(cuantos ? { palabras: opciones.palabras } : {}),
      ...(largo ? { largo: opciones.largo } : {}),
      ...(modo ? { modo: opciones.modo } : {}),
      ...(esNumeroDeMinutos(opciones.minutos) ? { minutos: opciones.minutos } : {}),
      ...(esNumeroDeVidas(opciones.vidas) ? { vidas: opciones.vidas } : {}),
      ...(esMinutosDeCastigo(opciones.castigo) ? { castigo: opciones.castigo } : {}),
      ...(esMinutosDeEspera(opciones.espera) ? { espera: opciones.espera } : {}),
      ...(typeof opciones.encadenadas === 'boolean' ? { encadenadas: opciones.encadenadas } : {}),
      ...(camino && esDificultad(opciones.dificultad) ? { dificultad: opciones.dificultad } : {}),
      ...(camino && typeof opciones.pistas === 'boolean' ? { pistas: opciones.pistas } : {}),
      ...(esDeAdivinar(juegoDe(acceso.fila.juego)) && typeof opciones.pasar === 'boolean' ? { pasar: opciones.pasar } : {}),
      ...(opciones.verDescarte !== undefined
        ? { verDescarte: opciones.verDescarte }
        : {}),
      ...(opciones.verHistorial !== undefined
        ? { verHistorial: opciones.verHistorial }
        : {}),
    },
  })
  return { ok: true, partida: await recargar(acceso.fila.id) }
}

/** The bots' thinking times the menu offers (as the lobby does). */
export const SEGUNDOS_DE_BOT = [1, 2, 3, 5] as const

/**
 * The bots' thinking time, the host's to change at any point (Phase 98) —
 * in the lobby, and once dealt too, which no other setting allows: pacing
 * is not a rule (Phase 28). The server reads it when it next works out a
 * bot's deadline, so it takes effect from the turn in play on.
 */
export async function cambiarRitmo(opciones: {
  codigo: string
  secreto: string
  segundosBot: number
}): Promise<ResultadoDeLobby> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(opciones.codigo) },
    include: INCLUIR_ASIENTOS,
  })
  if (!fila) return { ok: false, code: 'NO_EXISTE' }
  const host = fila.asientos.find((asiento) => asiento.esHost)
  if (!host || host.secreto !== opciones.secreto) return { ok: false, code: 'NO_ERES_EL_HOST' }
  if (fila.fase === 'terminada') return { ok: false, code: 'YA_EMPEZO' }
  if ((SEGUNDOS_DE_BOT as readonly number[]).includes(opciones.segundosBot)) {
    await prisma.partida.update({
      where: { id: fila.id },
      data: { segundosBot: opciones.segundosBot },
    })
  }
  return { ok: true, partida: await recargar(fila.id) }
}

/** Rename yourself at the table. Your own seat only — found by secreto. */
export async function renombrarAsiento(opciones: {
  codigo: string
  secreto: string
  alias: string
}): Promise<ResultadoDeLobby> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(opciones.codigo) },
    include: INCLUIR_ASIENTOS,
  })
  if (!fila) return { ok: false, code: 'NO_EXISTE' }

  const propio = fila.asientos.find((a) => a.secreto === opciones.secreto)
  if (!propio) return { ok: false, code: 'NO_EXISTE' }

  const alias = opciones.alias.trim().slice(0, 24)
  if (alias) {
    await prisma.asiento.update({
      where: { id: (await asientoIdDe(fila.id, propio.indice))! },
      data: {
        alias: aliasLibre(
          alias,
          fila.asientos.filter((a) => a.indice !== propio.indice).map((a) => a.alias),
        ),
      },
    })
  }
  return { ok: true, partida: await recargar(fila.id) }
}

async function asientoIdDe(partidaId: string, indice: number): Promise<string | null> {
  const fila = await prisma.asiento.findFirst({
    where: { partidaId, indice },
    select: { id: true },
  })
  return fila?.id ?? null
}

/**
 * Deal. The lobby's seat list becomes the table, and the partida's state is
 * the engine's from here on — the same `startPartida` the solo game calls,
 * because there is only one game.
 */
export async function empezar(opciones: {
  codigo: string
  secreto: string
  seed: string
}): Promise<ResultadoDeLobby> {
  const acceso = await comoHost(opciones.codigo, opciones.secreto)
  if (!acceso.ok) return acceso

  const { fila } = acceso
  const juego = juegoDe(fila.juego)
  if (fila.asientos.length < ASIENTOS[juego].min) return { ok: false, code: 'MESA_MUY_CHICA' }
  // Camino deals from the dictionary: with the panel's edits in (Phase 147).
  if (juego === 'camino') await alDiaConElDiccionario()
  const personas = fila.asientos.filter((a) => !a.esBot).map((a) => a.indice)
  const duelo = juego === 'puntoyfama' && fila.modo === 'duelo'
  // A duel is exactly two (`punto-y-fama-rules.md`).
  if (duelo && personas.length !== JUGADORES_DE_DUELO) {
    return { ok: false, code: personas.length < JUGADORES_DE_DUELO ? 'MESA_MUY_CHICA' : 'MESA_LLENA' }
  }
  // «Camino a dos» (Phase 145) is exactly two, like the duel.
  const pareja = juego === 'camino' && fila.modo === 'pareja'
  if (pareja && personas.length !== 2) {
    return { ok: false, code: personas.length < 2 ? 'MESA_MUY_CHICA' : 'MESA_LLENA' }
  }
  // «Cada uno pone uno» needs somebody else's secret to guess.
  const puestas = esDeAdivinar(juego) && fila.modo === 'puestas'
  if (puestas && personas.length < MIN_JUGADORES_PUESTAS) return { ok: false, code: 'MESA_MUY_CHICA' }

  // Each game deals its own state; the row does not care which it holds.
  const estado = duelo
    ? empezarDuelo({
        seed: opciones.seed,
        digitos: fila.largo,
        asientos: [personas[0], personas[1]],
      })
    : juego === 'camino'
      ? empezarCamino({
          seed: opciones.seed,
          caminos: fila.palabras,
          dificultad: esDificultad(fila.dificultad) ? fila.dificultad : DIFICULTAD_POR_DEFECTO,
          largo: esLargoCamino(fila.largo) ? fila.largo : LARGO_CAMINO_POR_DEFECTO,
          asientos: personas,
          ahora: Date.now(),
          modo: modoValido(fila.modo),
          minutos: fila.minutos,
          espera: fila.espera,
          pistas: fila.pistas,
          pasar: fila.pasar,
          // The host is the one who created it: their word is the start.
          ...(pareja
            ? { pareja: { anfitrion: fila.asientos.find((a) => a.esHost)?.indice ?? personas[0] } }
            : {}),
        })
    : juego === 'puntoyfama'
      ? empezarPuntoYFama({
          seed: opciones.seed,
          numeros: fila.palabras,
          digitos: fila.largo,
          asientos: personas,
          ahora: Date.now(),
          modo: modoValido(fila.modo),
          minutos: fila.minutos,
          espera: fila.espera,
          puestas,
          pasar: fila.pasar,
        })
      : juego === 'palabras'
      ? empezarPalabras({
          seed: opciones.seed,
          palabras: fila.palabras,
          largo: fila.largo,
          asientos: fila.asientos.filter((a) => !a.esBot).map((a) => a.indice),
          ahora: Date.now(),
          modo: modoValido(fila.modo),
          minutos: fila.minutos,
          vidas: fila.vidas,
          castigo: fila.castigo,
          espera: fila.espera,
          encadenadas: fila.encadenadas,
          puestas,
          pasar: fila.pasar,
        })
      : juego === 'mentiroso'
      ? empezarMentiroso({ jugadores: fila.asientos.length, seed: opciones.seed, balas: fila.balas })
      : startPartida({
          players: fila.asientos.length,
          seed: opciones.seed,
          config: JSON.parse(fila.config) as PartidaConfig,
        })

  await prisma.partida.update({
    where: { id: fila.id },
    data: { estado: JSON.stringify(estado), fase: 'jugando' },
  })
  return { ok: true, partida: await recargar(fila.id) }
}

// -------------------------------------------------------------- abandonar

export type ResultadoDeAbandono =
  | { readonly ok: true; readonly enLobby: boolean }
  | { readonly ok: false; readonly code: 'NO_EXISTE' | 'NO_ES_TU_ASIENTO' }

/**
 * Leave a partida on purpose (Phase 37).
 *
 * Only ever called because somebody pressed Salir — a closed page, a dead
 * battery or a lost signal is *being gone*, which is a different thing and
 * costs you nothing but the turns the clock plays for you.
 *
 * Before the deal the seat simply disappears and the others close up. After
 * it, the seat is retired: its cards leave play, the turn order skips it from
 * here on, it is dealt nothing again, and its score freezes where it stood.
 * Nothing takes it over — the point of leaving is that the table stops
 * waiting for you, not that a stand-in keeps playing your hand.
 */
export async function abandonar(opciones: {
  codigo: string
  secreto: string
}): Promise<ResultadoDeAbandono> {
  const fila = await prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(opciones.codigo) },
    include: INCLUIR_ASIENTOS,
  })
  if (!fila) return { ok: false, code: 'NO_EXISTE' }

  const propio = fila.asientos.find((a) => a.secreto === opciones.secreto)
  if (!propio) return { ok: false, code: 'NO_ES_TU_ASIENTO' }

  // Still in the lobby: the seat has nothing in it yet, so it just goes.
  if (!fila.estado) {
    await prisma.$transaction([
      prisma.asiento.deleteMany({
        where: { partidaId: fila.id, indice: propio.indice },
      }),
      ...fila.asientos
        .filter((a) => a.indice > propio.indice)
        .map((a) =>
          prisma.asiento.updateMany({
            where: { partidaId: fila.id, indice: a.indice },
            data: { indice: a.indice - 1 },
          }),
        ),
    ])
    return { ok: true, enLobby: true }
  }

  // A Palabras player leaving keeps their place in the ranking with what
  // they finished; nobody waits for them (`palabras-rules.md`, «Joining»).
  if (juegoDe(fila.juego) === 'puntoyfama' && fila.modo === 'duelo') {
    await retirarDeDuelo(fila.id, propio.indice)
    return { ok: true, enLobby: false }
  }
  if (juegoDe(fila.juego) === 'camino') {
    await retirarDeCamino(fila.id, propio.indice)
    return { ok: true, enLobby: false }
  }
  if (juegoDe(fila.juego) === 'puntoyfama') {
    await retirarDeCarreraPF(fila.id, propio.indice)
    return { ok: true, enLobby: false }
  }
  if (esDeAdivinar(juegoDe(fila.juego))) {
    await retirarDeCarrera(fila.id, propio.indice)
    return { ok: true, enLobby: false }
  }

  // El Mentiroso retires a seat its own way (Phase 80, `mentiroso-rules.md`
  // «Leaving»): the cards leave play, the turn skips it.
  if (juegoDe(fila.juego) === 'mentiroso') {
    const gente = fila.asientos.filter(
      (asiento) => !asiento.esBot && !asiento.retirado && asiento.indice !== propio.indice,
    ).length
    await retirarDeMesaMentiroso(fila, propio.indice, gente)
    return { ok: true, enLobby: false }
  }

  const estado = JSON.parse(fila.estado) as PartidaState
  const conRetiro = estado.ronda
    ? { ...estado, ronda: retirarAsiento(estado.ronda, propio.indice) }
    : estado

  // A partida needs two seats and at least one person. The last seat standing
  // ends it rather than playing on alone against nobody — and so does the last
  // *person*, because a table of bots is not a partida, it is a screensaver
  // nobody is watching (Phase 44). Nine of the thirteen tables still open when
  // that phase was written were exactly this.
  const quedan = conRetiro.ronda ? asientosActivos(conRetiro.ronda).length : 0
  const gente = fila.asientos.filter(
    (asiento) => !asiento.esBot && !asiento.retirado && asiento.indice !== propio.indice,
  ).length
  const terminada = conRetiro.ronda !== null && (quedan < MIN_PLAYERS || gente === 0)

  await prisma.$transaction([
    prisma.asiento.updateMany({
      where: { partidaId: fila.id, indice: propio.indice },
      data: { retirado: true },
    }),
    prisma.partida.update({
      where: { id: fila.id },
      data: {
        estado: JSON.stringify(terminada ? { ...conRetiro, ronda: null } : conRetiro),
        fase: terminada ? 'terminada' : 'jugando',
      },
    }),
  ])

  return { ok: true, enLobby: false }
}

// ------------------------------------------------------------- limpieza

/** A lobby that was never dealt is rubbish after this long. */
export const HORAS_DE_LOBBY = 6
/** A partida nobody has touched for this long is over, whatever it thinks. */
export const HORAS_DE_SILENCIO = 24

/**
 * When this instance last swept. A serverless instance is reused, so an
 * in-memory mark is enough to keep the door from paying for two statements on
 * every single visit — and losing it on a cold start costs one extra sweep,
 * which is the cheapest possible way to be wrong.
 */
let barridoEn = 0
const MS_ENTRE_BARRIDOS = 10 * 60_000

/**
 * Close what nobody came back to (Phase 44).
 *
 * Swept rather than scheduled, and swept **by whoever arrives**: a quiet
 * partida is by definition one nobody is asking about, so the lazy
 * enforcement the rest of the server runs on — a turn is due, the next
 * request applies it — can never reach one. The next person through the door
 * can, and does, at the cost of two statements against a table of dozens.
 *
 * A lobby that was never dealt is deleted: there is nothing in it to keep. A
 * partida that was played is marked `terminada` and kept, because the score
 * of a real game is worth more than the row it costs.
 */
export async function barrer(
  ahora = Date.now(),
  /** Ignore the ten-minute guard: the panel's own button, and the tests. */
  siempre = true,
): Promise<{ lobbies: number; terminadas: number }> {
  if (!siempre && ahora - barridoEn < MS_ENTRE_BARRIDOS) {
    return { lobbies: 0, terminadas: 0 }
  }
  barridoEn = ahora

  const sinRepartir = new Date(ahora - HORAS_DE_LOBBY * 3_600_000)
  const enSilencio = new Date(ahora - HORAS_DE_SILENCIO * 3_600_000)

  const [lobbies, calladas, vacias] = await prisma.$transaction([
    prisma.partida.deleteMany({
      where: { fase: 'lobby', actualizadaEn: { lt: sinRepartir } },
    }),
    prisma.partida.updateMany({
      where: { fase: 'jugando', actualizadaEn: { lt: enSilencio } },
      data: { fase: 'terminada' },
    }),
    /*
     * And the same rule the last person leaving now applies, applied to the
     * tables that were already like that when it arrived. It is not only
     * tidiness: silence is measured by when a row was last written, and a tab
     * left open on a table whose people all left used to keep writing to it —
     * so those tables were never going to age out on their own. They cannot
     * write any more (a retired seat is not the clock), but the nine that
     * existed when this was written would have sat there regardless.
     */
    prisma.partida.updateMany({
      where: { fase: 'jugando', asientos: { none: { esBot: false, retirado: false } } },
      data: { fase: 'terminada' },
    }),
  ])

  return { lobbies: lobbies.count, terminadas: calladas.count + vacias.count }
}

/**
 * The partida this browser is sitting at, if it is sitting at one — so the
 * door can offer the way back after a page closes (Phase 37). A retired seat
 * is not a seat: leaving on purpose means the door stops offering it.
 */
export async function dondeEstoy(secreto: string): Promise<string | null> {
  const asiento = await prisma.asiento.findFirst({
    where: {
      secreto,
      retirado: false,
      partida: { fase: { in: ['lobby', 'jugando'] } },
    },
    orderBy: { partida: { actualizadaEn: 'desc' } },
    select: { partida: { select: { codigo: true } } },
  })
  return asiento?.partida.codigo ?? null
}
