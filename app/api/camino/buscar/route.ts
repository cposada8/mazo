/**
 * «Buscar un camino» (Phase 136). GET ?de=CASA&a=MAMA: the breadth-first
 * search between the two, in the order it went. The words go as one string
 * — every word is the same length — and the parents as indexes, so even a
 * six-letter search that sees twenty thousand words stays small.
 */

import { NextResponse } from 'next/server'
import { grafoDe } from '@/lib/engine/camino'
import { buscarCamino } from '@/lib/engine/camino/busqueda'
import { esLargoCamino, LARGOS_CAMINO } from '@/lib/engine/camino/opciones'
import { aceptadasDe, normalizar } from '@/lib/engine/comun/diccionario/listas'

const error = (mensaje: string) => NextResponse.json({ mensaje }, { status: 400 })

export async function GET(pedido: Request) {
  const url = new URL(pedido.url)
  const de = normalizar(url.searchParams.get('de') ?? '')
  const a = normalizar(url.searchParams.get('a') ?? '')
  if (!de || !a) return error('Escribe las dos palabras.')
  const largo = [...de].length
  if ([...a].length !== largo) return error('Las dos palabras deben tener el mismo largo.')
  if (!esLargoCamino(largo)) return error(`Las palabras deben tener ${LARGOS_CAMINO.join(', ').replace(/, (\d+)$/, ' o $1')} letras.`)
  const palabras = aceptadasDe(largo)
  for (const palabra of [de, a]) {
    if (!palabras.has(palabra)) return error(`${palabra} no está en la lista de palabras.`)
  }
  const busqueda = buscarCamino(grafoDe(largo), de, a)
  return NextResponse.json(
    { largo, palabras: busqueda.palabras.join(''), padres: busqueda.padres, meta: busqueda.meta, total: palabras.size },
    { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, immutable' } },
  )
}
