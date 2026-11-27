/**
 * One visit (Phase 117): the site's bar calls this once it knows who came
 * in. The first call in a browser session writes the visit and sets a
 * session cookie; every other call is a no-op — so the panel counts visits,
 * not pages.
 */

import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { COOKIE_VISITA } from '@/lib/entrada'
import { anotarEntrada } from '@/lib/server/entradas'
import { quienSoy } from '@/lib/server/quien'

export async function POST() {
  if ((await cookies()).get(COOKIE_VISITA)) return NextResponse.json({ ok: true, anotada: false })
  const quien = await quienSoy()
  if (!quien) return NextResponse.json({ ok: true, anotada: false })
  await anotarEntrada(quien)
  const respuesta = NextResponse.json({ ok: true, anotada: true })
  respuesta.cookies.set(COOKIE_VISITA, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
  return respuesta
}
