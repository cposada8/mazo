/**
 * What one player may see of a Camino race (Phase 124): the shared race's
 * view, with nothing public in a rival's step — never their words, which
 * would give the way away — plus what this game adds: the ladder you are
 * on and your path on it; how many steps each rival's path has on theirs;
 * and, for every ladder already ended in view, one shortest path.
 */

import { bolsaDe, tableroDe } from '../comun/carrera'
import { type VistaCarrera, vistaCarrera } from '../comun/vista-carrera'
import { caminoMasCorto, grafoDe } from './grafo'
import { type EstadoCamino, type IntentoCamino, type Pista, caminoDe, leerEscalera, pistasAqui } from './partida'

export type VistaCamino = VistaCarrera<IntentoCamino, null> & {
  /** Your ladder in play and your path on it; null when you are done or have no board. */
  readonly actual: {
    readonly inicio: string
    readonly meta: string
    readonly par: number
    readonly camino: readonly string[]
    /** The hints asked from the word you are on, in order (Phase 130). */
    readonly pistas: readonly Pista[]
  } | null
  /** May a hint be asked in this race (Phase 130). */
  readonly conPistas: boolean
  /** Steps on each rival's path on the ladder they are on, by seat. */
  readonly pasos: Readonly<Record<number, number>>
  /** A shortest path — the one with the most common words — for every ladder ended in view. */
  readonly soluciones: Readonly<Record<string, readonly string[]>>
}

export function vistaCamino(estado: EstadoCamino, asiento: number, ahora: number): VistaCamino {
  const base = vistaCarrera(estado, asiento, ahora, () => null)
  const grafo = grafoDe(base.largo)
  const enJuego = (asientoDe: number) => {
    const tablero = tableroDe(estado, asientoDe)
    if (!tablero || tablero.terminoEn !== null) return null
    const secreto = bolsaDe(estado, asientoDe)[tablero.terminadas.length]
    return secreto ? { secreto, tablero } : null
  }

  const mio = base.propio && !base.cerrada ? enJuego(asiento) : null
  const actual = mio
    ? {
        ...leerEscalera(mio.secreto),
        camino: caminoDe(mio.secreto, mio.tablero.intentos),
        pistas: pistasAqui(mio.tablero.intentos),
      }
    : null

  const pasos: Record<number, number> = {}
  for (const rival of base.rivales) {
    const suyo = enJuego(rival.asiento)
    pasos[rival.asiento] = suyo ? caminoDe(suyo.secreto, suyo.tablero.intentos).length - 1 : 0
  }

  const vistas = new Set<string>()
  for (const t of base.propio?.terminadas ?? []) vistas.add(t.palabra)
  if (base.propio?.enCurso) vistas.add(base.propio.enCurso.palabra)
  for (const rival of base.rivales) {
    for (const t of rival.palabras ?? []) vistas.add(t.palabra)
    if (rival.enCurso) vistas.add(rival.enCurso.palabra)
  }
  const soluciones: Record<string, readonly string[]> = {}
  for (const secreto of vistas) {
    const { inicio, meta } = leerEscalera(secreto)
    soluciones[secreto] = caminoMasCorto(grafo, inicio, meta) ?? [inicio, meta]
  }

  return { ...base, actual, conPistas: estado.pistas === true, pasos, soluciones }
}
