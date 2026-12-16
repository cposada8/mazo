/**
 * The referee of a guessing race (Phase 99, from Palabras' Phase 86), shared
 * by Palabras and Punto y Fama.
 *
 * The server holds the list and scores every try; a phone receives only its
 * own tries, the secrets it has ended, and of each rival the public half of
 * their tries (the game's view says what that is). There are no bots and no
 * turns, so nothing comes due between requests except the race closing —
 * which the next read notices and writes down.
 *
 * Every write is a compare-and-swap on the stored state, as el Mentiroso's
 * are: eight people typing at once compute their tries from the same state,
 * one lands, the others re-read and apply theirs on top.
 */

import { alDiaConElDiccionario } from './diccionario'
import {
  type EstadoCarrera,
  type IntentoBase,
  cerrada,
  cerrar,
  pasarEn,
  retirarJugador,
} from '@/lib/engine/comun/carrera'
import { limpiarCodigo } from '@/lib/codigo'
import { prisma } from './db'

export type MesaCarrera<V> = {
  readonly vista: V
  /** The server's clock when this was read: the board's clock is offset by it. */
  readonly ahora: number
  readonly asientos: readonly { indice: number; alias: string; esHost: boolean }[]
}

/** Refusals by code; a game adds its own (a word that is not one, a repeated digit). */
export type ErrorDeCarrera =
  | 'NO_EXISTE'
  | 'OTRO_JUEGO'
  | 'NO_REPARTIDA'
  | 'NO_ES_TU_ASIENTO'
  | 'NO_ERES_EL_HOST'
  | 'OCUPADA'
  | 'NO_JUEGAS'
  | 'NO_EMPEZO'
  | 'YA_TERMINASTE'
  | 'CERRADA'
  | (string & {})

export type ResultadoDeCarrera<V> =
  | { readonly ok: true; readonly mesa: MesaCarrera<V> }
  | { readonly ok: false; readonly code: ErrorDeCarrera }

type Fila = NonNullable<Awaited<ReturnType<typeof cargar>>>

function cargar(codigo: string) {
  return prisma.partida.findUnique({
    where: { codigo: limpiarCodigo(codigo) },
    include: { asientos: true },
  })
}

/** A game's race, refereed: its id on the row, its try, and its view. */
export function arbitroDeCarrera<I extends IntentoBase, V>(juego: {
  readonly id: string
  readonly intentar: (
    estado: EstadoCarrera<I>,
    asiento: number,
    texto: string,
    ahora: number,
  ) => { ok: true; estado: EstadoCarrera<I> } | { ok: false; code: string }
  readonly vista: (estado: EstadoCarrera<I>, asiento: number, ahora: number) => V
  /**
   * Once, when the race closes (Phase 118): Palabras keeps what each
   * signed-in player played. Awaited, so a serverless function does not end
   * before it is written.
   */
  readonly alCerrar?: (partidaId: string) => Promise<void>
  /** «Cada uno pone uno» (Phase 112): set your secret for the others. */
  readonly poner?: (
    estado: EstadoCarrera<I>,
    asiento: number,
    texto: string,
    ahora: number,
  ) => { ok: true; estado: EstadoCarrera<I> } | { ok: false; code: string }
}) {
  type Resultado = ResultadoDeCarrera<V>

  async function abrir(codigo: string, secreto: string) {
    // The panel's edits to the dictionary (Phase 147), before any word is checked.
    const [fila] = await Promise.all([cargar(codigo), alDiaConElDiccionario()])
    if (!fila) return { ok: false as const, code: 'NO_EXISTE' as const }
    if (fila.juego !== juego.id) return { ok: false as const, code: 'OTRO_JUEGO' as const }
    if (!fila.estado) return { ok: false as const, code: 'NO_REPARTIDA' as const }
    const asiento = fila.asientos.find((a) => a.secreto === secreto)
    if (!asiento) return { ok: false as const, code: 'NO_ES_TU_ASIENTO' as const }
    return { ok: true as const, fila, asiento }
  }

  function publicar(fila: Fila, estado: EstadoCarrera<I>, asiento: number, ahora: number): MesaCarrera<V> {
    return {
      vista: juego.vista(estado, asiento, ahora),
      ahora,
      asientos: [...fila.asientos]
        .sort((a, b) => a.indice - b.indice)
        .map(({ indice, alias, esHost }) => ({ indice, alias, esHost })),
    }
  }

  /** Write only if the stored state is still the one this was computed from. */
  async function escribir(fila: Fila, estado: EstadoCarrera<I>, ahora: number): Promise<boolean> {
    const cierra = cerrada(estado, ahora)
    const escrito = await prisma.partida.updateMany({
      where: { id: fila.id, estado: fila.estado },
      data: {
        estado: JSON.stringify(estado),
        fase: cierra ? 'terminada' : 'jugando',
      },
    })
    // This write closed it: the compare-and-swap makes it the only one.
    if (escrito.count > 0 && cierra && fila.fase !== 'terminada') await juego.alCerrar?.(fila.id)
    return escrito.count > 0
  }

  /** Read the race — and, being a request, mark it over if it has closed. */
  async function leer(codigo: string, secreto: string, ahora = Date.now()): Promise<Resultado> {
    const abierta = await abrir(codigo, secreto)
    if (!abierta.ok) return abierta
    const { fila, asiento } = abierta
    const estado = JSON.parse(fila.estado!) as EstadoCarrera<I>
    if (fila.fase === 'jugando' && cerrada(estado, ahora)) {
      const marcada = await prisma.partida.updateMany({
        where: { id: fila.id, fase: 'jugando' },
        data: { fase: 'terminada' },
      })
      if (marcada.count > 0) await juego.alCerrar?.(fila.id)
    }
    if (!asiento.retirado) await senalar(fila.id, asiento.indice, asiento.ultimaSenal, ahora)
    return { ok: true, mesa: publicar(fila, estado, asiento.indice, ahora) }
  }

  /** One try. Refused tries cost nothing and change nothing. */
  function intentar(codigo: string, secreto: string, texto: string, ahora = Date.now()) {
    return cambiar(codigo, secreto, ahora, (estado, asiento) =>
      juego.intentar(estado, asiento, texto, ahora),
    )
  }

  /** Set your secret for the others; refused, like a try, if it is not one. */
  function poner(codigo: string, secreto: string, texto: string, ahora = Date.now()) {
    const ponerla = juego.poner
    if (!ponerla) return Promise.resolve<Resultado>({ ok: false, code: 'NO_SE_PONE' })
    return cambiar(codigo, secreto, ahora, (estado, asiento) => ponerla(estado, asiento, texto, ahora))
  }

  /** A change to the stored race, retried on top of whatever landed first. */
  async function cambiar(
    codigo: string,
    secreto: string,
    ahora: number,
    cambio: (
      estado: EstadoCarrera<I>,
      asiento: number,
    ) => { ok: true; estado: EstadoCarrera<I> } | { ok: false; code: string },
  ): Promise<Resultado> {
    const abierta = await abrir(codigo, secreto)
    if (!abierta.ok) return abierta
    const { asiento } = abierta
    let fila = abierta.fila

    for (let vez = 0; vez < 6; vez++) {
      const estado = JSON.parse(fila.estado!) as EstadoCarrera<I>
      const resultado = cambio(estado, asiento.indice)
      if (!resultado.ok) return { ok: false, code: resultado.code }
      if (await escribir(fila, resultado.estado, ahora)) {
        return { ok: true, mesa: publicar(fila, resultado.estado, asiento.indice, ahora) }
      }
      fila = (await cargar(codigo))!
    }
    return { ok: false, code: 'OCUPADA' }
  }

  /** The host ends the race: everybody's standing is final as it is. */
  async function cerrarLa(codigo: string, secreto: string, ahora = Date.now()): Promise<Resultado> {
    const abierta = await abrir(codigo, secreto)
    if (!abierta.ok) return abierta
    if (!abierta.asiento.esHost) return { ok: false, code: 'NO_ERES_EL_HOST' }
    let fila = abierta.fila
    for (let vez = 0; vez < 6; vez++) {
      const estado = cerrar(JSON.parse(fila.estado!) as EstadoCarrera<I>, ahora)
      if (await escribir(fila, estado, ahora)) {
        return { ok: true, mesa: publicar(fila, estado, abierta.asiento.indice, ahora) }
      }
      fila = (await cargar(codigo))!
    }
    return { ok: false, code: 'OCUPADA' }
  }

  /**
   * Set the secret in play aside (Phase 134) and open the next — or, with
   * `hacia`, the one set aside at that place in the list.
   */
  function pasar(codigo: string, secreto: string, hacia?: number, ahora = Date.now()) {
    return cambiar(codigo, secreto, ahora, (estado, asiento) => pasarEn(estado, asiento, ahora, hacia))
  }

  return { leer, intentar, poner, pasar, cerrar: cerrarLa }
}

/** Leaving on purpose: ranked with what they finished, waited for by nobody. */
export async function retirarDeCarrera(
  partidaId: string,
  indice: number,
  /** Called once if this departure closes the race (Phase 118). */
  alCerrar?: (partidaId: string) => Promise<void>,
): Promise<void> {
  for (let vez = 0; vez < 6; vez++) {
    const fila = await prisma.partida.findUniqueOrThrow({ where: { id: partidaId } })
    const ahora = Date.now()
    const estado = retirarJugador(JSON.parse(fila.estado!) as EstadoCarrera<IntentoBase>, indice, ahora)
    const [escrito] = await prisma.$transaction([
      prisma.partida.updateMany({
        where: { id: partidaId, estado: fila.estado },
        data: {
          estado: JSON.stringify(estado),
          fase: cerrada(estado, ahora) ? 'terminada' : 'jugando',
        },
      }),
      prisma.asiento.updateMany({
        where: { partidaId, indice },
        data: { retirado: true },
      }),
    ])
    if (escrito.count > 0) {
      if (cerrada(estado, ahora) && fila.fase !== 'terminada') await alCerrar?.(partidaId)
      return
    }
  }
}

/** Presence, written at most twice a minute — the panel asks in minutes. */
async function senalar(partidaId: string, indice: number, ultima: Date | null, ahora: number) {
  if (ultima && ahora - ultima.getTime() < 30_000) return
  await prisma.asiento.updateMany({
    where: { partidaId, indice },
    data: { ultimaSenal: new Date(ahora) },
  })
}
