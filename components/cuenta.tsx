'use client'

/**
 * Who came in, in the site's bar (Phase 116): the name, whether it is an
 * account or a guest, and «Salir» — which signs out of the account, or drops
 * the guest's cookie, and shows the door again.
 *
 * A signed-in player's name becomes their alias the first time this phone
 * sees that account, as a guest's does when they type it at the door.
 */

import { useAuth, useClerk } from '@clerk/nextjs'
import { useQuery } from '@tanstack/react-query'
import { LogOut, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'
import { useIdentidad } from '@/components/identidad'
import type { Quien } from '@/lib/server/quien'

const CLAVE_DE_CUENTA = 'mazo:cuenta'
/** Once per page load; the server's session cookie makes it once per visit. */
let visitaAnunciada = false

function useQuien() {
  // Keyed by Clerk's session, so signing in or out reads who it is again.
  const { userId, isLoaded } = useAuth()
  return useQuery({
    queryKey: ['quien', userId ?? null],
    enabled: isLoaded,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Quien | null> => {
      const r = await fetch('/api/entrada', { cache: 'no-store' })
      return r.ok ? ((await r.json()) as { quien: Quien | null }).quien : null
    },
  })
}

export function Cuenta() {
  const { data: quien } = useQuien()
  const { cambiarAlias } = useIdentidad()

  // The visit, for the owner's panel (Phase 117): the server writes it once
  // per browser session, whatever page this is.
  useEffect(() => {
    if (!quien || visitaAnunciada) return
    visitaAnunciada = true
    void fetch('/api/entrada/visita', { method: 'POST' }).catch(() => null)
  }, [quien])

  useEffect(() => {
    if (quien?.tipo !== 'usuario') return
    try {
      if (localStorage.getItem(CLAVE_DE_CUENTA) === quien.id) return
      localStorage.setItem(CLAVE_DE_CUENTA, quien.id)
    } catch {
      return
    }
    cambiarAlias(quien.nombre)
  }, [quien, cambiarAlias])

  if (!quien) return null
  return (
    <span className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm">
      <UserRound className="size-3.5 shrink-0" aria-hidden />
      <Link
        href="/estadisticas"
        className="text-foreground max-w-32 truncate font-medium underline-offset-4 hover:underline"
        title={quien.tipo === 'invitado' ? `${quien.nombre} · invitado` : `${quien.nombre} · tus estadísticas`}
      >
        {quien.nombre}
      </Link>
      {quien.tipo === 'usuario' ? <SalirDeLaCuenta /> : <SalirComoInvitado />}
    </span>
  )
}

function SalirComoInvitado() {
  return (
    <button
      type="button"
      onClick={salirInvitado}
      aria-label="Salir"
      title="Salir: vuelves a la entrada, donde puedes iniciar sesión"
      className="hover:text-foreground hover:bg-accent flex size-9 items-center justify-center rounded-full transition-colors"
    >
      <LogOut className="size-3.5" aria-hidden />
    </button>
  )
}

async function salirInvitado() {
  await fetch('/api/entrada', { method: 'DELETE' }).catch(() => null)
  // A full load: the door must see the cookie gone, and nothing cached may stay.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign('/entrar')
}

function SalirDeLaCuenta() {
  const clerk = useClerk()
  return (
    <button
      type="button"
      onClick={() => void clerk.signOut({ redirectUrl: '/entrar' })}
      aria-label="Cerrar sesión"
      className="hover:text-foreground hover:bg-accent flex size-9 items-center justify-center rounded-full transition-colors"
    >
      <LogOut className="size-3.5" aria-hidden />
    </button>
  )
}
