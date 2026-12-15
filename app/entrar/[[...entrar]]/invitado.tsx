'use client'

/**
 * Entering as a guest (Phase 116): a name and nothing more. It becomes the
 * alias at every table, as the alias always was; the one this phone already
 * had is offered first.
 */

import { Loader2, LogIn } from 'lucide-react'
import { useState } from 'react'
import { useIdentidad } from '@/components/identidad'
import { MAX_NOMBRE } from '@/lib/entrada'

export function EntradaDeInvitado({ volver }: { volver: string }) {
  const { identidad, cambiarAlias } = useIdentidad()
  const [nombre, setNombre] = useState<string | null>(null)
  const [entrando, setEntrando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const valor = nombre ?? identidad?.alias ?? ''

  const entrar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    const limpio = valor.trim()
    if (!limpio) return setAviso('Escribe un nombre.')
    setEntrando(true)
    setAviso(null)
    const respuesta = await fetch('/api/entrada', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nombre: limpio }),
    }).catch(() => null)
    if (!respuesta?.ok) {
      setEntrando(false)
      return setAviso('No se pudo entrar. Intenta otra vez.')
    }
    cambiarAlias(limpio)
    // A full load, so the door sees the new cookie on the way in.
    window.location.assign(volver)
  }

  return (
    <form onSubmit={entrar} className="flex w-full flex-col gap-2">
      <label htmlFor="nombre" className="text-sm font-medium">
        Entrar como invitado
      </label>
      <div className="flex gap-2">
        <input
          id="nombre"
          value={valor}
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder="Tu nombre"
          maxLength={MAX_NOMBRE}
          autoComplete="nickname"
          className="border-input bg-background min-w-0 flex-1 rounded-md border px-3 py-3 text-sm"
        />
        <button
          type="submit"
          disabled={entrando}
          className="bg-primary text-primary-foreground flex items-center gap-2 rounded-md px-4 py-3 text-sm font-medium disabled:opacity-50"
        >
          {entrando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogIn className="size-4" aria-hidden />}
          Entrar
        </button>
      </div>
      <p className="text-muted-foreground text-xs">
        Solo un nombre: es el que verán en la mesa. Con cuenta, además, se guardan tus estadísticas.
      </p>
      {aviso && (
        <p className="text-destructive text-sm" role="alert">
          {aviso}
        </p>
      )}
    </form>
  )
}
