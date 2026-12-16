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

import { useCallback, useEffect, useRef, useState } from 'react'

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

  // Escape closes it too (Phase 153), like the phone's back.
  useEscape(abierta, cerrar)

  return [valor, abrir, cerrar] as const
}

// ------------------------------------------------------------------ Escape

/**
 * Escape closes the layer on top, and only that one (Phase 153, from the
 * audit): a rules sheet over Carioca's menu closes alone, the menu stays.
 *
 * On top is the one opened last. Layers that open in the same moment — a
 * window and the layer it sits in — are ordered by when they were first
 * rendered, parents before children: the innermost is on top. (React runs
 * a child's effects before its parent's, so the order they register in
 * cannot say it alone.)
 */
type Entrada = { readonly cerrar: { current: () => void }; readonly tanda: number; readonly orden: number }
const pila: Entrada[] = []
let escuchando = false
let montadas = 0
let tanda = 0
let tandaAbierta = false

/** One number for everything that registers in the same synchronous moment. */
function tandaActual(): number {
  if (!tandaAbierta) {
    tanda++
    tandaAbierta = true
    queueMicrotask(() => {
      tandaAbierta = false
    })
  }
  return tanda
}

function arriba(): Entrada | undefined {
  let mejor: Entrada | undefined
  for (const e of pila) {
    if (!mejor || e.tanda > mejor.tanda || (e.tanda === mejor.tanda && e.orden > mejor.orden)) mejor = e
  }
  return mejor
}

function alPresionar(evento: KeyboardEvent) {
  if (evento.key !== 'Escape' || evento.defaultPrevented) return
  const capa = arriba()
  if (!capa) return
  evento.preventDefault()
  // Ahead of any other keydown listener: Escape must not also reach the board under it.
  evento.stopImmediatePropagation()
  capa.cerrar.current()
}

/** While `activa`, Escape calls `alCerrar` — if this layer is the one on top. */
export function useEscape(activa: boolean, alCerrar: () => void): void {
  const cerrar = useRef(alCerrar)
  // Rendered order, parents first: taken once, when the component first renders.
  const [orden] = useState(() => ++montadas)
  useEffect(() => {
    cerrar.current = alCerrar
  })
  useEffect(() => {
    if (!activa) return
    const entrada: Entrada = { cerrar, tanda: tandaActual(), orden }
    pila.push(entrada)
    if (!escuchando) {
      // Capture: ahead of the boards' own key handlers.
      window.addEventListener('keydown', alPresionar, true)
      escuchando = true
    }
    return () => {
      const i = pila.indexOf(entrada)
      if (i !== -1) pila.splice(i, 1)
    }
  }, [activa, orden])
}
