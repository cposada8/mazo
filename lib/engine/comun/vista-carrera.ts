/**
 * What one player may see of a guessing race (Phase 99, from Palabras'
 * Phase 83): their own board in full, the secrets they have ended — and of
 * every rival only how far, and the public half of each try (`publico`:
 * Palabras' colours, Punto y Fama's puntos and famas), never what was
 * guessed. Once the player looking can play no more, the rivals' ended
 * secrets come in full; once nobody can, so does the one each was on.
 */

import {
  type Apartada,
  type EstadoCarrera,
  type IntentoBase,
  type Modo,
  type Orden,
  type Puesto,
  type TableroDe,
  type Terminada,
  autoresDe,
  bolsaDe,
  castigoDe,
  cerrada,
  clasificacion,
  finDelTiempo,
  indiceDe,
  indiceEnJuego,
  intentosTotales,
  largoDe,
  modoDe,
  porPoner,
  sePuedePasar,
  tiempoDe,
  vidasDe,
  yaTermino,
} from './carrera'

export type VistaDeRivalEn<I extends IntentoBase, M> = {
  readonly asiento: number
  /** Secrets ended so far — the one they are on is this plus one. */
  readonly terminadas: number
  readonly acertadas: number
  /** They can play no more by their own doing: every secret ended, or no lives. */
  readonly termino: boolean
  /** Lives left in the time mode; null when there are none to lose. */
  readonly vidas: number | null
  /** Every try they have made, all secrets added up. A count, nothing guessed. */
  readonly intentos: number
  /**
   * The public half of each try on the secret they are on — named for
   * Palabras, where it is colours; in Punto y Fama it is puntos and famas.
   */
  readonly colores: readonly M[]
  /** Their time with penalties, once they finish. */
  readonly tiempo: number | null
  readonly retirado: boolean
  /**
   * Their ended secrets with every try. Once the player looking has finished,
   * all of them; before (Phase 120), only those the player looking has ended
   * too — and, in «cada uno pone uno», the one they set — so the table can
   * be opened mid-race without showing a secret not yet reached.
   */
  readonly palabras: readonly Terminada<I>[] | null
  /** The secret they were on when the race closed, with its tries and answer. */
  readonly enCurso: Terminada<I> | null
}

export type VistaCarrera<I extends IntentoBase, M> = {
  /** n secrets, or x minutes for the most. */
  readonly modo: Modo
  /** Epoch ms the time-limit race stops; null for n secrets. */
  readonly fin: number | null
  /** What a missed secret adds in the n-secrets race, ms. */
  readonly msCastigo: number
  readonly total: number
  /** Characters per secret in this race: letters, or digits. */
  readonly largo: number
  readonly inicio: number
  /** Null for somebody looking without a board. */
  readonly propio: {
    readonly asiento: number
    readonly terminadas: readonly Terminada<I>[]
    readonly intentos: readonly I[]
    readonly terminoEn: number | null
    readonly tiempo: number | null
    readonly retirado: boolean
    /** Lives left; null when there are none to lose. */
    readonly vidas: number | null
    /** The secret you were on when the race closed; null while anybody can play. */
    readonly enCurso: Terminada<I> | null
    /** Passing (Phase 134): the place in the list of the one in play, and those set aside. */
    readonly enJuego: number
    readonly apartadas: readonly Apartada<I>[]
  } | null
  /** May a secret be set aside in this race (Phase 134). */
  readonly pasar: boolean
  /** Lives each player started with; null in a race without them. */
  readonly vidasIniciales: number | null
  readonly rivales: readonly VistaDeRivalEn<I, M>[]
  readonly cerrada: boolean
  /** The standings — final once `cerrada`, provisional before. */
  readonly clasificacion: readonly Puesto[]
  /** How finishers are ranked: by time, by fewer tries (Punto y Fama's sets), or by score (Camino). */
  readonly orden: 'tiempo' | Orden
  /**
   * «Cada uno pone uno» (Phase 112); null in a race with one list. Who has
   * set theirs — a yes or no, never the secret — and your own, which is
   * yours to see. `abierta` once every secret is in.
   */
  readonly puestas: {
    readonly abierta: boolean
    readonly quien: readonly { readonly asiento: number; readonly puso: boolean }[]
    readonly mia: string | null
    /** The seats whose secrets you guess, in your order. */
    readonly autores: readonly number[]
  } | null
}

export function vistaCarrera<I extends IntentoBase, M>(
  estado: EstadoCarrera<I>,
  asiento: number,
  ahora: number,
  publico: (intento: I) => M,
): VistaCarrera<I, M> {
  const mio = estado.tableros.find((t) => t.asiento === asiento) ?? null
  const veoTodo = mio !== null && yaTermino(estado, mio, ahora)
  // A secret nobody ended is revealed only when nobody can play any more.
  const cerro = cerrada(estado, ahora)
  const enCursoDe = (t: TableroDe<I>): Terminada<I> | null =>
    cerro && t.terminoEn === null && t.intentos.length > 0
      ? {
          palabra: bolsaDe(estado, t.asiento)[indiceEnJuego(t)],
          acertada: false,
          intentos: t.intentos,
          sinTerminar: true,
          indice: indiceEnJuego(t),
          ...(estado.puestas ? { autor: autoresDe(estado, t.asiento)[indiceEnJuego(t)] } : {}),
        }
      : null
  const modo = modoDe(estado)
  // Mid-race (Phase 120): a rival's ended secrets that the player looking
  // has ended too — the same place in a shared list, or the same setter in
  // «cada uno pone uno», plus the one they set themselves.
  const yaVistas = (t: TableroDe<I>): readonly Terminada<I>[] | null => {
    if (veoTodo) return t.terminadas
    if (!mio) return null
    if (!estado.puestas) {
      // The same places in the shared list — with passing, not the first n.
      const mias = new Set(mio.terminadas.map(indiceDe))
      return t.terminadas.filter((p, i) => mias.has(indiceDe(p, i)))
    }
    const autores = new Set(mio.terminadas.map((p) => p.autor))
    return t.terminadas.filter((p) => p.autor === asiento || autores.has(p.autor))
  }
  return {
    modo,
    fin: finDelTiempo(estado),
    msCastigo: castigoDe(estado),
    total: bolsaDe(estado, asiento).length,
    largo: largoDe(estado),
    inicio: estado.inicio,
    propio: mio && {
      asiento: mio.asiento,
      terminadas: mio.terminadas,
      intentos: mio.intentos,
      terminoEn: mio.terminoEn,
      tiempo: tiempoDe(mio, modo, castigoDe(estado)),
      retirado: mio.retirado,
      vidas: vidasDe(estado, mio),
      enCurso: enCursoDe(mio),
      enJuego: indiceEnJuego(mio),
      apartadas: mio.apartadas ?? [],
    },
    pasar: sePuedePasar(estado),
    vidasIniciales: modo === 'tiempo' && estado.vidas ? estado.vidas : null,
    rivales: estado.tableros
      .filter((t) => t.asiento !== asiento)
      .map((t) => ({
        asiento: t.asiento,
        terminadas: t.terminadas.length,
        acertadas: t.terminadas.filter((p) => p.acertada).length,
        termino: t.terminoEn !== null,
        vidas: vidasDe(estado, t),
        intentos: intentosTotales(t),
        colores: t.intentos.map(publico),
        tiempo: tiempoDe(t, modo, castigoDe(estado)),
        retirado: t.retirado,
        palabras: yaVistas(t),
        enCurso: veoTodo ? enCursoDe(t) : null,
      })),
    cerrada: cerro,
    clasificacion: clasificacion(estado),
    orden: estado.orden ?? 'tiempo',
    puestas: estado.puestas
      ? {
          abierta: !porPoner(estado),
          quien: estado.puestas.map((p) => ({ asiento: p.asiento, puso: p.secreto !== null })),
          mia: estado.puestas.find((p) => p.asiento === asiento)?.secreto ?? null,
          autores: autoresDe(estado, asiento),
        }
      : null,
  }
}
