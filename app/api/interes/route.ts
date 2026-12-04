/**
 * Palabras de interés (Phase 123). GET: the signed-in player's starred words
 * (null for a guest — no stars are drawn). POST { palabra, origen }: star or
 * unstar one.
 */

import { NextResponse } from 'next/server'
import { alternarInteres, listarInteres, palabraValida } from '@/lib/server/interes'
import { usuarioDeLaPuerta } from '@/lib/server/quien'

export async function GET() {
  const usuario = await usuarioDeLaPuerta()
  return NextResponse.json({ palabras: usuario ? await listarInteres(usuario) : null })
}

export async function POST(pedido: Request) {
  const usuario = await usuarioDeLaPuerta()
  if (!usuario) return NextResponse.json({ code: 'SIN_CUENTA' }, { status: 401 })
  const cuerpo = (await pedido.json().catch(() => null)) as { palabra?: unknown; origen?: unknown } | null
  const palabra = palabraValida(cuerpo?.palabra)
  if (!palabra) return NextResponse.json({ code: 'NO_ES_PALABRA' }, { status: 400 })
  const origen = cuerpo?.origen === 'estadisticas' ? 'estadisticas' : 'partida'
  return NextResponse.json({ palabra, marcada: await alternarInteres(usuario, palabra, origen) })
}
