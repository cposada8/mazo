import { beforeEach, describe, expect, it, vi } from 'vitest'
import { encenderSonido, sonar, sonidoEncendido, suscribirSonido } from '@/lib/sonido'

/** The sound switch (Phase 151): on unless turned off, remembered, heard by every switch. */
describe('el sonido', () => {
  beforeEach(() => localStorage.clear())

  it('is on until turned off, and stays off', () => {
    expect(sonidoEncendido()).toBe(true)
    encenderSonido(false)
    expect(sonidoEncendido()).toBe(false)
    encenderSonido(true)
    expect(sonidoEncendido()).toBe(true)
  })

  it('tells every switch shown', () => {
    const oyente = vi.fn()
    const dejar = suscribirSonido(oyente)
    encenderSonido(false)
    expect(oyente).toHaveBeenCalledTimes(1)
    dejar()
    encenderSonido(true)
    expect(oyente).toHaveBeenCalledTimes(1)
  })

  it('plays nothing, and breaks nothing, where there is no audio', () => {
    expect(() => sonar('acierto')).not.toThrow()
  })
})
