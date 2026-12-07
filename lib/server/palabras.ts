/**
 * Palabras on the server (Phase 86): the referee of the race — since Phase
 * 99 the shared one (`./carrera.ts`), run with Palabras' engine and view.
 * The names the routes and tests have always used are kept.
 */

import {
  type Color,
  type Intento,
  type VistaPalabras,
  intentar,
  ponerPalabra,
  vistaPalabras,
} from '@/lib/engine/palabras'
import {
  type MesaCarrera,
  type ResultadoDeCarrera,
  arbitroDeCarrera,
  retirarDeCarrera as retirarDeLaCarrera,
} from './carrera'
import { registrarPalabras } from './registro'

export { type ErrorDeCarrera } from './carrera'

/** Leaving a Palabras race; if it closes the race, what was played is kept (Phase 118). */
export function retirarDeCarrera(partidaId: string, indice: number) {
  return retirarDeLaCarrera(partidaId, indice, registrarPalabras)
}

export type MesaPalabras = MesaCarrera<VistaPalabras>
export type ResultadoCarrera = ResultadoDeCarrera<VistaPalabras>

const arbitro = arbitroDeCarrera<Intento, VistaPalabras>({
  id: 'palabras',
  intentar,
  vista: vistaPalabras,
  poner: ponerPalabra,
  alCerrar: registrarPalabras,
})

/** Read the race — and, being a request, mark it over if it has closed. */
export const leerCarrera = arbitro.leer
/** One try. Refused tries cost nothing and change nothing. */
export const intentarEnCarrera = arbitro.intentar
/** «Cada uno pone una» (Phase 113): your word for the others. */
export const ponerEnCarrera = arbitro.poner
/** The host ends the race: everybody's standing is final as it is. */
export const cerrarCarrera = arbitro.cerrar
/** Set the word in play aside, or go back to one (Phase 134). */
export const pasarEnCarrera = arbitro.pasar

export type { Color }
