/**
 * What one player may see of a Camino race (Phase 124): the shared race's
 * view, with nothing public in a rival's step — never their words, which
 * would give the way away — plus what this game adds: the ladder you are
 * on and your path on it; how many steps each rival's path has on theirs;
 * and, for every ladder already ended in view, one shortest path.
 */

import { bolsaDe, indiceEnJuego, porPoner, tableroDe } from '../comun/carrera'
import { type VistaCarrera, vistaCarrera } from '../comun/vista-carrera'
import { caminoMasCorto, distanciasALaMeta, grafoDe } from './grafo'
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
  /**
   * For the graph (Phase 131): for every ladder ended in view, each word on
   * it anybody in view stood on — and the shortest path's — with its steps
   * to the goal.
   */
  readonly distancias: Readonly<Record<string, Readonly<Record<string, number>>>>
  /**
   * Once the race is closed — nobody can play any more — every ladder each
   * player walked into and never ended: the one they were on and those set
   * aside (the owner, 2026-12-07: stuck on the third, you still see
   * Pedrito's graph on it, and the shortest path). Empty before.
   */
  readonly sinTerminar: readonly SinTerminar[]
  /**
   * «Camino a dos» (Phase 145): whose word the ladder starts at, and the
   * last pair that had no path. While the words are being put, the race's
   * `puestas` says who has put theirs; never the other's word.
   */
  readonly pareja: {
    readonly anfitrion: number
    readonly sinCamino: { readonly de: string; readonly a: string } | null
  } | null
}

/** A ladder somebody walked into and never ended, as the race closed. */
export type SinTerminar = {
  readonly asiento: number
  readonly secreto: string
  /** Its place in that player's list. */
  readonly indice: number
  readonly intentos: readonly IntentoCamino[]
}

export function vistaCamino(estado: EstadoCamino, asiento: number, ahora: number): VistaCamino {
  const base = vistaCarrera(estado, asiento, ahora, () => null)
  const grafo = grafoDe(base.largo)
  const enJuego = (asientoDe: number) => {
    // «Camino a dos» (Phase 145): while the words are being put there is no
    // ladder yet — and the list would be the other's word, which is secret.
    if (porPoner(estado)) return null
    const tablero = tableroDe(estado, asientoDe)
    if (!tablero || tablero.terminoEn !== null) return null
    const secreto = bolsaDe(estado, asientoDe)[indiceEnJuego(tablero)]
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

  // At the close, every ladder anybody walked into and never ended.
  const sinTerminar: SinTerminar[] = []
  if (base.cerrada) {
    for (const tablero of estado.tableros) {
      if (tablero.terminoEn !== null && (tablero.apartadas ?? []).length === 0) continue
      const bolsa = bolsaDe(estado, tablero.asiento)
      const enJuegoAqui = indiceEnJuego(tablero)
      const abiertas = [
        ...(tablero.terminoEn === null ? [{ indice: enJuegoAqui, intentos: tablero.intentos }] : []),
        ...(tablero.apartadas ?? []),
      ]
      for (const { indice, intentos } of abiertas) {
        if (intentos.length > 0 && bolsa[indice]) sinTerminar.push({ asiento: tablero.asiento, secreto: bolsa[indice], indice, intentos })
      }
    }
  }

  // Every ended ladder in view, with the words each player in view typed on it.
  const vistas = new Map<string, Set<string>>()
  const ver = (t: { palabra: string; intentos: readonly { palabra: string }[] }) => {
    const palabras = vistas.get(t.palabra) ?? new Set<string>()
    for (const i of t.intentos) palabras.add(i.palabra)
    vistas.set(t.palabra, palabras)
  }
  for (const t of base.propio?.terminadas ?? []) ver(t)
  if (base.propio?.enCurso) ver(base.propio.enCurso)
  for (const rival of base.rivales) {
    for (const t of rival.palabras ?? []) ver(t)
    if (rival.enCurso) ver(rival.enCurso)
  }
  for (const t of sinTerminar) ver({ palabra: t.secreto, intentos: t.intentos })
  const soluciones: Record<string, readonly string[]> = {}
  const distancias: Record<string, Record<string, number>> = {}
  for (const [secreto, palabras] of vistas) {
    const { inicio, meta } = leerEscalera(secreto)
    const corto = caminoMasCorto(grafo, inicio, meta) ?? [inicio, meta]
    soluciones[secreto] = corto
    const hasta = distanciasALaMeta(grafo, meta)
    const suyas: Record<string, number> = {}
    for (const p of [inicio, ...palabras, ...corto]) {
      const d = hasta.get(p)
      if (d !== undefined) suyas[p] = d
    }
    distancias[secreto] = suyas
  }

  const pareja = estado.pareja ? { anfitrion: estado.pareja.anfitrion, sinCamino: estado.pareja.sinCamino ?? null } : null
  return { ...base, actual, conPistas: estado.pistas === true, pasos, soluciones, distancias, sinTerminar, pareja }
}
