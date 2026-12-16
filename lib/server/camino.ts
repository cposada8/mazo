/**
 * Camino de palabras on the server (Phase 125): the shared race's referee
 * (`./carrera.ts`) with Camino's engine. The ladders live here; a phone
 * gets its own ladder in play and path, and of a rival only how many steps.
 */

import { type IntentoCamino, type VistaCamino, darPaso, grafoDe, ponerEnCamino, vistaCamino } from '@/lib/engine/camino'
import { buscarCamino } from '@/lib/engine/camino/busqueda'
import { leerEscalera } from '@/lib/engine/camino/partida'
import { aceptadasDe } from '@/lib/engine/comun/diccionario/listas'
import {
  type MesaCarrera,
  type ResultadoDeCarrera,
  arbitroDeCarrera,
  retirarDeCarrera as retirarDeLaCarrera,
} from './carrera'

export type MesaCamino = MesaCarrera<VistaCamino>
export type ResultadoCamino = ResultadoDeCarrera<VistaCamino>

const arbitro = arbitroDeCarrera<IntentoCamino, VistaCamino>({
  id: 'camino',
  intentar: darPaso,
  vista: vistaCamino,
  // «Camino a dos» (Phase 145): each one puts a word.
  poner: ponerEnCamino,
})

export const leerCamino = arbitro.leer
/** One step, or one step back. Refused ones cost nothing. */
export const pasoEnCamino = arbitro.intentar
export const cerrarCamino = arbitro.cerrar
/** Set the ladder in play aside, or go back to one (Phase 134). */
export const pasarEnCamino = arbitro.pasar
/** «Camino a dos» (Phase 145): put your word; once both are in, the search decides. */
export const ponerEnCaminoAlServidor = arbitro.poner

export function retirarDeCamino(partidaId: string, indice: number) {
  return retirarDeLaCarrera(partidaId, indice)
}

/** The search on one ladder, as `components/camino/busqueda.tsx` reads it. */
export type BusquedaDeEscalera = {
  readonly largo: number
  readonly palabras: string
  readonly padres: readonly number[]
  readonly meta: number | null
  readonly total: number
}

/**
 * The breadth-first search on a ladder of the race (Phase 144), for the
 * graph. Never a way to cheat: it is given only for a ladder this player's
 * view already holds the shortest path of — one they ended, or any once the
 * race is closed — so it tells nothing they could still use.
 */
export async function busquedaEnCamino(
  codigo: string,
  secreto: string,
  escalera: string,
): Promise<{ ok: true; busqueda: BusquedaDeEscalera } | { ok: false; code: string }> {
  const leida = await leerCamino(codigo, secreto)
  if (!leida.ok) return leida
  if (!Object.hasOwn(leida.mesa.vista.soluciones, escalera)) return { ok: false, code: 'NO_TERMINADA' }
  const { inicio, meta } = leerEscalera(escalera)
  const largo = [...inicio].length
  const busqueda = buscarCamino(grafoDe(largo), inicio, meta)
  return {
    ok: true,
    busqueda: {
      largo,
      palabras: busqueda.palabras.join(''),
      padres: [...busqueda.padres],
      meta: busqueda.meta,
      total: aceptadasDe(largo).size,
    },
  }
}
