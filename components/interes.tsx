'use client'

/**
 * Palabras de interés on a phone (Phase 123): which words this player has
 * starred, and the star itself. A guest gets no list, and so no star.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import type { Origen, PalabraDeInteres } from '@/lib/server/interes'
import { cn } from '@/lib/utils'

const CLAVE = ['interes'] as const

export function useInteres() {
  const cliente = useQueryClient()
  const { data } = useQuery({
    queryKey: CLAVE,
    staleTime: 60_000,
    queryFn: async (): Promise<PalabraDeInteres[] | null> => {
      const r = await fetch('/api/interes', { cache: 'no-store' })
      return r.ok ? ((await r.json()) as { palabras: PalabraDeInteres[] | null }).palabras : null
    },
  })
  const { mutate } = useMutation({
    mutationFn: async ({ palabra, origen }: { palabra: string; origen: Origen }) => {
      const r = await fetch('/api/interes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ palabra, origen }),
      })
      if (!r.ok) throw new Error('interes')
    },
    // The star answers at once; the list is read again after.
    onMutate: async ({ palabra, origen }) => {
      await cliente.cancelQueries({ queryKey: CLAVE })
      const antes = cliente.getQueryData<PalabraDeInteres[] | null>(CLAVE)
      if (antes) {
        const ya = antes.some((p) => p.palabra === palabra)
        cliente.setQueryData<PalabraDeInteres[]>(
          CLAVE,
          ya
            ? antes.filter((p) => p.palabra !== palabra)
            : [{ palabra, largo: [...palabra].length, origen, en: Date.now() }, ...antes],
        )
      }
      return { antes }
    },
    onError: (_e, _v, contexto) => cliente.setQueryData(CLAVE, contexto?.antes),
    onSettled: () => cliente.invalidateQueries({ queryKey: CLAVE }),
  })
  const marcadas = new Set((data ?? []).map((p) => p.palabra))
  return {
    /** Null for a guest, or while it loads: draw no stars. */
    lista: data ?? null,
    activo: Array.isArray(data),
    marcada: (palabra: string) => marcadas.has(palabra),
    alternar: (palabra: string, origen: Origen) => mutate({ palabra, origen }),
  }
}

/** The star beside a revealed word; nothing for a guest. */
export function Estrella({
  palabra,
  origen = 'partida',
  className,
}: {
  palabra: string
  origen?: Origen
  className?: string
}) {
  const { activo, marcada, alternar } = useInteres()
  if (!activo || !palabra) return null
  const si = marcada(palabra)
  return (
    <button
      type="button"
      aria-pressed={si}
      aria-label={si ? `Quitar ${palabra} de tus palabras de interés` : `Marcar ${palabra} como palabra de interés`}
      title={si ? 'Quitar de tus palabras de interés' : 'Marcar como palabra de interés'}
      onClick={(e) => {
        e.stopPropagation()
        alternar(palabra, origen)
      }}
      className={cn(
        'hover:text-foreground -m-1 inline-flex shrink-0 items-center justify-center rounded p-1',
        si ? 'text-amber-500' : 'text-muted-foreground/60',
        className,
      )}
    >
      <Star className="size-3.5" fill={si ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}
