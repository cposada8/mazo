'use client'

/**
 * A sheet that rises from the bottom over a game (Phase 152): the game stays
 * in view above it, dimmed, and a tap there closes it — as do its ✕, Escape,
 * and a drag down on its handle. The rules of every game but el Mentiroso
 * open in one, and Carioca's descarte, history and comodines.
 *
 * It goes down before it closes, when it is closed from inside; the phone's
 * back (a layer of `useCapa`) takes it away at once.
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useEscape } from '@/components/capa'
import { cn } from '@/lib/utils'

/** How long it takes to go down: `hoja-baja` in globals.css lasts the same. */
const MS_BAJANDO = 200
/** A drag down further than this closes it; less, and it springs back. */
const PX_PARA_CERRAR = 90

export function Hoja({
  titulo,
  detalle,
  onCerrar,
  pie,
  ancha = false,
  children,
}: {
  titulo: React.ReactNode
  /** A short line beside the title — the game's name, a count. */
  detalle?: React.ReactNode
  onCerrar: () => void
  /** Below the scrolling part, always in view: «Volver a la mesa». Gets `cerrar`. */
  pie?: (cerrar: () => void) => React.ReactNode
  /** Wider on a big screen, for the rules with pictures. */
  ancha?: boolean
  children: React.ReactNode
}) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const [bajando, setBajando] = useState(false)
  const [arrastre, setArrastre] = useState(0)
  const desde = useRef<number | null>(null)

  const cerrar = useCallback(() => {
    if (bajando) return
    const sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
    if (sinMovimiento) {
      onCerrar()
      return
    }
    setBajando(true)
    window.setTimeout(onCerrar, MS_BAJANDO)
  }, [bajando, onCerrar])

  useEscape(true, cerrar)

  // The focus goes in, and comes back where it was when the sheet closes.
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => antes?.focus?.({ preventScroll: true })
  }, [])

  const soltar = () => {
    if (desde.current === null) return
    desde.current = null
    if (arrastre > PX_PARA_CERRAR) cerrar()
    setArrastre(0)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className={cn('absolute inset-0 bg-black/55', bajando ? 'hoja-fondo-se-va' : 'hoja-fondo')}
        onClick={cerrar}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal
        aria-labelledby={id}
        tabIndex={-1}
        className={cn(
          'bg-background relative flex max-h-[88dvh] w-full flex-col rounded-t-2xl border border-b-0 shadow-2xl outline-none',
          ancha ? 'max-w-2xl' : 'max-w-lg',
          bajando ? 'hoja-baja' : arrastre === 0 && 'hoja-sube',
        )}
        style={arrastre > 0 ? { transform: `translateY(${arrastre}px)` } : undefined}
      >
        {/* The handle, and the title: both drag it down. */}
        <div
          className="flex touch-none flex-col gap-2 px-5 pt-2.5 pb-3 select-none"
          onPointerDown={(e) => {
            if ((e.target as Element).closest('button')) return
            desde.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (desde.current !== null) setArrastre(Math.max(0, e.clientY - desde.current))
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <span className="bg-muted-foreground/40 mx-auto h-1.5 w-10 rounded-full" aria-hidden />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <h2 id={id} className="titulo truncate text-2xl">
                {titulo}
              </h2>
              {detalle && <span className="text-muted-foreground shrink-0 text-xs">{detalle}</span>}
            </div>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className="hover:bg-accent -mr-2 rounded-md p-2">
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-5 py-4">{children}</div>
        {pie && (
          <div className="border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{pie(cerrar)}</div>
        )}
        {!pie && <div className="pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>
  )
}
