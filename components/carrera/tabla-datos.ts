/**
 * The finish table's data (Phase 92; shared by both guessing games since Phase 102), apart from its drawing so it can be
 * tested: players as columns in standing order, words as rows in bag order.
 *
 * Built from one player's view only. It holds a rival's letters only when
 * the view does — once the player looking has finished (Phase 88's rule).
 */

import type { IntentoBase, Puesto, Terminada } from '@/lib/engine/comun/carrera'
import type { VistaCarrera } from '@/lib/engine/comun/vista-carrera'

export type ColumnaDeLlegada<I extends IntentoBase = IntentoBase> = {
  readonly asiento: number
  readonly puesto: Puesto
  /** Every word this player has ended, in bag order; null if not to be shown. */
  readonly palabras: readonly Terminada<I>[] | null
}

export type FilaDeLlegada<I extends IntentoBase = IntentoBase> = {
  /** 0-based place in the bag. */
  readonly indice: number
  /** The word, from whichever column has ended it. */
  readonly palabra: string
  /** One cell per column, in column order; null where that player never ended it. */
  readonly celdas: readonly (Terminada<I> | null)[]
  /**
   * «Cada uno pone uno» (Phase 113): the seat that set this row's secret —
   * its own column has nothing to guess. Absent in a race with one list.
   */
  readonly autor?: number
}

export function tablaDeLlegada<I extends IntentoBase, M>(vista: VistaCarrera<I, M>): {
  columnas: ColumnaDeLlegada<I>[]
  filas: FilaDeLlegada<I>[]
} {
  // Each player's ended words, then — once the race is closed — the one they
  // were on, unfinished, so a word cut off by the clock is never lost.
  const conEnCurso = (
    terminadas: readonly Terminada<I>[] | null,
    enCurso: Terminada<I> | null,
  ) => (terminadas && enCurso ? [...terminadas, enCurso] : terminadas)
  const palabrasDe = (asiento: number): readonly Terminada<I>[] | null => {
    if (vista.propio?.asiento === asiento) {
      return conEnCurso(vista.propio.terminadas, vista.propio.enCurso)
    }
    const rival = vista.rivales.find((r) => r.asiento === asiento)
    return rival ? conEnCurso(rival.palabras, rival.enCurso) : null
  }

  // Standing order is the race's own (`clasificacion`): fastest, or most words.
  const columnas = vista.clasificacion.map((puesto) => ({
    asiento: puesto.asiento,
    puesto,
    palabras: palabrasDe(puesto.asiento),
  }))

  // «Cada uno pone uno»: every list is different, so a row is a secret —
  // whoever set it — and not a place in the bag. Each column's cell is
  // that player's go at it, wherever in their own order it came.
  if (vista.puestas) {
    // Mid-race (Phase 120), only the words you have ended, and your own.
    const enCarrera = !vista.cerrada && vista.propio !== null && vista.propio.terminoEn === null
    const vistas = new Set(vista.propio?.terminadas.map((p) => p.autor))
    const autores = vista.puestas.quien
      .map((q) => q.asiento)
      .filter((a) => !enCarrera || a === vista.propio!.asiento || vistas.has(a))
      .sort((a, b) => a - b)
    const filas = autores.map((autor, indice) => {
      const celdas = columnas.map((c) => c.palabras?.find((p) => p.autor === autor) ?? null)
      const palabra =
        celdas.find((c) => c !== null)?.palabra ??
        (autor === vista.propio?.asiento ? (vista.puestas!.mia ?? '') : '')
      return { indice, palabra, celdas, autor }
    })
    return { columnas, filas }
  }

  // A row for every place in the list somebody ended — by place, since with
  // passing (Phase 134) the secrets are ended out of order.
  const enLugar = columnas.map((c) => new Map((c.palabras ?? []).map((p, i) => [p.indice ?? i, p])))
  const lugares = [...new Set(enLugar.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b)
  const filas = lugares.map((lugar, indice) => {
    const celdas = enLugar.map((m) => m.get(lugar) ?? null)
    const palabra = celdas.find((c) => c !== null)!.palabra
    return { indice, palabra, celdas }
  })

  return { columnas, filas }
}

/**
 * The secret that resisted most (Phase 113): got by the fewest, then the most
 * tries on average among those who ended it. Null with fewer than two rows,
 * or before anyone ended any.
 */
export function laMasDificil<I extends IntentoBase>(filas: readonly FilaDeLlegada<I>[]): {
  fila: FilaDeLlegada<I>
  acertaron: number
  jugaron: number
} | null {
  const medidas = filas
    .map((fila) => {
      const jugadas = fila.celdas.filter((c): c is Terminada<I> => c !== null && !c.sinTerminar)
      const acertaron = jugadas.filter((c) => c.acertada).length
      const promedio =
        jugadas.reduce((suma, c) => suma + c.intentos.length, 0) / Math.max(1, jugadas.length)
      return { fila, acertaron, jugaron: jugadas.length, promedio }
    })
    .filter((m) => m.jugaron > 0)
  if (filas.length < 2 || medidas.length === 0) return null
  medidas.sort(
    (a, b) => a.acertaron / a.jugaron - b.acertaron / b.jugaron || b.promedio - a.promedio,
  )
  const { fila, acertaron, jugaron } = medidas[0]
  return { fila, acertaron, jugaron }
}
