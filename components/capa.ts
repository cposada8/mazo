'use client'

/**
 * A layer over the page — a graph, the rules, the table mid-race — that the
 * phone's back button closes, instead of leaving the page under it (the
 * owner, 2026-12-07: back on a graph took them to the home screen).
 *
 * Opening one pushes a history entry on the same URL (Next.js keeps native
 * `pushState` in step with its router); back pops it, and the layer closes.
 * Closing it by its own ✕ goes back too, so the entry never lingers.
 */

import { useCallback, useEffect, useState } from 'react'

const MARCA = 'mazoCapa'

function hayCapaEnElHistorial(): boolean {
  return Boolean((window.history.state as Record<string, unknown> | null)?.[MARCA])
}

/** `[what is open, open it, close it]`; null when nothing is. */
export function useCapa<T>(): readonly [T | null, (valor: T) => void, () => void] {
  const [valor, setValor] = useState<T | null>(null)
  const abierta = valor !== null

  useEffect(() => {
    if (!abierta) return
    const alVolver = () => setValor(null)
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [abierta])

  const abrir = useCallback(
    (nuevo: T) => {
      // One entry per layer: switching what it shows does not push again.
      if (!abierta) window.history.pushState({ ...(window.history.state ?? {}), [MARCA]: true }, '')
      setValor(nuevo)
    },
    [abierta],
  )

  const cerrar = useCallback(() => {
    if (hayCapaEnElHistorial()) window.history.back()
    else setValor(null)
  }, [])

  return [valor, abrir, cerrar] as const
}
