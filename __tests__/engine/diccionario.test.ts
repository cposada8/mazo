import { describe, expect, it } from 'vitest'
import { LARGOS_DEL_DICCIONARIO, aceptadasDe, respuestasDe } from '@/lib/engine/comun/diccionario/listas'
import { EXCLUIDAS } from '@/lib/engine/comun/diccionario/excluidas'

/** The cleaned dictionary (2026-12-15): Spanish words people use, not the dictionary's attic. */
describe('the dictionary', () => {
  it('keeps every answer, and no word taken out by hand', () => {
    for (const largo of LARGOS_DEL_DICCIONARIO) {
      const aceptadas = aceptadasDe(largo)
      for (const respuesta of respuestasDe(largo)) {
        expect(aceptadas.has(respuesta)).toBe(true)
        expect(EXCLUIDAS).not.toContain(respuesta)
      }
      for (const fuera of EXCLUIDAS) expect(aceptadas.has(fuera)).toBe(false)
    }
  })

  it('has left out the rarities that started it, and kept ordinary forms', () => {
    for (const rara of ['ACLLA', 'IJUJU', 'TIMPA', 'HULAD', 'AÑEDI', 'JEDAD']) expect(aceptadasDe(5).has(rara)).toBe(false)
    for (const comun of ['LIGAN', 'ERRAN', 'COBRO', 'LAPSO', 'AULLA', 'OBRAS']) expect(aceptadasDe(5).has(comun)).toBe(true)
  })
})
