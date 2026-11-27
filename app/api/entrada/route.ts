/**
 * The door's own route (Phase 116). Public: it is how a visitor gets in.
 *
 * GET — who has come in: `{ quien }`, null for nobody (or no door).
 * POST `{ nombre }` — enter as a guest: an id is minted, signed with the
 *   name into a cookie kept a year.
 * DELETE — leave as a guest: the cookie goes, and the door is shown again.
 */

import { NextResponse } from 'next/server'
import {
  COOKIE_INVITADO,
  COOKIE_VISITA,
  SEGUNDOS_DEL_INVITADO,
  firmarInvitado,
  hayPuerta,
  limpiarNombre,
  nuevoIdDeInvitado,
} from '@/lib/entrada'
import { quienSoy } from '@/lib/server/quien'

const opciones = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
})

export async function GET() {
  return NextResponse.json({ quien: await quienSoy() }, { headers: { 'cache-control': 'no-store' } })
}

export async function POST(request: Request) {
  if (!hayPuerta()) return NextResponse.json({ ok: false, code: 'SIN_PUERTA' }, { status: 404 })
  const cuerpo = (await request.json().catch(() => ({}))) as { nombre?: unknown }
  const nombre = limpiarNombre(cuerpo.nombre)
  if (!nombre) return NextResponse.json({ ok: false, code: 'NOMBRE' }, { status: 400 })

  const invitado = { id: nuevoIdDeInvitado(), nombre }
  const respuesta = NextResponse.json({ ok: true, quien: { tipo: 'invitado', ...invitado } })
  respuesta.cookies.set(COOKIE_INVITADO, await firmarInvitado(invitado), {
    ...opciones(),
    maxAge: SEGUNDOS_DEL_INVITADO,
  })
  return respuesta
}

export async function DELETE() {
  const respuesta = NextResponse.json({ ok: true })
  respuesta.cookies.set(COOKIE_INVITADO, '', { ...opciones(), maxAge: 0 })
  respuesta.cookies.set(COOKIE_VISITA, '', { ...opciones(), maxAge: 0 })
  return respuesta
}
