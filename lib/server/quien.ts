/**
 * Who has come in (Phase 116): a signed-in player (Clerk) or a guest (the
 * signed cookie). Server only. The seat at a table is still claimed by the
 * per-browser `secreto` (Phase 32); this is who is *behind* the phone.
 */

import { auth, currentUser } from '@clerk/nextjs/server'
import { cookies } from 'next/headers'
import { COOKIE_INVITADO, hayPuerta, leerInvitado } from '@/lib/entrada'

export type Quien =
  | { readonly tipo: 'usuario'; readonly id: string; readonly nombre: string; readonly correo: string | null }
  | { readonly tipo: 'invitado'; readonly id: string; readonly nombre: string }

export async function quienSoy(): Promise<Quien | null> {
  if (!hayPuerta()) return null
  const { userId } = await auth()
  if (userId) {
    const usuario = await currentUser()
    const correo = usuario?.primaryEmailAddress?.emailAddress ?? null
    const nombre =
      usuario?.username ||
      [usuario?.firstName, usuario?.lastName].filter(Boolean).join(' ') ||
      correo?.split('@')[0] ||
      'Jugador'
    return { tipo: 'usuario', id: userId, nombre, correo }
  }
  const invitado = await leerInvitado((await cookies()).get(COOKIE_INVITADO)?.value)
  return invitado ? { tipo: 'invitado', id: invitado.id, nombre: invitado.nombre } : null
}

/** The signed-in player's id, or null for a guest or nobody (Phase 118). */
export async function usuarioDeLaPuerta(): Promise<string | null> {
  if (!hayPuerta()) return null
  const { userId } = await auth()
  return userId ?? null
}
