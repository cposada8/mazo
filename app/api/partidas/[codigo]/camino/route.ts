/**
 * Camino de palabras on the server (Phase 125). GET reads this seat's
 * ladder and path, and of each rival how many steps. POST takes one step —
 * or a step back to a word on the path — or, for the host, closes the race.
 * The seat is never read from the body.
 */

import type { NextRequest } from 'next/server'
import { cerrarCamino, leerCamino, pasarEnCamino, pasoEnCamino, ponerEnCaminoAlServidor } from '@/lib/server/camino'

export async function GET(request: NextRequest, ctx: RouteContext<'/api/partidas/[codigo]/camino'>) {
  const { codigo } = await ctx.params
  const secreto = request.nextUrl.searchParams.get('secreto') ?? ''
  const resultado = await leerCamino(codigo, secreto)
  return Response.json(resultado, { status: resultado.ok ? 200 : 404 })
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/partidas/[codigo]/camino'>) {
  const { codigo } = await ctx.params
  const cuerpo = (await request.json()) as {
    secreto?: string
    palabra?: string
    cerrar?: boolean
    /** Set the ladder in play aside (Phase 134); with `hacia`, go back to that one. */
    pasar?: boolean
    hacia?: number
    /** «Camino a dos» (Phase 145): `palabra` is your word for the pair, not a step. */
    poner?: boolean
  }
  if (!cuerpo.secreto || (!cuerpo.cerrar && !cuerpo.pasar && typeof cuerpo.palabra !== 'string')) {
    return Response.json({ error: 'falta la identidad o la palabra' }, { status: 400 })
  }
  const resultado = cuerpo.cerrar
    ? await cerrarCamino(codigo, cuerpo.secreto)
    : cuerpo.poner
      ? await ponerEnCaminoAlServidor(codigo, cuerpo.secreto, cuerpo.palabra!.slice(0, 16))
    : cuerpo.pasar
      ? await pasarEnCamino(codigo, cuerpo.secreto, Number.isInteger(cuerpo.hacia) ? cuerpo.hacia : undefined)
    : await pasoEnCamino(codigo, cuerpo.secreto, cuerpo.palabra!.slice(0, 16))
  return Response.json(resultado, { status: resultado.ok ? 200 : 409 })
}
