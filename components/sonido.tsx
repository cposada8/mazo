'use client'

/**
 * The sound switch (Phase 151): in every game's «Cómo se juega», in
 * Carioca's menu and in the header — one choice, kept in this browser.
 */

import { useSyncExternalStore } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { encenderSonido, sonidoEncendido, suscribirSonido } from '@/lib/sonido'
import { cn } from '@/lib/utils'

export function useSonido(): boolean {
  return useSyncExternalStore(suscribirSonido, sonidoEncendido, () => false)
}

/** A row: «Sonidos», and a switch. */
export function InterruptorDeSonido({ className }: { className?: string }) {
  const encendido = useSonido()
  return (
    <label className={cn('bg-card flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5', className)}>
      {encendido ? <Volume2 className="size-4 shrink-0" aria-hidden /> : <VolumeX className="text-muted-foreground size-4 shrink-0" aria-hidden />}
      <span className="flex-1 text-sm">
        Sonidos
        <span className="text-muted-foreground block text-xs">Cortos y suaves: una tecla, una ficha, acierto, error</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={encendido}
        onChange={(e) => encenderSonido(e.target.checked)}
        className="accent-primary size-4"
      />
    </label>
  )
}

/** An icon button, for the header. */
export function BotonDeSonido({ className }: { className?: string }) {
  const encendido = useSonido()
  return (
    <button
      type="button"
      onClick={() => encenderSonido(!encendido)}
      aria-label={encendido ? 'Silenciar los sonidos' : 'Activar los sonidos'}
      aria-pressed={encendido}
      className={className}
    >
      {encendido ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
    </button>
  )
}
