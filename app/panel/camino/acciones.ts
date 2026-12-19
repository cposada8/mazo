'use server'

/**
 * «Buscar un camino» (Phase 136), behind the panel's key (the owner,
 * 2026-12-15): it solves any ladder in a second, so in a race it would be a
 * way to cheat. A Server Action is a POST anyone can send, so it checks the
 * key again. The words go as one string — every word is the same length —
 * and the parents as indexes, so even a six-letter search stays small.
 *
 * Over the game's words, or the whole dictionary as it was before the
 * cleaning (Phase 149, the owner: «escoger entre las comunes o el
 * diccionario completo»).
 */

import { cookies } from 'next/headers'
import { grafoDe } from '@/lib/engine/camino'
import { buscarCamino } from '@/lib/engine/camino/busqueda'
import { esLargoCamino, LARGOS_CAMINO } from '@/lib/engine/camino/opciones'
import { aceptadasDe, normalizar } from '@/lib/engine/comun/diccionario/listas'
import { COOKIE_DEL_PANEL, claveCorrecta } from '@/lib/server/panel'
import { alDiaConElDiccionario, grafoCompletoDe } from '@/lib/server/diccionario'

export type RespuestaDeBusqueda =
  | { readonly mensaje: string }
  | { readonly largo: number; readonly palabras: string; readonly padres: number[]; readonly meta: number | null; readonly total: number }

/** Which words the search walks: the game's, or every word in the dictionary. */
export type Diccionario = 'comunes' | 'completo'

export async function buscar(desde: string, hasta: string, diccionario: Diccionario = 'comunes'): Promise<RespuestaDeBusqueda> {
  if (!claveCorrecta((await cookies()).get(COOKIE_DEL_PANEL)?.value)) {
    return { mensaje: 'Hace falta la clave del panel.' }
  }
  const de = normalizar(desde)
  const a = normalizar(hasta)
  if (!de || !a) return { mensaje: 'Escribe las dos palabras.' }
  const largo = [...de].length
  if ([...a].length !== largo) return { mensaje: 'Las dos palabras deben tener el mismo largo.' }
  if (!esLargoCamino(largo)) {
    return { mensaje: `Las palabras deben tener ${LARGOS_CAMINO.join(', ').replace(/, (\d+)$/, ' o $1')} letras.` }
  }
  await alDiaConElDiccionario()
  const completo = diccionario === 'completo'
  const grafo = completo ? await grafoCompletoDe(largo) : grafoDe(largo)
  const palabras = completo ? grafo.palabras : aceptadasDe(largo)
  for (const palabra of [de, a]) {
    if (!palabras.has(palabra)) {
      return {
        mensaje: completo
          ? `${palabra} no está en el diccionario.`
          : `${palabra} no está entre las palabras comunes. Prueba con el diccionario completo.`,
      }
    }
  }
  const busqueda = buscarCamino(grafo, de, a)
  return { largo, palabras: busqueda.palabras.join(''), padres: [...busqueda.padres], meta: busqueda.meta, total: palabras.size }
}

export type RespuestaDeGrupos =
  | { readonly mensaje: string }
  | {
      readonly largo: number
      /** The dictionary's words, sorted, as one string: every word is `largo` letters. */
      readonly palabras: string
      /** How many words each dictionary holds at this length. */
      readonly comunes: number
      readonly completo: number
    }

/**
 * «Los grupos» (Phase 155): every word of a length, from the dictionary
 * chosen, for the page to split into groups itself. Behind the key like the
 * search: with every group's words in hand, a race's ladder is easy.
 */
export async function palabrasDeGrupos(largo: number, diccionario: Diccionario): Promise<RespuestaDeGrupos> {
  if (!claveCorrecta((await cookies()).get(COOKIE_DEL_PANEL)?.value)) {
    return { mensaje: 'Hace falta la clave del panel.' }
  }
  if (!esLargoCamino(largo)) {
    return { mensaje: `Las palabras deben tener ${LARGOS_CAMINO.join(', ').replace(/, (\d+)$/, ' o $1')} letras.` }
  }
  await alDiaConElDiccionario()
  const comunes = aceptadasDe(largo)
  const completo = (await grafoCompletoDe(largo)).palabras
  const elegidas = diccionario === 'completo' ? completo : comunes
  return { largo, palabras: [...elegidas].sort().join(''), comunes: comunes.size, completo: completo.size }
}
