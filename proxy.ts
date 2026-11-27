/**
 * The door (Phase 116): every page is behind it, as in `fwc_2026` — not to
 * keep anyone out, but so the owner can see who comes in (Phase 117). A
 * signed-in player (Clerk) or a guest with a name (the signed cookie) goes
 * through; anyone else is sent to /entrar, and comes back where they were
 * going — an invitation link lands on its table after the name.
 *
 * Without Clerk's keys (tests, a bare checkout) there is no door at all.
 */

import { clerkMiddleware } from '@clerk/nextjs/server'
import { type NextRequest, NextResponse } from 'next/server'
import { COOKIE_INVITADO, hayPuerta, leerInvitado } from '@/lib/entrada'

/** The door itself, and what a browser fetches before it is through. */
const PUBLICAS = /^\/(entrar|registro)(\/|$)|^\/api\/entrada$|^\/manifest\.webmanifest$/
const esPublica = (request: NextRequest) => PUBLICAS.test(request.nextUrl.pathname)

const conPuerta = clerkMiddleware(async (auth, request) => {
  if (esPublica(request)) return
  const { userId } = await auth()
  if (userId) return
  if (await leerInvitado(request.cookies.get(COOKIE_INVITADO)?.value)) return
  // An API call has no page to be sent to: it is refused, and the page that
  // made it is already behind the door.
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ ok: false, code: 'SIN_ENTRADA' }, { status: 401 })
  }
  const puerta = new URL('/entrar', request.url)
  const volver = request.nextUrl.pathname + request.nextUrl.search
  if (volver !== '/') puerta.searchParams.set('volver', volver)
  return NextResponse.redirect(puerta)
})

export default hayPuerta() ? conPuerta : () => NextResponse.next()

export const config = {
  matcher: [
    // Every page and route, but not Next's own files nor static ones.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
