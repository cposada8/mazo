'use server'

/**
 * «Buscar un camino» (Phase 136), behind the panel's key (the owner,
 * 2026-12-15): it solves any ladder in a second, so in a race it would be a
 * way to cheat. A Server Action is a POST anyone can send, so it checks the
 * key again. The words go as one string — every word is the same length —
 * and the parents as indexes, so even a six-letter search stays small.
 */

import { cookies } from 'next/headers'
import { grafoDe } from '@/lib/engine/camino'
import { buscarCamino } from '@/lib/engine/camino/busqueda'
import { esLargoCamino, LARGOS_CAMINO } from '@/lib/engine/camino/opciones'
import { aceptadasDe, normalizar } from '@/lib/engine/comun/diccionario/listas'
import { COOKIE_DEL_PANEL, claveCorrecta } from '@/lib/server/panel'
import { alDiaConElDiccionario } from '@/lib/server/diccionario'

export type RespuestaDeBusqueda =
  | { readonly mensaje: string }
  | { readonly largo: number; readonly palabras: string; readonly padres: number[]; readonly meta: number | null; readonly total: number }

export async function buscar(desde: string, hasta: string): Promise<RespuestaDeBusqueda> {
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
  const palabras = aceptadasDe(largo)
  for (const palabra of [de, a]) {
    if (!palabras.has(palabra)) return { mensaje: `${palabra} no está en la lista de palabras.` }
  }
  const busqueda = buscarCamino(grafoDe(largo), de, a)
  return { largo, palabras: busqueda.palabras.join(''), padres: [...busqueda.padres], meta: busqueda.meta, total: palabras.size }
}
