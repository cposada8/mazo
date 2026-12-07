/**
 * Camino de palabras on the server (Phase 125): the shared race's referee
 * (`./carrera.ts`) with Camino's engine. The ladders live here; a phone
 * gets its own ladder in play and path, and of a rival only how many steps.
 */

import { type IntentoCamino, type VistaCamino, darPaso, vistaCamino } from '@/lib/engine/camino'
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
})

export const leerCamino = arbitro.leer
/** One step, or one step back. Refused ones cost nothing. */
export const pasoEnCamino = arbitro.intentar
export const cerrarCamino = arbitro.cerrar
/** Set the ladder in play aside, or go back to one (Phase 134). */
export const pasarEnCamino = arbitro.pasar

export function retirarDeCamino(partidaId: string, indice: number) {
  return retirarDeLaCarrera(partidaId, indice)
}
