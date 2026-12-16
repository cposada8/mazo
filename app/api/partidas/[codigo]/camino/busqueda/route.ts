/**
 * The breadth-first search on one ladder of a Camino race (Phase 144): only
 * for a ladder already ended in this seat's view (`busquedaEnCamino`).
 */

import type { NextRequest } from 'next/server'
import { busquedaEnCamino } from '@/lib/server/camino'

export async function GET(request: NextRequest, ctx: RouteContext<'/api/partidas/[codigo]/camino/busqueda'>) {
  const { codigo } = await ctx.params
  const secreto = request.nextUrl.searchParams.get('secreto') ?? ''
  const escalera = request.nextUrl.searchParams.get('escalera') ?? ''
  const resultado = await busquedaEnCamino(codigo, secreto, escalera)
  return Response.json(resultado, { status: resultado.ok ? 200 : resultado.code === 'NO_TERMINADA' ? 403 : 404 })
}
